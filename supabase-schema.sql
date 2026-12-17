-- Good Smile Dental Care: Supabase SQL setup
-- Run this entire file once in Supabase Dashboard > SQL Editor > New query.
-- Do NOT put the service_role key in website files.

create extension if not exists pgcrypto;

create table if not exists public.appointment_counters (
  month_key text primary key,
  last_number integer not null default 0
);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  serial_no text unique,
  patient_name text not null,
  patient_phone text not null,
  treatment text not null,
  preferred_date date not null,
  preferred_time text not null,
  status text not null default 'নতুন অনুরোধ',
  created_at timestamptz not null default now()
);

create or replace function public.assign_appointment_serial()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  month_text text;
  next_no integer;
begin
  month_text := to_char(now() at time zone 'Asia/Dhaka', 'YYYYMM');
  insert into public.appointment_counters(month_key,last_number)
  values(month_text,1)
  on conflict(month_key) do update
    set last_number = public.appointment_counters.last_number + 1
  returning last_number into next_no;
  new.serial_no := month_text || '-' || lpad(next_no::text,3,'0');
  return new;
end;
$$;

drop trigger if exists appointments_serial_before_insert on public.appointments;
create trigger appointments_serial_before_insert
before insert on public.appointments
for each row execute function public.assign_appointment_serial();

create table if not exists public.patients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  complaint text,
  tooth_number text,
  xray_needed boolean not null default false,
  xray_done boolean not null default false,
  notes text,
  total_bill numeric(12,2) not null default 0 check(total_bill >= 0),
  next_payment_amount numeric(12,2) not null default 0 check(next_payment_amount >= 0),
  next_payment_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  amount numeric(12,2) not null check(amount > 0),
  paid_on date not null default (now() at time zone 'Asia/Dhaka')::date,
  note text,
  created_at timestamptz not null default now()
);

alter table public.appointments enable row level security;
alter table public.patients enable row level security;
alter table public.payments enable row level security;
alter table public.appointment_counters enable row level security;

-- Public visitors may submit an appointment request, but cannot read any appointment.
drop policy if exists "public can submit appointment requests" on public.appointments;
create policy "public can submit appointment requests"
on public.appointments for insert to anon, authenticated
with check (
  length(trim(patient_name)) between 1 and 100
  and length(trim(patient_phone)) between 5 and 25
  and length(trim(treatment)) between 1 and 100
);

-- Only signed-in users can read appointments. Disable public signups in Auth settings
-- and create only the clinic owner's user account.
drop policy if exists "signed in users can read appointments" on public.appointments;
create policy "signed in users can read appointments"
on public.appointments for select to authenticated using (true);

drop policy if exists "signed in users can manage patients" on public.patients;
create policy "signed in users can manage patients"
on public.patients for all to authenticated using (true) with check (true);

drop policy if exists "signed in users can manage payments" on public.payments;
create policy "signed in users can manage payments"
on public.payments for all to authenticated using (true) with check (true);

-- No direct access to the counter table. The serial trigger uses its owner privileges.
revoke all on public.appointment_counters from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant insert on public.appointments to anon, authenticated;
grant select on public.appointments to authenticated;
grant select, insert, update, delete on public.patients to authenticated;
grant select, insert, update, delete on public.payments to authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
