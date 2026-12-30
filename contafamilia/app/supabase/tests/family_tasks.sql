begin;
insert into auth.users(id) values
('00000000-0000-4000-8000-000000000701'),
('00000000-0000-4000-8000-000000000702');
insert into public.households(id,name) values
('10000000-0000-4000-8000-000000000701','Teste A'),
('10000000-0000-4000-8000-000000000702','Teste B');
insert into public.household_members(household_id,user_id,role) values
('10000000-0000-4000-8000-000000000701','00000000-0000-4000-8000-000000000701','owner'),
('10000000-0000-4000-8000-000000000702','00000000-0000-4000-8000-000000000702','owner');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000701',true);
insert into public.family_tasks(household_id,assignee,title,due_date) values
('10000000-0000-4000-8000-000000000701','Pessoa teste','Organizar','2027-01-10');
update public.family_tasks set done=true where title='Organizar';
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000702',true);
do $$
begin
  if exists(select 1 from public.family_tasks) then raise exception 'Tarefa visível para outra família'; end if;
  update public.family_tasks set done=false;
  if found then raise exception 'Tarefa alterada por outra família'; end if;
end;
$$;
rollback;
