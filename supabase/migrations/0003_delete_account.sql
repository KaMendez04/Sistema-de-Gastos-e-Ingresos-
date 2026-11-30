-- =============================================================
-- Eliminar cuenta desde la app
-- Cada persona solo puede borrar SU propia cuenta (auth.uid()).
-- Todas las tablas tienen "on delete cascade" hacia auth.users,
-- así que al borrar el usuario se borran también todos sus datos.
-- =============================================================

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'No hay una sesión activa';
  end if;
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
