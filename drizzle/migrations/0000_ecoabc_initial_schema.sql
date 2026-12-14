create type public.app_role as enum ('user', 'business');
create type public.purchase_status as enum ('pending', 'claimed', 'paid', 'cancelled');

-- profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  payout_method text,
  payout_account text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Users read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "Users insert own profile" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "Users update own profile" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- roles
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  role public.app_role not null
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read own role" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- businesses
create table public.businesses (
  id uuid primary key references public.profiles(id) on delete cascade,
  name text not null,
  address text not null default '',
  district text not null default '',
  phone text not null default '',
  price_per_kg numeric(8,2) not null default 1.00 check (price_per_kg > 0 and price_per_kg <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, update on public.businesses to authenticated;
grant all on public.businesses to service_role;
alter table public.businesses enable row level security;
create policy "Signed-in users read businesses" on public.businesses for select to authenticated using (true);
create policy "Business updates own row" on public.businesses for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- purchases
create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  business_id uuid not null references public.businesses(id) on delete cascade,
  business_name text not null,
  weight_kg numeric(8,2) not null check (weight_kg > 0),
  price_per_kg numeric(8,2) not null,
  amount numeric(10,2) not null,
  status public.purchase_status not null default 'pending',
  seller_id uuid references public.profiles(id) on delete set null,
  seller_name text,
  payment_method text,
  payment_account text,
  payment_reference text,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  paid_at timestamptz,
  cancelled_at timestamptz
);
create index purchases_business_created_idx on public.purchases (business_id, created_at desc);
create index purchases_seller_created_idx on public.purchases (seller_id, created_at desc);
grant select on public.purchases to authenticated;
grant all on public.purchases to service_role;
alter table public.purchases enable row level security;
create policy "Parties read their purchases" on public.purchases for select to authenticated
  using (business_id = (select auth.uid()) or seller_id = (select auth.uid()));

-- account setup (internal)
create or replace function public._setup_account(
  _user_id uuid, _account_type public.app_role, _full_name text, _phone text,
  _business_name text, _address text, _district text, _price numeric
) returns void language plpgsql security definer set search_path = public as $$
begin
  if _user_id is null then raise exception 'Debes iniciar sesión'; end if;
  if exists (select 1 from public.user_roles where user_id = _user_id) then
    raise exception 'Esta cuenta ya está registrada';
  end if;
  if coalesce(trim(_full_name), '') = '' then raise exception 'Ingresa tu nombre'; end if;
  if _account_type = 'business' then
    if coalesce(trim(_business_name), '') = '' then raise exception 'Ingresa el nombre del negocio'; end if;
    if _price is null or _price <= 0 or _price > 100 then raise exception 'El precio por kilo debe estar entre S/ 0.01 y S/ 100'; end if;
  end if;

  insert into public.profiles (id, full_name, phone)
  values (_user_id, left(trim(_full_name), 120), left(coalesce(trim(_phone), ''), 30))
  on conflict (id) do update set full_name = excluded.full_name, phone = excluded.phone, updated_at = now();

  insert into public.user_roles (user_id, role) values (_user_id, _account_type);

  if _account_type = 'business' then
    insert into public.businesses (id, name, address, district, phone, price_per_kg)
    values (_user_id, left(trim(_business_name), 120), left(coalesce(trim(_address), ''), 200),
            left(coalesce(trim(_district), ''), 80), left(coalesce(trim(_phone), ''), 30), round(_price, 2));
  end if;
end $$;
revoke execute on function public._setup_account(uuid, public.app_role, text, text, text, text, text, numeric) from public, anon, authenticated;

create or replace function public.register_account(
  _account_type public.app_role, _full_name text, _phone text,
  _business_name text default null, _address text default null, _district text default null, _price numeric default null
) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._setup_account(auth.uid(), _account_type, _full_name, _phone, _business_name, _address, _district, _price);
end $$;
revoke execute on function public.register_account(public.app_role, text, text, text, text, text, numeric) from public, anon;
grant execute on function public.register_account(public.app_role, text, text, text, text, text, numeric) to authenticated;

-- signup trigger
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, full_name, phone)
  values (new.id, left(coalesce(m->>'full_name', m->>'name', ''), 120), left(coalesce(m->>'phone', ''), 30))
  on conflict (id) do nothing;

  if m->>'account_type' in ('user', 'business') then
    begin
      perform public._setup_account(
        new.id, (m->>'account_type')::public.app_role, m->>'full_name', m->>'phone',
        m->>'business_name', m->>'address', m->>'district', nullif(m->>'price_per_kg', '')::numeric
      );
    exception when others then
      null; -- the account finishes its registration inside the app
    end;
  end if;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- purchases logic
