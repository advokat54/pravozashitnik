-- Диагностика: выполните в SQL Editor и пришлите мне строку результата, если что-то не работает.
-- Ожидается: первые четыре столбца true, docs_policies = 4, files_bucket = true.
select
 to_regclass('public.docs') is not null as docs_table,
 to_regclass('public.accounts') is not null as accounts_table,
 exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='register_profile') as register_profile,
 exists(select 1 from pg_trigger where tgname='docs_guard_t') as guard_trigger,
 (select count(*) from pg_policies where schemaname='public' and tablename='docs') as docs_policies,
 exists(select 1 from storage.buckets where id='files') as files_bucket,
 (select count(*) from auth.users) as auth_users,
 (select count(*) from public.accounts) as accounts_rows;
