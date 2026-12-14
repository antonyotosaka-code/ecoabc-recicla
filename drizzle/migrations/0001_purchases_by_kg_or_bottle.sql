alter table public.businesses
  add column price_per_bottle numeric(8,2) not null default 0.10 check (price_per_bottle > 0 and price_per_bottle <= 100);

alter table public.purchases alter column weight_kg drop not null;
alter table public.purchases alter column price_per_kg drop not null;
comment on column public.purchases.weight_kg is 'DEPRECATED: replaced by quantity';
comment on column public.purchases.price_per_kg is 'DEPRECATED: replaced by unit_price';
alter table public.purchases add column pricing_mode text not null default 'kg' check (pricing_mode in ('kg', 'bottle'));
alter table public.purchases add column quantity numeric(10,2) not null default 1 check (quantity > 0);
alter table public.purchases add column unit_price numeric(8,2) not null default 1;

drop function public.register_account(public.app_role, text, text, text, text, text, numeric);
drop function public._setup_account(uuid, public.app_role, text, text, text, text, text, numeric);
drop function public.create_purchase(numeric);
drop function public.get_purchase_preview(text);

create or replace function public._setup_account(
  _user_id uuid, _account_type public.app_role, _full_name text, _phone text,
  _business_name text, _address text, _district text, _price_kg numeric, _price_bottle numeric
) returns void language plpgsql security definer set search_path = public as $$
begin
  if _user_id is null then raise exception 'Debes iniciar sesión'; end if;
  if exists (select 1 from public.user_roles where user_id = _user_id) then
    raise exception 'Esta cuenta ya está registrada';
  end if;
  if coalesce(trim(_full_name), '') = '' then raise exception 'Ingresa tu nombre'; end if;
  if _account_type = 'business' then
    if coalesce(trim(_business_name), '') = '' then raise exception 'Ingresa el nombre del negocio'; end if;
    if _price_kg is null or _price_kg <= 0 or _price_kg > 100 then raise exception 'El precio por kilo debe estar entre S/ 0.01 y S/ 100'; end if;
    if _price_bottle is null or _price_bottle <= 0 or _price_bottle > 100 then raise exception 'El precio por botella debe estar entre S/ 0.01 y S/ 100'; end if;
  end if;

  insert into public.profiles (id, full_name, phone)
  values (_user_id, left(trim(_full_name), 120), left(coalesce(trim(_phone), ''), 30))
  on conflict (id) do update set full_name = excluded.full_name, phone = excluded.phone, updated_at = now();

  insert into public.user_roles (user_id, role) values (_user_id, _account_type);

  if _account_type = 'business' then
    insert into public.businesses (id, name, address, district, phone, price_per_kg, price_per_bottle)
    values (_user_id, left(trim(_business_name), 120), left(coalesce(trim(_address), ''), 200),
            left(coalesce(trim(_district), ''), 80), left(coalesce(trim(_phone), ''), 30),
            round(_price_kg, 2), round(_price_bottle, 2));
  end if;
end $$;
revoke execute on function public._setup_account(uuid, public.app_role, text, text, text, text, text, numeric, numeric) from public, anon, authenticated;

create or replace function public.register_account(
  _account_type public.app_role, _full_name text, _phone text,
  _business_name text default null, _address text default null, _district text default null,
  _price_kg numeric default null, _price_bottle numeric default null
) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._setup_account(auth.uid(), _account_type, _full_name, _phone, _business_name, _address, _district, _price_kg, _price_bottle);
end $$;
revoke execute on function public.register_account(public.app_role, text, text, text, text, text, numeric, numeric) from public, anon;
grant execute on function public.register_account(public.app_role, text, text, text, text, text, numeric, numeric) to authenticated;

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
        m->>'business_name', m->>'address', m->>'district',
        nullif(m->>'price_per_kg', '')::numeric, nullif(m->>'price_per_bottle', '')::numeric
      );
    exception when others then
      null; -- the account finishes its registration inside the app
    end;
  end if;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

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
  if not public.has_role(auth.uid(), 'business') then raise exception 'Solo un negocio puede crear compras'; end if;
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
revoke execute on function public.create_purchase(text, numeric) from public, anon;
grant execute on function public.create_purchase(text, numeric) to authenticated;

create or replace function public.get_purchase_preview(_code text)
returns table (code text, business_name text, pricing_mode text, quantity numeric, unit_price numeric, amount numeric, status public.purchase_status)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'user') then raise exception 'Solo un usuario puede cobrar con un código'; end if;
  return query
    select p.code, p.business_name, p.pricing_mode, p.quantity, p.unit_price, p.amount, p.status
    from public.purchases p where p.code = upper(trim(_code));
end $$;
revoke execute on function public.get_purchase_preview(text) from public, anon;
grant execute on function public.get_purchase_preview(text) to authenticated;