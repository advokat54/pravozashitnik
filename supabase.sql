-- Выполните ЦЕЛИКОМ: Supabase → SQL Editor → New query → вставить → Run.
-- Если Studio покажет предупреждение (RLS и т.п.), нажмите «Run this query».
-- Скрипт можно запускать повторно. В конце результата должно быть «Success».

create table if not exists accounts(uid uuid primary key references auth.users on delete cascade, sid text unique not null);
create table if not exists settings(k text primary key, v text);
create table if not exists docs(col text not null, id text not null, data jsonb not null, updated_at timestamptz default now(), primary key(col,id));
alter table accounts enable row level security;
alter table settings enable row level security;
alter table docs enable row level security;

do $$ begin create policy acc_own on accounts for select to authenticated using (uid=auth.uid()); exception when duplicate_object then null; end $$;

create or replace function my_sid() returns text language sql stable security definer set search_path=public as $$ select sid from accounts where uid=auth.uid() $$;
create or replace function rank_of(s text) returns int language sql stable security definer set search_path=public as $$
 select case when s is null then 0
  when s=(select v from settings where k='owner_sid') then 7
  else coalesce((select case when data->>'status'='active' then (data->>'role')::int else 0 end from docs where col='staff' and id=s),0) end $$;
create or replace function my_rank() returns int language sql stable security definer set search_path=public as $$ select rank_of(my_sid()) $$;
create or replace function am_owner() returns boolean language sql stable security definer set search_path=public as $$
 select my_sid() is not null and my_sid()=(select v from settings where k='owner_sid') $$;

create or replace function register_profile(p_sid text,p_name text,p_discord text,p_code text default '') returns void
language plpgsql security definer set search_path=public as $$
declare mail text; inv text;
begin
 if auth.uid() is null then raise exception 'Нужен вход'; end if;
 select email into mail from auth.users where id=auth.uid();
 if p_sid !~ '^[0-9]{1,10}$' or split_part(mail,'@',1)<>p_sid then raise exception 'Неверный статический ID'; end if;
 if length(trim(p_name)) not between 1 and 80 or length(trim(p_discord)) not between 1 and 80 then raise exception 'Заполните ФИО и Discord'; end if;
 select v into inv from settings where k='invite_code';
 if inv is not null and inv<>'' and inv is distinct from p_code then raise exception 'Неверный код приглашения'; end if;
 insert into accounts(uid,sid) values(auth.uid(),p_sid);
 insert into docs(col,id,data) values('profiles',p_sid,jsonb_build_object('name',trim(p_name),'discord',trim(p_discord),'sid',p_sid,'ts',(extract(epoch from now())*1000)::bigint))
  on conflict(col,id) do update set data=excluded.data;
end $$;

create or replace function docs_guard() returns trigger language plpgsql security definer set search_path=public as $$
declare s text; rk int; c text; i text; d jsonb; o jsonb; ow text; nr int; ok boolean:=false; dl boolean:=(tg_op='DELETE');
begin
 if auth.uid() is null then
  if dl then return old; end if;
  return new;
 end if;
 s:=my_sid(); if s is null then raise exception 'Недостаточно прав'; end if;
 rk:=rank_of(s); ow:=(select v from settings where k='owner_sid');
 if dl then c:=old.col; i:=old.id; else c:=new.col; i:=new.id; d:=new.data; end if;
 select data into o from docs where col=c and id=i;
 case c
  when 'profiles' then ok:= not dl and i=s and d->>'sid'=s;
  when 'staff' then
   if not dl and rk>=4 and i<>s and i is distinct from ow and rank_of(i)<rk and (d->>'role') ~ '^[0-6]$' then
    nr:=case when d->>'status'='active' then (d->>'role')::int else 0 end;
    ok:= nr<=case when rk>=6 then 6 else rk-1 end;
   end if;
  when 'exp' then ok:= rk>=4 and (dl or (i<>s and rank_of(i)<=rk));
  when 'memos' then ok:= rk>=4;
  when 'config' then ok:= rk>=4;
  when 'audit' then ok:= rk>=4 and not dl and d->>'by'=s;
  when 'cases' then ok:= case when dl then rk>=4 else rk>=3 and (o is null or rk>=4) end;
  when 'reports' then ok:= case when dl then rk>=4 and o is not null and o->>'type'<>'Кадровое' else rk>=1 and o is null and d->>'by'=s end;
  when 'appeals' then ok:= case when dl then false when o is null then rk>=1 and d->>'by'=s when rk>=4 then true else o->>'assignee'=s and (d-'ack'-'status')=(o-'ack'-'status') end;
  else ok:=false;
 end case;
 if not coalesce(ok,false) then raise exception 'Недостаточно прав'; end if;
 if dl then return old; end if;
 return new;
end $$;

do $$ begin create trigger docs_guard_t before insert or update or delete on docs for each row execute function docs_guard(); exception when duplicate_object then null; end $$;

do $$ begin
 create policy docs_r on docs for select to authenticated using (my_sid() is not null and my_rank()>=case col
  when 'profiles' then 0 when 'staff' then 0 when 'exp' then 0 when 'config' then 1 when 'memos' then 1 when 'cases' then 1 when 'appeals' then 1 when 'reports' then 1 when 'audit' then 2 else 99 end);
exception when duplicate_object then
 alter policy docs_r on docs using (my_sid() is not null and my_rank()>=case col
  when 'profiles' then 0 when 'staff' then 0 when 'exp' then 0 when 'config' then 1 when 'memos' then 1 when 'cases' then 1 when 'appeals' then 1 when 'reports' then 1 when 'audit' then 2 else 99 end);
end $$;
do $$ begin create policy docs_i on docs for insert to authenticated with check (true); exception when duplicate_object then null; end $$;
do $$ begin create policy docs_u on docs for update to authenticated using (true) with check (true); exception when duplicate_object then null; end $$;
do $$ begin create policy docs_d on docs for delete to authenticated using (true); exception when duplicate_object then null; end $$;

-- Закрываем служебные функции от посторонних (не вошедших)
do $$ begin
 revoke execute on function my_sid(), rank_of(text), my_rank(), am_owner() from public, anon;
 grant execute on function my_sid(), rank_of(text), my_rank(), am_owner() to authenticated;
exception when others then raise notice 'Права на функции не изменены: %',sqlerrm; end $$;

-- Хранилище файлов (если не выйдет, остальное всё равно сохранится)
do $$ begin
 insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('files','files',true,16777216,
  array['image/jpeg','image/png','image/gif','image/webp','application/pdf','text/plain','application/zip','application/x-zip-compressed','application/msword','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
  on conflict (id) do nothing;
 begin
  create policy files_up on storage.objects for insert to authenticated with check (bucket_id='files' and public.my_sid() is not null);
 exception when duplicate_object then null; end;
exception when others then raise notice 'Хранилище файлов не настроено: %',sqlerrm; end $$;

-- Мгновенные обновления (необязательно)
do $$ begin alter publication supabase_realtime add table docs; exception when others then null; end $$;

-- Обновить кэш API, чтобы функции стали видны сразу
notify pgrst, 'reload schema';