create or replace function public.create_purchase(_weight_kg numeric)
returns public.purchases language plpgsql security definer set search_path = public as $$
declare
  b public.businesses;
  c text;
  p public.purchases;
  i int;
begin
  if not public.has_role(auth.uid(), 'business') then raise exception 'Solo un negocio puede crear compras'; end if;
  if _weight_kg is null or _weight_kg <= 0 or _weight_kg > 1000 then raise exception 'El peso debe estar entre 0.01 y 1000 kg'; end if;
  select * into b from public.businesses where id = auth.uid();
  if not found then raise exception 'No se encontró tu negocio'; end if;

  loop
    c := '';
    for i in 1..8 loop
      c := c || substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789',
        1 + (('x' || right(replace(gen_random_uuid()::text, '-', ''), 2))::bit(8)::int % 31), 1);
    end loop;
    exit when not exists (select 1 from public.purchases where code = c);
  end loop;

  insert into public.purchases (code, business_id, business_name, weight_kg, price_per_kg, amount)
  values (c, b.id, b.name, round(_weight_kg, 2), b.price_per_kg, round(round(_weight_kg, 2) * b.price_per_kg, 2))
  returning * into p;
  return p;
end $$;

create or replace function public.get_purchase_preview(_code text)
returns table (code text, business_name text, weight_kg numeric, price_per_kg numeric, amount numeric, status public.purchase_status)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'user') then raise exception 'Solo un usuario puede cobrar con un código'; end if;
  return query
    select p.code, p.business_name, p.weight_kg, p.price_per_kg, p.amount, p.status
    from public.purchases p where p.code = upper(trim(_code));
end $$;

create or replace function public.claim_purchase(_code text, _payment_method text, _payment_account text)
returns public.purchases language plpgsql security definer set search_path = public as $$
declare
  p public.purchases;
  n text;
begin
  if not public.has_role(auth.uid(), 'user') then raise exception 'Solo un usuario puede cobrar con un código'; end if;
  if _payment_method is null or _payment_method not in ('yape', 'plin', 'bcp', 'otro') then raise exception 'Elige un medio de pago'; end if;
  if coalesce(trim(_payment_account), '') = '' or length(trim(_payment_account)) > 80 then
    raise exception 'Ingresa el número o cuenta donde quieres recibir tu pago';
  end if;
  select full_name into n from public.profiles where id = auth.uid();

  update public.purchases
  set status = 'claimed', seller_id = auth.uid(), seller_name = coalesce(nullif(n, ''), 'Usuario'),
      payment_method = _payment_method, payment_account = trim(_payment_account), claimed_at = now()
  where code = upper(trim(_code)) and status = 'pending'
  returning * into p;
  if not found then raise exception 'El código no existe o ya fue usado'; end if;

  update public.profiles set payout_method = _payment_method, payout_account = trim(_payment_account), updated_at = now()
  where id = auth.uid();
  return p;
end $$;

create or replace function public.mark_purchase_paid(_id uuid, _reference text default null)
returns public.purchases language plpgsql security definer set search_path = public as $$
declare p public.purchases;
begin
  update public.purchases
  set status = 'paid', paid_at = now(), payment_reference = nullif(left(trim(coalesce(_reference, '')), 80), '')
  where id = _id and business_id = auth.uid() and status = 'claimed'
  returning * into p;
  if not found then raise exception 'Esta compra no se puede marcar como pagada'; end if;
  return p;
end $$;

create or replace function public.cancel_purchase(_id uuid)
returns public.purchases language plpgsql security definer set search_path = public as $$
declare p public.purchases;
begin
  update public.purchases set status = 'cancelled', cancelled_at = now()
  where id = _id and business_id = auth.uid() and status = 'pending'
  returning * into p;
  if not found then raise exception 'Solo se pueden cancelar compras pendientes'; end if;
  return p;
end $$;

revoke execute on function public.create_purchase(numeric) from public, anon;
revoke execute on function public.get_purchase_preview(text) from public, anon;
revoke execute on function public.claim_purchase(text, text, text) from public, anon;
revoke execute on function public.mark_purchase_paid(uuid, text) from public, anon;
revoke execute on function public.cancel_purchase(uuid) from public, anon;
grant execute on function public.create_purchase(numeric) to authenticated;
grant execute on function public.get_purchase_preview(text) to authenticated;
grant execute on function public.claim_purchase(text, text, text) to authenticated;
grant execute on function public.mark_purchase_paid(uuid, text) to authenticated;
grant execute on function public.cancel_purchase(uuid) to authenticated;