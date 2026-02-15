-- Migration to add trigger for profile completion

create or replace function public.handle_profile_updated()
returns trigger as $$
begin
  -- Check if minimal profile fields are present
  -- You can adjust the required fields as needed. 
  -- Here we check for full_name as a proxy for "complete enough".
  if new.full_name is not null and length(trim(new.full_name)) > 0 then
    update auth.users
    set raw_user_meta_data = 
      coalesce(raw_user_meta_data, '{}'::jsonb) || 
      jsonb_build_object('is_profile_complete', true)
    where id = new.id;
  end if;
  return new;
end;
$$ language plpgsql security definer;

-- Drop trigger if exists to allow idempotency
drop trigger if exists on_profile_update on public.profiles;

create trigger on_profile_update
after update or insert on public.profiles
for each row execute procedure public.handle_profile_updated();
