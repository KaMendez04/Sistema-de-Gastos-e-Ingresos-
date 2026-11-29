-- =============================================================
--  Permisos de la API para usuarias/os con sesión iniciada.
--  Los proyectos nuevos de Supabase no exponen automáticamente
--  las tablas creadas por SQL; sin esto la app recibe 403.
--  La seguridad fila por fila (RLS) sigue aplicando: cada quien
--  solo ve y edita lo suyo.
-- =============================================================
grant usage on schema public to authenticated;

grant select, insert, update, delete on
  public.profiles,
  public.categories,
  public.budget_items,
  public.budget_months,
  public.projections,
  public.transactions
to authenticated;

-- Verificación: debería mostrar tu perfil con 6 categorías.
select p.display_name, count(c.id) as categorias
from public.profiles p
left join public.categories c on c.user_id = p.id
group by p.display_name;
