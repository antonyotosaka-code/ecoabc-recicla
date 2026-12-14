create type public.pickup_status as enum ('requested', 'collected', 'cancelled');

create table public.pickup_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  contact_name text not null,
  phone text not null,
  address text not null,
  district text not null,
  reference text not null default '',
  pickup_date date not null,
  status public.pickup_status not null default 'requested',
  created_at timestamptz not null default now(),
  collected_at timestamptz,
  cancelled_at timestamptz
);
create index pickup_requests_user_created_idx on public.pickup_requests (user_id, created_at desc);
create index pickup_requests_date_idx on public.pickup_requests (pickup_date, district);
create unique index pickup_requests_one_active_idx on public.pickup_requests (user_id) where status = 'requested';

grant select on public.pickup_requests to authenticated;
grant all on public.pickup_requests to service_role;
alter table public.pickup_requests enable row level security;
create policy "Owner or EcoABC team reads pickups" on public.pickup_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'collector')));

-- Weekly pickup day: the next Monday in Lima; a request made on a Monday goes to the following week.
create or replace function public.next_pickup_date()
returns date language sql stable set search_path = public as $$
  select d + (8 - extract(isodow from d)::int)
  from (select (now() at time zone 'America/Lima')::date as d) t
$$;

create or replace function public.request_pickup(_address text, _district text, _phone text, _reference text default '')
returns public.pickup_requests language plpgsql security definer set search_path = public as $$
declare
  r public.pickup_requests;
  n text;
begin
  if not public.has_role(auth.uid(), 'user') then raise exception 'Solo un usuario puede solicitar un recojo'; end if;
  if coalesce(trim(_address), '') = '' or length(trim(_address)) > 200 then raise exception 'Ingresa tu dirección'; end if;
  if coalesce(trim(_district), '') = '' or length(trim(_district)) > 80 then raise exception 'Ingresa tu distrito'; end if;
  if coalesce(trim(_phone), '') = '' or length(trim(_phone)) > 30 then raise exception 'Ingresa tu celular'; end if;
  if exists (select 1 from public.pickup_requests where user_id = auth.uid() and status = 'requested') then
    raise exception 'Ya tienes un recojo solicitado';
  end if;
  select full_name into n from public.profiles where id = auth.uid();

  insert into public.pickup_requests (user_id, contact_name, phone, address, district, reference, pickup_date)
  values (auth.uid(), coalesce(nullif(n, ''), 'Usuario'), trim(_phone), trim(_address), trim(_district),
          left(coalesce(trim(_reference), ''), 200), public.next_pickup_date())
  returning * into r;
  return r;
end $$;

create or replace function public.cancel_pickup(_id uuid)
returns public.pickup_requests language plpgsql security definer set search_path = public as $$
declare r public.pickup_requests;
begin
  update public.pickup_requests set status = 'cancelled', cancelled_at = now()
  where id = _id and user_id = auth.uid() and status = 'requested'
  returning * into r;
  if not found then raise exception 'Este recojo ya no se puede cancelar'; end if;
  return r;
end $$;

create or replace function public.mark_pickup_collected(_id uuid)
returns public.pickup_requests language plpgsql security definer set search_path = public as $$
declare r public.pickup_requests;
begin
  if not public.has_role(auth.uid(), 'collector') then raise exception 'Solo el equipo EcoABC puede marcar un recojo'; end if;
  update public.pickup_requests set status = 'collected', collected_at = now()
  where id = _id and status = 'requested'
  returning * into r;
  if not found then raise exception 'Este recojo ya fue atendido o cancelado'; end if;
  return r;
end $$;

revoke execute on function public.request_pickup(text, text, text, text) from public, anon;
revoke execute on function public.cancel_pickup(uuid) from public, anon;
revoke execute on function public.mark_pickup_collected(uuid) from public, anon;
grant execute on function public.request_pickup(text, text, text, text) to authenticated;
grant execute on function public.cancel_pickup(uuid) to authenticated;
grant execute on function public.mark_pickup_collected(uuid) to authenticated;

-- Nobody can register as EcoABC team on their own.
create or replace function public.register_account(
  _account_type public.app_role, _full_name text, _phone text,
  _business_name text default null, _address text default null, _district text default null,
  _price_kg numeric default null, _price_bottle numeric default null
) returns void language plpgsql security definer set search_path = public as $$
begin
  if _account_type is null or _account_type not in ('user', 'business') then
    raise exception 'Tipo de cuenta no válido';
  end if;
  perform public._setup_account(auth.uid(), _account_type, _full_name, _phone, _business_name, _address, _district, _price_kg, _price_bottle);
end $$;

-- The EcoABC team account buys bottles at the door like a business.
create or replace function public.create_purchase(_mode text, _quantity numeric)
returns public.purchases language plpgsql security definer set search_path = public as $$
declare
  b public.businesses;
  c text;
  p public.purchases;
  i int;
  price numeric;
  qty numeric;
begin
  if not (public.has_role(auth.uid(), 'business') or public.has_role(auth.uid(), 'collector')) then
    raise exception 'Solo un negocio puede crear compras';
  end if;
  if _mode is null or _mode not in ('kg', 'bottle') then raise exception 'Elige si compras por kilo o por botella'; end if;
  select * into b from public.businesses where id = auth.uid();
  if not found then raise exception 'No se encontró tu negocio'; end if;

  if _mode = 'kg' then
    if _quantity is null or _quantity <= 0 or _quantity > 1000 then raise exception 'El peso debe estar entre 0.01 y 1000 kg'; end if;
    qty := round(_quantity, 2);
    price := b.price_per_kg;
  else
    if _quantity is null or _quantity < 1 or _quantity > 100000 or _quantity <> trunc(_quantity) then
      raise exception 'La cantidad de botellas debe ser un número entero entre 1 y 100000';
    end if;
    qty := _quantity;
    price := b.price_per_bottle;
  end if;

  loop
    c := '';
    for i in 1..8 loop
      c := c || substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789',
        1 + (('x' || right(replace(gen_random_uuid()::text, '-', ''), 2))::bit(8)::int % 31), 1);
    end loop;
    exit when not exists (select 1 from public.purchases where code = c);
  end loop;

  insert into public.purchases (code, business_id, business_name, pricing_mode, quantity, unit_price, amount)
  values (c, b.id, b.name, _mode, qty, price, round(qty * price, 2))
  returning * into p;
  return p;
end $$;