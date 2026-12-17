alter table public.pickup_requests
  add column zone text not null default '',
  add column lat double precision,
  add column lng double precision,
  add column estimate_mode text not null default 'kg' check (estimate_mode in ('kg', 'bottle')),
  add column estimate_quantity numeric(10,2),
  add column photo_path text,
  add column collector_id uuid references public.profiles(id) on delete set null,
  add column collector_name text,
  add column purchase_id uuid references public.purchases(id) on delete set null,
  add column scheduled_at timestamptz,
  add column on_the_way_at timestamptz;
update public.pickup_requests set zone = district where zone = '';
comment on column public.pickup_requests.district is 'DEPRECATED: replaced by zone';

create index pickup_requests_collector_idx on public.pickup_requests (collector_id);
create index pickup_requests_purchase_idx on public.pickup_requests (purchase_id);
drop index public.pickup_requests_one_active_idx;
create unique index pickup_requests_one_open_idx on public.pickup_requests (user_id)
  where status in ('requested', 'scheduled', 'on_the_way');

drop policy "Owner or EcoABC team reads pickups" on public.pickup_requests;
create policy "Owner, admin or assigned collector reads pickups" on public.pickup_requests for select to authenticated
  using (
    user_id = (select auth.uid())
    or collector_id = (select auth.uid())
    or (select public.has_role((select auth.uid()), 'admin'))
  );

-- Notifications
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  pickup_id uuid references public.pickup_requests(id) on delete cascade,
  title text not null,
  body text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_pickup_idx on public.notifications (pickup_id);
grant select on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "Users read own notifications" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
alter publication supabase_realtime add table public.notifications;

create or replace function public.mark_notifications_read()
returns void language sql security definer set search_path = public as $$
  update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null;
$$;
revoke execute on function public.mark_notifications_read() from public, anon;
grant execute on function public.mark_notifications_read() to authenticated;

create or replace function public.notify_pickup_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  day text := to_char(new.pickup_date, 'DD/MM');
  t text;
  b text;
begin
  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, pickup_id, title, body)
    values (new.user_id, new.id, 'Recojo solicitado',
            'Recibimos tu solicitud para el sábado ' || day || '. Te avisaremos cuando esté programada.');
    insert into public.notifications (user_id, pickup_id, title, body)
    select r.user_id, new.id, 'Nueva solicitud de recojo', new.contact_name || ' · ' || new.zone || ' · sábado ' || day
    from public.user_roles r where r.role = 'admin';
    return new;
  end if;

  if new.status is distinct from old.status then
    if new.status = 'scheduled' then
      t := 'Recojo programado';
      b := 'Tu recojo ya está en la ruta del sábado ' || day || '.';
    elsif new.status = 'on_the_way' then
      t := 'Recolector en camino';
      b := 'El recolector va hacia tu casa. Ten tus botellas listas.';
    elsif new.status = 'collected' then
      t := 'Botellas recogidas';
      b := 'Escanea el código QR del recolector para confirmar y cobrar.';
    elsif new.status = 'cancelled' then
      t := 'Recojo cancelado';
      b := 'Tu recojo del sábado ' || day || ' fue cancelado.';
    else
      t := 'Recojo pendiente';
      b := 'Tu recojo del sábado ' || day || ' está pendiente de programar.';
    end if;
    insert into public.notifications (user_id, pickup_id, title, body) values (new.user_id, new.id, t, b);
    if new.status = 'cancelled' and old.collector_id is not null then
      insert into public.notifications (user_id, pickup_id, title, body)
      values (old.collector_id, new.id, 'Recojo cancelado', new.contact_name || ' canceló su recojo del sábado ' || day || '.');
    end if;
  end if;

  if new.collector_id is not null and new.collector_id is distinct from old.collector_id
     and new.collector_id is distinct from auth.uid() then
    insert into public.notifications (user_id, pickup_id, title, body)
    values (new.collector_id, new.id, 'Nuevo recojo asignado', new.contact_name || ' · ' || new.zone || ' · sábado ' || day);
  end if;
  return new;
end $$;
revoke execute on function public.notify_pickup_change() from public, anon, authenticated;
create trigger pickup_requests_notify after insert or update on public.pickup_requests
  for each row execute function public.notify_pickup_change();

-- Purchases issued by a business or by the EcoABC team
create or replace function public._issue_purchase(_business_id uuid, _mode text, _quantity numeric)
returns public.purchases language plpgsql security definer set search_path = public as $$
declare
  b public.businesses;
  c text;
  p public.purchases;
  i int;
  price numeric;
  qty numeric;
begin
  if _mode is null or _mode not in ('kg', 'bottle') then raise exception 'Elige si compras por kilo o por botella'; end if;
  select * into b from public.businesses where id = _business_id;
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
revoke execute on function public._issue_purchase(uuid, text, numeric) from public, anon, authenticated;

create or replace function public.create_purchase(_mode text, _quantity numeric)
returns public.purchases language plpgsql security definer set search_path = public as $$
begin
  if not (public.has_role(auth.uid(), 'business') or public.has_role(auth.uid(), 'collector')
          or public.has_role(auth.uid(), 'admin')) then
    raise exception 'Solo un negocio puede crear compras';
  end if;
  return public._issue_purchase(auth.uid(), _mode, _quantity);
