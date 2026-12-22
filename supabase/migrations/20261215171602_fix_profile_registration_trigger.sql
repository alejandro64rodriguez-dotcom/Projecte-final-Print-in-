create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.profiles (
        id,
        first_name,
        last_name,
        role
    )
    values (
        new.id,
        new.raw_user_meta_data ->> 'first_name',
        new.raw_user_meta_data ->> 'last_name',
        'user'
    );

    return new;
end;
$$;

revoke all on function public.handle_new_user()
from public, anon, authenticated;