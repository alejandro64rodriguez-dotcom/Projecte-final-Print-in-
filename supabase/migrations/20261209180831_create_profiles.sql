create type public.user_role as enum ('user', 'admin');

create table public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    first_name text not null,
    last_name text not null,
    role public.user_role not null default 'user',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    constraint first_name_not_empty
        check (length(trim(first_name)) > 0),

    constraint last_name_not_empty
        check (length(trim(last_name)) > 0)
);

alter table public.profiles enable row level security;

revoke all on public.profiles from anon, authenticated;