end $$;

-- Team accounts buy at the door, so each one owns a businesses row with EcoABC prices.
create or replace function public._ensure_team_business(_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  kg numeric := 1.00;
  bottle numeric := 0.10;
begin
  select b.price_per_kg, b.price_per_bottle into kg, bottle
  from public.businesses b join public.user_roles r on r.user_id = b.id
  where r.role = 'admin' order by b.created_at limit 1;
  insert into public.businesses (id, name, phone, price_per_kg, price_per_bottle)
  select p.id, 'EcoABC', p.phone, coalesce(kg, 1.00), coalesce(bottle, 0.10)
  from public.profiles p where p.id = _user_id
  on conflict (id) do nothing;
end $$;
revoke execute on function public._ensure_team_business(uuid) from public, anon, authenticated;

create or replace function public.list_team()
returns table (id uuid, full_name text, email text, role public.app_role)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Solo el administrador puede ver el equipo'; end if;
  return query
    select r.user_id, p.full_name, u.email::text, r.role
    from public.user_roles r
    join public.profiles p on p.id = r.user_id
    join auth.users u on u.id = r.user_id
    where r.role in ('collector', 'admin')
    order by r.role, p.full_name;
end $$;

create or replace function public.add_collector(_email text)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid;
  current public.app_role;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Solo el administrador puede agregar recolectores'; end if;
  select u.id into uid from auth.users u where lower(u.email) = lower(trim(_email));
  if uid is null then raise exception 'No hay una cuenta registrada con ese correo'; end if;
  select r.role into current from public.user_roles r where r.user_id = uid;
  if current is null then raise exception 'Esa cuenta aún no terminó su registro'; end if;
  if current = 'business' then raise exception 'Esa cuenta es un negocio y no puede ser recolector'; end if;
  if current in ('collector', 'admin') then raise exception 'Esa cuenta ya es parte del equipo'; end if;
  update public.user_roles set role = 'collector' where user_id = uid;
  perform public._ensure_team_business(uid);
end $$;

create or replace function public.remove_collector(_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Solo el administrador puede quitar recolectores'; end if;
  update public.user_roles set role = 'user' where user_id = _user_id and role = 'collector';
  if not found then raise exception 'Esa cuenta no es un recolector'; end if;
  update public.pickup_requests
  set collector_id = null, collector_name = null, status = 'requested', scheduled_at = null, on_the_way_at = null
  where collector_id = _user_id and status in ('scheduled', 'on_the_way');
end $$;

revoke execute on function public.list_team() from public, anon;
revoke execute on function public.add_collector(text) from public, anon;
revoke execute on function public.remove_collector(uuid) from public, anon;
grant execute on function public.list_team() to authenticated;
grant execute on function public.add_collector(text) to authenticated;
grant execute on function public.remove_collector(uuid) to authenticated;

-- Pickup flow
drop function public.request_pickup(text, text, text, text);
drop function public.mark_pickup_collected(uuid);

create or replace function public.request_pickup(
  _address text, _zone text, _phone text, _reference text,
  _estimate_mode text, _estimate_quantity numeric,
  _lat double precision default null, _lng double precision default null, _photo_path text default null
) returns public.pickup_requests language plpgsql security definer set search_path = public as $$
declare
  r public.pickup_requests;
  n text;
begin
  if not public.has_role(auth.uid(), 'user') then raise exception 'Solo un usuario puede solicitar un recojo'; end if;
  if coalesce(trim(_address), '') = '' or length(trim(_address)) > 200 then raise exception 'Ingresa tu dirección'; end if;
  if coalesce(trim(_zone), '') = '' or length(trim(_zone)) > 80 then raise exception 'Elige tu zona'; end if;
  if coalesce(trim(_phone), '') = '' or length(trim(_phone)) > 30 then raise exception 'Ingresa tu celular'; end if;
  if _estimate_mode is null or _estimate_mode not in ('kg', 'bottle') then raise exception 'Indica si son kilos o botellas'; end if;
  if _estimate_quantity is null or _estimate_quantity <= 0 or _estimate_quantity > 100000 then
    raise exception 'Indica la cantidad aproximada que entregarás';
  end if;
  if (_lat is null) <> (_lng is null) then raise exception 'Marca tu ubicación en el mapa'; end if;
  if _lat is not null and (_lat < -14.4 or _lat > -13.0 or _lng < -73.6 or _lng > -72.2) then
    raise exception 'La ubicación debe estar en Abancay';
  end if;
  if _photo_path is not null and _photo_path not like auth.uid()::text || '/%' then
    raise exception 'La foto no es válida';
  end if;
  if exists (select 1 from public.pickup_requests where user_id = auth.uid() and status in ('requested', 'scheduled', 'on_the_way')) then
    raise exception 'Ya tienes un recojo solicitado';
  end if;
  select full_name into n from public.profiles where id = auth.uid();

  insert into public.pickup_requests (user_id, contact_name, phone, address, district, zone, reference, pickup_date,
                                      lat, lng, estimate_mode, estimate_quantity, photo_path)
  values (auth.uid(), coalesce(nullif(n, ''), 'Usuario'), trim(_phone), trim(_address), trim(_zone), trim(_zone),
          left(coalesce(trim(_reference), ''), 200), public.next_pickup_date(),
          _lat, _lng, _estimate_mode, round(_estimate_quantity, 2), _photo_path)
  returning * into r;
  return r;
end $$;

create or replace function public.cancel_pickup(_id uuid)
returns public.pickup_requests language plpgsql security definer set search_path = public as $$
declare r public.pickup_requests;
begin
  update public.pickup_requests set status = 'cancelled', cancelled_at = now()
  where id = _id and user_id = auth.uid() and status in ('requested', 'scheduled')
  returning * into r;
  if not found then raise exception 'Este recojo ya no se puede cancelar'; end if;
  return r;
end $$;

create or replace function public.assign_pickup(_id uuid, _zone text, _collector_id uuid)
returns public.pickup_requests language plpgsql security definer set search_path = public as $$
declare
  r public.pickup_requests;
  n text;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Solo el administrador puede organizar la ruta'; end if;
  if coalesce(trim(_zone), '') = '' or length(trim(_zone)) > 80 then raise exception 'Elige la zona'; end if;
  if _collector_id is not null then
    if not (public.has_role(_collector_id, 'collector') or public.has_role(_collector_id, 'admin')) then
      raise exception 'Esa cuenta no es un recolector';
    end if;
    select coalesce(nullif(full_name, ''), 'Recolector') into n from public.profiles where id = _collector_id;
    perform public._ensure_team_business(_collector_id);
  end if;
  update public.pickup_requests
  set zone = trim(_zone), collector_id = _collector_id, collector_name = n,
      status = case when _collector_id is null then 'requested' else 'scheduled' end::public.pickup_status,
      scheduled_at = case when _collector_id is null then null else coalesce(scheduled_at, now()) end
  where id = _id and status in ('requested', 'scheduled')
  returning * into r;
  if not found then raise exception 'Este recojo ya no se puede reorganizar'; end if;
  return r;
end $$;

create or replace function public.start_pickup(_id uuid)
returns public.pickup_requests language plpgsql security definer set search_path = public as $$
declare r public.pickup_requests;
begin
  update public.pickup_requests set status = 'on_the_way', on_the_way_at = now()
  where id = _id and status = 'scheduled'
    and (collector_id = auth.uid() or public.has_role(auth.uid(), 'admin'))
  returning * into r;
  if not found then raise exception 'Este recojo no está programado para ti'; end if;
  return r;
end $$;

-- At the door: real weight or count, amount and a unique QR code for the user to confirm.
create or replace function public.complete_pickup(_id uuid, _mode text, _quantity numeric)
returns public.purchases language plpgsql security definer set search_path = public as $$
declare
  r public.pickup_requests;
  p public.purchases;
  admin boolean := public.has_role(auth.uid(), 'admin');
  n text;
begin
  select * into r from public.pickup_requests where id = _id for update;
  if not found then raise exception 'No se encontró el recojo'; end if;
  if not (admin or r.collector_id = auth.uid()) then raise exception 'Este recojo no está asignado a ti'; end if;
  if r.status not in ('scheduled', 'on_the_way') and not (admin and r.status = 'requested') then
    raise exception 'Este recojo ya fue atendido o cancelado';
  end if;
  perform public._ensure_team_business(auth.uid());
  p := public._issue_purchase(auth.uid(), _mode, _quantity);
  select coalesce(nullif(full_name, ''), 'Recolector') into n from public.profiles where id = auth.uid();
  update public.pickup_requests
  set status = 'collected', collected_at = now(), purchase_id = p.id,
      collector_id = coalesce(collector_id, auth.uid()), collector_name = coalesce(collector_name, n)
  where id = _id;
  return p;
end $$;

revoke execute on function public.request_pickup(text, text, text, text, text, numeric, double precision, double precision, text) from public, anon;
revoke execute on function public.assign_pickup(uuid, text, uuid) from public, anon;
revoke execute on function public.start_pickup(uuid) from public, anon;
revoke execute on function public.complete_pickup(uuid, text, numeric) from public, anon;
grant execute on function public.request_pickup(text, text, text, text, text, numeric, double precision, double precision, text) to authenticated;
grant execute on function public.assign_pickup(uuid, text, uuid) to authenticated;
grant execute on function public.start_pickup(uuid) to authenticated;
grant execute on function public.complete_pickup(uuid, text, numeric) to authenticated;

-- Photos of the bottles
create policy "Users upload own pickup photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'pickup-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Owner or EcoABC team reads pickup photos" on storage.objects for select to authenticated
  using (
    bucket_id = 'pickup-photos'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.has_role((select auth.uid()), 'admin'))
      or exists (select 1 from public.pickup_requests p where p.photo_path = name and p.collector_id = (select auth.uid()))
    )
  );