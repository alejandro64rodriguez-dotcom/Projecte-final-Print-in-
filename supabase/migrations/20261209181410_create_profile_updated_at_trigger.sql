create function public.update_profile_timestamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at = now();

    return new;
end;
$$;

create trigger on_profile_updated
    before update on public.profiles
    for each row
    execute function public.update_profile_timestamp();