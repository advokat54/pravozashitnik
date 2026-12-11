-- ВЫПОЛНИТЬ ПОСЛЕ того, как вы сами зарегистрировались на сайте. Замените 12345 на ваш статический ID.
insert into settings(k,v) values('owner_sid','12345') on conflict(k) do update set v=excluded.v;
insert into docs(col,id,data) values('staff','12345','{"role":7,"status":"active","hiredTs":0,"log":[{"ts":0,"by":"Система","text":"Владелец"}]}') on conflict(col,id) do nothing;
-- По желанию: код приглашения для регистрации (оставьте пустым или удалите строку, чтобы отключить)
-- insert into settings(k,v) values('invite_code','ваш-секретный-код') on conflict(k) do update set v=excluded.v;
