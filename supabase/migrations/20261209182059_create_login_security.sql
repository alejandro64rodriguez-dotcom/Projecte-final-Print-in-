create schema if not exists private;

revoke all on schema private from public, anon, authenticated;

create table private.login_security (
    user_id uuid primary key
        references auth.users(id) on delete cascade,

    failed_attempts integer not null default 0,
    first_failed_at timestamptz,
    locked_until timestamptz,

    constraint failed_attempts_valid
        check (failed_attempts >= 0)
);

alter table private.login_security enable row level security;

revoke all on private.login_security
from public, anon, authenticated;