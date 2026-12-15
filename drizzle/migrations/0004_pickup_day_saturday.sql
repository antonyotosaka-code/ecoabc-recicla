-- Weekly pickup day: the next Saturday in Lima; a request made on a Saturday goes to the following week.
create or replace function public.next_pickup_date()
returns date language sql stable set search_path = public as $$
  select d + 1 + ((12 - extract(isodow from d)::int) % 7)
  from (select (now() at time zone 'America/Lima')::date as d) t
$$;