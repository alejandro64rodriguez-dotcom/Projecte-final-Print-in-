create or replace function public.get_login_security(
    p_email text
)
returns table (
    user_id uuid,
    failed_attempts integer,
    first_failed_at timestamptz,
    locked_until timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
    select
        u.id,
        coalesce(ls.failed_attempts, 0),
        ls.first_failed_at,
        ls.locked_until
    from auth.users u
    left join private.login_security ls
        on ls.user_id = u.id
    where u.email = lower(trim(p_email));
$$;


create or replace function public.register_failed_login_attempt(
    p_email text,
    p_now timestamptz
)
returns table (
    user_id uuid,
    failed_attempts integer,
    first_failed_at timestamptz,
    locked_until timestamptz,
    newly_locked boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid;
    v_security private.login_security%rowtype;
    v_failed_attempts integer;
    v_first_failed_at timestamptz;
    v_locked_until timestamptz;
    v_newly_locked boolean := false;
begin
    if p_now is null then
        raise exception 'Invalid attempt timestamp';
    end if;

    v_user_id := (
        select u.id
        from auth.users u
        where u.email = lower(trim(p_email))
    );

    if v_user_id is null then
        return;
    end if;

    insert into private.login_security (user_id)
    values (v_user_id)
    on conflict on constraint login_security_pkey
    do nothing;

    select ls.*
    into v_security
    from private.login_security ls
    where ls.user_id = v_user_id
    for update;

    if v_security.locked_until is not null
        and v_security.locked_until > p_now
    then
        return query
        select
            v_security.user_id,
            v_security.failed_attempts,
            v_security.first_failed_at,
            v_security.locked_until,
            false;

        return;
    end if;

    if v_security.first_failed_at is null
        or (
            v_security.locked_until is not null
            and v_security.locked_until <= p_now
        )
        or p_now - v_security.first_failed_at >= interval '15 minutes'
    then
        v_failed_attempts := 1;
        v_first_failed_at := p_now;
    else
        v_failed_attempts := v_security.failed_attempts + 1;
        v_first_failed_at := v_security.first_failed_at;
    end if;

    if v_failed_attempts >= 5 then
        v_locked_until := p_now + interval '15 minutes';
        v_newly_locked := true;
    else
        v_locked_until := null;
    end if;

    update private.login_security ls
    set
        failed_attempts = v_failed_attempts,
        first_failed_at = v_first_failed_at,
        locked_until = v_locked_until
    where ls.user_id = v_user_id;

    return query
    select
        v_user_id,
        v_failed_attempts,
        v_first_failed_at,
        v_locked_until,
        v_newly_locked;
end;
$$;


create or replace function public.reset_login_security(
    p_user_id uuid
)
returns void
language sql
security definer
set search_path = ''
as $$
    insert into private.login_security (
        user_id,
        failed_attempts,
        first_failed_at,
        locked_until
    )
    values (
        p_user_id,
        0,
        null,
        null
    )
    on conflict on constraint login_security_pkey
    do update set
        failed_attempts = 0,
        first_failed_at = null,
        locked_until = null;
$$;


revoke all on function public.get_login_security(text)
from public, anon, authenticated;

revoke all on function public.register_failed_login_attempt(text, timestamptz)
from public, anon, authenticated;

revoke all on function public.reset_login_security(uuid)
from public, anon, authenticated;


grant execute on function public.get_login_security(text)
to service_role;

grant execute on function public.register_failed_login_attempt(text, timestamptz)
to service_role;

grant execute on function public.reset_login_security(uuid)
to service_role;