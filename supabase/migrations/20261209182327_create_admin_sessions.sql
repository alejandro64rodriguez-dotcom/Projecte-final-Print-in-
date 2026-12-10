create table private.admin_sessions (
    session_id uuid primary key,

    user_id uuid not null
        references auth.users(id) on delete cascade,

    created_at timestamptz not null default now(),
    last_activity_at timestamptz not null default now(),
    revoked_at timestamptz
);

create index admin_sessions_user_id_idx
    on private.admin_sessions(user_id);

alter table private.admin_sessions enable row level security;

revoke all on private.admin_sessions
from public, anon, authenticated;