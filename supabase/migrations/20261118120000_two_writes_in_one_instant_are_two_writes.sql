-- **`updated_at` is read as "has this month moved since I read it"**, and
-- `now()` cannot answer that: it is the *transaction's* start time, identical
-- for every statement in it and identical across two transactions that began in
-- the same instant. `saveMonthIfUnchanged` writes a month only where the stamp
-- still equals the one its caller read (specs.md item 20's last paragraph), so
-- two grants numbered from one read of the worker's months could both pass the
-- guard and both be written -- the duplicate number that guard exists to refuse.
--
-- `clock_timestamp()` is the actual time of day when the statement runs, so two
-- writes are two stamps whatever transaction each is in.
--
-- **Every other rule here is unchanged** and is the one
-- `20260918160000_a_month_holds_a_note.sql` set: a caller that set the stamp
-- itself is telling the month a span changed; confirming takes the
-- confirmation's own instant, so a month just confirmed has the two equal and
-- "corrected" is `updated_at > confirmed_at`; and a write that moved nothing but
-- `exported_at` or `note` leaves the stamp alone, because producing a file and
-- writing a note are not corrections.
create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.updated_at := coalesce(new.confirmed_at, clock_timestamp());
  elsif new.updated_at is distinct from old.updated_at then
    -- Deliberate: a span changed, and the month is being told so.
    null;
  elsif new.confirmed_at is not null
     and new.confirmed_at is distinct from old.confirmed_at then
    new.updated_at := new.confirmed_at;
  elsif to_jsonb(new) - 'exported_at' - 'updated_at' - 'note'
     = to_jsonb(old) - 'exported_at' - 'updated_at' - 'note' then
    new.updated_at := old.updated_at;
  else
    new.updated_at := clock_timestamp();
  end if;
  return new;
end;
$$;

revoke execute on function private.touch_updated_at() from public, anon, authenticated;
