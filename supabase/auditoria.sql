-- Somente metadados, para conferência por um administrador no SQL Editor.
begin read only;
select c.relname, c.relrowsecurity as rls, c.relforcerowsecurity as forcar_rls,
       pg_get_userbyid(c.relowner) as proprietario
from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p');
select tablename, policyname, roles, cmd, qual, with_check from pg_policies
where schemaname = 'public' order by tablename, policyname;
select table_name, grantee, privilege_type from information_schema.table_privileges
where table_schema = 'public' and grantee in ('anon','authenticated','PUBLIC')
order by table_name, grantee;
select p.oid::regprocedure, p.prosecdef, p.proconfig,
       has_function_privilege('anon',p.oid,'EXECUTE') as anon,
       has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated,
       pg_get_functiondef(p.oid) as definicao
from pg_proc p where p.pronamespace = 'public'::regnamespace
and p.proname in ('sou_admin','estado_votos','votar','remover_voto');
select event_object_table, trigger_name, action_statement
from information_schema.triggers where trigger_schema = 'public';
rollback;
