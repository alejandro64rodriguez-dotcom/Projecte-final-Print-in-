create role security_event_writer nologin;

grant usage on schema private
to security_event_writer;

grant usage on type private.security_outcome
to security_event_writer;

grant insert on private.security_events
to security_event_writer;

create policy "Security writer can insert events"
on private.security_events
for insert
to security_event_writer
with check (true);