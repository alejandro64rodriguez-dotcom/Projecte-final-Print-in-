create type private.security_outcome as enum (
    'success',
    'failure',
    'denied'
);

revoke all on type private.security_outcome from public;

create table private.security_events (
    id uuid primary key default gen_random_uuid(),
    created_at timestamptz not null default now(),
    event_type text not null,
    user_id uuid,
    actor_id uuid,
    ip_address inet,
    user_agent text,
    outcome private.security_outcome not null,
    metadata jsonb not null default '{}'::jsonb,

    constraint security_metadata_is_object
        check (jsonb_typeof(metadata) = 'object')
);

create index security_events_created_at_idx
    on private.security_events(created_at);

create index security_events_user_created_idx
    on private.security_events(user_id, created_at desc);

create index security_events_event_type_idx
    on private.security_events(event_type);

alter table private.security_events enable row level security;

revoke all on private.security_events
from public, anon, authenticated;