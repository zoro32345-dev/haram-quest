-- 하람 퀘스트 저장공간 설계 (Supabase / Postgres)
-- 표는 모두 hq_ 로 시작. 바깥(앱)에서는 표를 직접 못 읽고, 아래 hq_ 함수로만 읽고 쓴다.

create extension if not exists pgcrypto with schema extensions;

-- ───────── 표 ─────────
create table if not exists public.hq_family (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  kid_name text not null default '하람',
  parent_pin_hash text not null,
  xp int not null default 0,
  coins int not null default 0,
  total_done int not null default 0,
  streak int not null default 0,
  best_streak int not null default 0,
  last_clear date,
  owned jsonb not null default '[]'::jsonb,
  equipped jsonb not null default '{"face":"😀"}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.hq_task (
  id bigserial primary key,
  family_id uuid not null references public.hq_family(id) on delete cascade,
  day date not null,
  subject text not null,
  title text not null,
  minutes int not null,
  xp int not null,
  coins int not null,
  status text not null default 'todo' check (status in ('todo','done','approved','rejected')),
  created_at timestamptz not null default now(),
  done_at timestamptz,
  decided_at timestamptz
);
create index if not exists hq_task_family_day on public.hq_task(family_id, day);

create table if not exists public.hq_clear (
  family_id uuid not null references public.hq_family(id) on delete cascade,
  day date not null,
  bonus int not null,
  created_at timestamptz not null default now(),
  primary key (family_id, day)
);

create table if not exists public.hq_reward (
  id bigserial primary key,
  family_id uuid not null references public.hq_family(id) on delete cascade,
  name text not null,
  emoji text not null default '🎁',
  price int not null,
  active boolean not null default true,
  sort int not null default 0
);

create table if not exists public.hq_purchase (
  id bigserial primary key,
  family_id uuid not null references public.hq_family(id) on delete cascade,
  reward_id bigint,
  name text not null,
  emoji text not null,
  price int not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected','used')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists hq_reward_family on public.hq_reward(family_id);
create index if not exists hq_purchase_family on public.hq_purchase(family_id, created_at desc);

create table if not exists public.hq_message (
  id bigserial primary key,
  family_id uuid not null references public.hq_family(id) on delete cascade,
  sender text not null check (sender in ('kid','mom','dad')),
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists hq_message_family on public.hq_message(family_id, id);

create table if not exists public.hq_item (
  id text primary key,
  kind text not null check (kind in ('hat','pet','bg')),
  name text not null,
  emoji text not null,
  price int not null,
  min_level int not null default 1,
  sort int not null default 0
);

-- 바깥 직접 접근 차단 (RLS 켜고 허용 규칙은 만들지 않음)
alter table public.hq_family   enable row level security;
alter table public.hq_task     enable row level security;
alter table public.hq_clear    enable row level security;
alter table public.hq_reward   enable row level security;
alter table public.hq_purchase enable row level security;
alter table public.hq_message  enable row level security;
alter table public.hq_item     enable row level security;
revoke all on public.hq_family, public.hq_task, public.hq_clear, public.hq_reward,
  public.hq_purchase, public.hq_message, public.hq_item from anon, authenticated;

-- 아이템 목록
insert into public.hq_item (id, kind, name, emoji, price, min_level, sort) values
  ('hat_cap','hat','야구모자','🧢',50,1,1),
  ('hat_bow','hat','리본','🎀',60,1,2),
  ('hat_magic','hat','마술사 모자','🎩',150,3,3),
  ('hat_grad','hat','학사모','🎓',300,5,4),
  ('hat_crown','hat','황금 왕관','👑',450,8,5),
  ('pet_chick','pet','병아리','🐣',60,1,1),
  ('pet_cat','pet','고양이','🐱',120,1,2),
  ('pet_dog','pet','강아지','🐶',120,1,3),
  ('pet_fox','pet','여우','🦊',200,3,4),
  ('pet_unicorn','pet','유니콘','🦄',350,6,5),
  ('pet_dragon','pet','드래곤','🐉',500,10,6),
  ('bg_sea','bg','바다','🌊',100,1,1),
  ('bg_flower','bg','꽃밭','🌸',100,1,2),
  ('bg_forest','bg','숲속','🌲',120,2,3),
  ('bg_volcano','bg','화산','🌋',250,5,4),
  ('bg_space','bg','우주','🌌',300,7,5),
  ('bg_rainbow','bg','무지개 왕국','🌈',600,12,6)
on conflict (id) do nothing;

-- ───────── 도우미 ─────────
create or replace function public.hq_level(p_xp int) returns int
language sql immutable set search_path = public as $$
  select greatest(1, floor((1 + sqrt(1 + 0.08 * greatest(p_xp,0))) / 2)::int);
$$;

create or replace function public.hq_fid(p_code text) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare v uuid;
begin
  select id into v from hq_family where code = p_code;
  if v is null then raise exception '가족 코드를 찾을 수 없어요'; end if;
  return v;
end $$;

create or replace function public.hq_pin_ok(p_fid uuid, p_pin text) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from hq_family
    where id = p_fid and parent_pin_hash = extensions.crypt(coalesce(p_pin,''), parent_pin_hash));
$$;

create or replace function public.hq_need_pin(p_fid uuid, p_pin text) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not hq_pin_ok(p_fid, p_pin) then raise exception '부모 PIN이 맞지 않아요'; end if;
end $$;

-- ───────── 앱이 부르는 함수 ─────────

-- 새 가족 만들기 → 가족 코드 돌려줌
create or replace function public.hq_create_family(p_kid_name text, p_parent_pin text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare v_code text; v_id uuid;
begin
  if p_parent_pin !~ '^[0-9]{4,8}$' then raise exception 'PIN은 숫자 4~8자리로 해 주세요'; end if;
  if char_length(coalesce(trim(p_kid_name),'')) not between 1 and 20 then raise exception '이름을 확인해 주세요'; end if;
  v_code := upper(substr(replace(encode(extensions.gen_random_bytes(9),'base64'),'/','X'),1,4)) || '-' ||
            upper(substr(replace(encode(extensions.gen_random_bytes(9),'base64'),'/','X'),1,4)) || '-' ||
            upper(substr(replace(encode(extensions.gen_random_bytes(9),'base64'),'/','X'),1,4));
  v_code := replace(v_code, '+', 'P');
  insert into hq_family (code, kid_name, parent_pin_hash)
    values (v_code, trim(p_kid_name), extensions.crypt(p_parent_pin, extensions.gen_salt('bf')))
    returning id into v_id;
  insert into hq_reward (family_id, name, emoji, price, sort) values
    (v_id, '간식 하나 고르기', '🍦', 80, 1),
    (v_id, '게임 30분 더 하기', '🎮', 100, 2),
    (v_id, '늦잠 쿠폰 (주말)', '😴', 150, 3),
    (v_id, '만화책방 가기', '📚', 200, 4),
    (v_id, '저녁 메뉴 내가 정하기', '🍕', 250, 5),
    (v_id, '하람이 소원 하나 들어주기', '🌟', 500, 6);
  insert into hq_message (family_id, sender, body)
    values (v_id, 'mom', trim(p_kid_name) || ' 퀘스트에 온 걸 환영해! 엄마 아빠가 응원할게 💪');
  return v_code;
end $$;

-- 전체 상태 + 새 채팅 (30초마다 한 번 부름)
create or replace function public.hq_sync(p_code text, p_since bigint default 0) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare f hq_family; v jsonb;
begin
  select * into f from hq_family where code = p_code;
  if f.id is null then raise exception '가족 코드를 찾을 수 없어요'; end if;
  select jsonb_build_object(
    'family', jsonb_build_object('kid_name', f.kid_name, 'xp', f.xp, 'coins', f.coins,
       'level', hq_level(f.xp), 'total_done', f.total_done, 'streak', f.streak,
       'best_streak', f.best_streak, 'last_clear', f.last_clear,
       'owned', f.owned, 'equipped', f.equipped),
    'tasks', coalesce((select jsonb_agg(to_jsonb(t) - 'family_id' order by t.day, t.id)
       from hq_task t where t.family_id = f.id and t.day >= current_date - 21), '[]'::jsonb),
    'clears', coalesce((select jsonb_agg(jsonb_build_object('day', c.day, 'bonus', c.bonus) order by c.day)
       from hq_clear c where c.family_id = f.id and c.day >= current_date - 60), '[]'::jsonb),
    'rewards', coalesce((select jsonb_agg(to_jsonb(r) - 'family_id' order by r.sort, r.id)
       from hq_reward r where r.family_id = f.id), '[]'::jsonb),
    'purchases', coalesce((select jsonb_agg(to_jsonb(p) - 'family_id' order by p.id desc)
       from (select * from hq_purchase where family_id = f.id order by id desc limit 60) p), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(to_jsonb(i) order by i.kind, i.sort) from hq_item i), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(to_jsonb(m) - 'family_id' order by m.id)
       from (select * from hq_message where family_id = f.id and id > coalesce(p_since,0)
             order by id desc limit 100) m), '[]'::jsonb)
  ) into v;
  return v;
end $$;

-- 부모 PIN 확인
create or replace function public.hq_check_pin(p_code text, p_pin text) returns boolean
language sql stable security definer set search_path = public as $$
  select hq_pin_ok(hq_fid(p_code), p_pin);
$$;

-- 퀘스트 추가 (하람)
create or replace function public.hq_add_task(p_code text, p_day date, p_subject text, p_title text, p_minutes int) returns void
language plpgsql security definer set search_path = public as $$
declare v_fid uuid := hq_fid(p_code);
begin
  if p_minutes not between 5 and 180 then raise exception '시간은 5분~180분으로 해 주세요'; end if;
  if char_length(coalesce(trim(p_title),'')) not between 1 and 40 then raise exception '할 일을 1~40자로 써 주세요'; end if;
  if char_length(coalesce(trim(p_subject),'')) not between 1 and 12 then raise exception '과목을 골라 주세요'; end if;
  if p_day < current_date - 1 or p_day > current_date + 14 then raise exception '어제~2주 뒤까지만 계획할 수 있어요'; end if;
  if (select count(*) from hq_task where family_id = v_fid and day = p_day) >= 15 then
    raise exception '하루에 퀘스트는 15개까지예요'; end if;
  insert into hq_task (family_id, day, subject, title, minutes, xp, coins)
    values (v_fid, p_day, trim(p_subject), trim(p_title), p_minutes, p_minutes * 2, greatest(1, p_minutes / 2));
end $$;

-- 퀘스트 지우기 (아직 안 한 것만)
create or replace function public.hq_delete_task(p_code text, p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from hq_task where id = p_id and family_id = hq_fid(p_code) and status in ('todo','rejected');
end $$;

-- 퀘스트 완료 표시 (하람) / 되돌리기
create or replace function public.hq_complete_task(p_code text, p_id bigint, p_done boolean default true) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_done then
    update hq_task set status = 'done', done_at = now()
      where id = p_id and family_id = hq_fid(p_code) and status in ('todo','rejected');
  else
    update hq_task set status = 'todo', done_at = null
      where id = p_id and family_id = hq_fid(p_code) and status = 'done';
  end if;
end $$;

-- 퀘스트 승인/반려 (부모) → XP·코인 지급, 올클리어·레벨 보물상자
create or replace function public.hq_review_task(p_code text, p_pin text, p_id bigint, p_ok boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_fid uuid := hq_fid(p_code); t hq_task; f hq_family;
  lv_before int; lv_after int; v_bonus int := 0; v_clear int := 0; v_lvbonus int := 0;
begin
  perform hq_need_pin(v_fid, p_pin);
  select * into t from hq_task where id = p_id and family_id = v_fid for update;
  if t.id is null or t.status not in ('done','todo') then raise exception '이미 처리된 퀘스트예요'; end if;
  if not p_ok then
    update hq_task set status = 'rejected', decided_at = now() where id = p_id;
    return jsonb_build_object('ok', false);
  end if;
  select * into f from hq_family where id = v_fid for update;
  lv_before := hq_level(f.xp);
  update hq_task set status = 'approved', decided_at = now() where id = p_id;
  update hq_family set xp = xp + t.xp, coins = coins + t.coins, total_done = total_done + 1 where id = v_fid;

  -- 그날 퀘스트 모두 승인 → 올클리어 보물상자 (하루 한 번)
  if not exists (select 1 from hq_task where family_id = v_fid and day = t.day and status <> 'approved')
     and not exists (select 1 from hq_clear where family_id = v_fid and day = t.day) then
    v_clear := 10 + floor(random() * 41)::int;
    insert into hq_clear (family_id, day, bonus) values (v_fid, t.day, v_clear);
    update hq_family set coins = coins + v_clear, xp = xp + 30,
      streak = case when last_clear = t.day - 1 then streak + 1
                    when last_clear is null or last_clear < t.day then 1 else streak end,
      last_clear = greatest(coalesce(last_clear, t.day), t.day)
      where id = v_fid;
    update hq_family set best_streak = greatest(best_streak, streak) where id = v_fid;
  end if;

  -- 5레벨마다 레벨 보물상자 +100
  select hq_level(xp) into lv_after from hq_family where id = v_fid;
  for i in (lv_before + 1)..lv_after loop
    if i % 5 = 0 then v_lvbonus := v_lvbonus + 100; end if;
  end loop;
  if v_lvbonus > 0 then update hq_family set coins = coins + v_lvbonus where id = v_fid; end if;

  return jsonb_build_object('ok', true, 'level_before', lv_before, 'level_after', lv_after,
                            'clear_bonus', v_clear, 'level_bonus', v_lvbonus);
end $$;

-- 보상 쿠폰 신청 (하람) — 코인은 바로 빠지고, 거절되면 돌려받음
create or replace function public.hq_buy_reward(p_code text, p_reward_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare v_fid uuid := hq_fid(p_code); r hq_reward; v_coins int;
begin
  select * into r from hq_reward where id = p_reward_id and family_id = v_fid and active;
  if r.id is null then raise exception '없는 보상이에요'; end if;
  select coins into v_coins from hq_family where id = v_fid for update;
  if v_coins < r.price then raise exception '코인이 부족해요'; end if;
  update hq_family set coins = coins - r.price where id = v_fid;
  insert into hq_purchase (family_id, reward_id, name, emoji, price) values (v_fid, r.id, r.name, r.emoji, r.price);
end $$;

-- 쿠폰 승인/거절/사용완료 (부모)
create or replace function public.hq_decide_purchase(p_code text, p_pin text, p_id bigint, p_action text) returns void
language plpgsql security definer set search_path = public as $$
declare v_fid uuid := hq_fid(p_code); p hq_purchase;
begin
  perform hq_need_pin(v_fid, p_pin);
  select * into p from hq_purchase where id = p_id and family_id = v_fid for update;
  if p.id is null then raise exception '없는 쿠폰이에요'; end if;
  if p_action = 'approve' and p.status = 'pending' then
    update hq_purchase set status = 'approved', decided_at = now() where id = p_id;
  elsif p_action = 'reject' and p.status = 'pending' then
    update hq_purchase set status = 'rejected', decided_at = now() where id = p_id;
    update hq_family set coins = coins + p.price where id = v_fid;
  elsif p_action = 'use' and p.status = 'approved' then
    update hq_purchase set status = 'used', decided_at = now() where id = p_id;
  else
    raise exception '이미 처리된 쿠폰이에요';
  end if;
end $$;

-- 아이템 사기 (하람, 바로 구매)
create or replace function public.hq_buy_item(p_code text, p_item text) returns void
language plpgsql security definer set search_path = public as $$
declare v_fid uuid := hq_fid(p_code); it hq_item; f hq_family;
begin
  select * into it from hq_item where id = p_item;
  if it.id is null then raise exception '없는 아이템이에요'; end if;
  select * into f from hq_family where id = v_fid for update;
  if f.owned ? it.id then raise exception '이미 가진 아이템이에요'; end if;
  if hq_level(f.xp) < it.min_level then raise exception '레벨 %부터 살 수 있어요', it.min_level; end if;
  if f.coins < it.price then raise exception '코인이 부족해요'; end if;
  update hq_family set coins = coins - it.price, owned = owned || to_jsonb(it.id),
    equipped = equipped || jsonb_build_object(it.kind, it.id) where id = v_fid;
end $$;

-- 아바타 꾸미기 (face=표정 이모지, hat/pet/bg=아이템 id 또는 빈칸)
create or replace function public.hq_equip(p_code text, p_kind text, p_value text) returns void
language plpgsql security definer set search_path = public as $$
declare v_fid uuid := hq_fid(p_code); f hq_family;
begin
  select * into f from hq_family where id = v_fid for update;
  if p_kind = 'face' then
    if char_length(coalesce(p_value,'')) not between 1 and 8 then raise exception '표정을 골라 주세요'; end if;
  elsif p_kind in ('hat','pet','bg') then
    if coalesce(p_value,'') <> '' and not (f.owned ? p_value) then raise exception '가진 아이템만 쓸 수 있어요'; end if;
  else
    raise exception '알 수 없는 종류예요';
  end if;
  update hq_family set equipped = equipped || jsonb_build_object(p_kind, coalesce(p_value,'')) where id = v_fid;
end $$;

-- 채팅 보내기 (엄마·아빠는 PIN 필요)
create or replace function public.hq_send(p_code text, p_sender text, p_body text, p_pin text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_fid uuid := hq_fid(p_code);
begin
  if p_sender not in ('kid','mom','dad') then raise exception '보내는 사람을 확인해 주세요'; end if;
  if p_sender in ('mom','dad') then perform hq_need_pin(v_fid, p_pin); end if;
  if char_length(coalesce(trim(p_body),'')) not between 1 and 500 then raise exception '메시지는 1~500자예요'; end if;
  if (select count(*) from hq_message where family_id = v_fid and created_at > now() - interval '1 minute') > 30 then
    raise exception '잠깐 쉬었다가 보내 주세요'; end if;
  insert into hq_message (family_id, sender, body) values (v_fid, p_sender, trim(p_body));
end $$;

-- 보상 목록 저장 (부모) : [{id?, name, emoji, price, active}]
create or replace function public.hq_save_reward(p_code text, p_pin text, p_id bigint, p_name text, p_emoji text, p_price int, p_active boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v_fid uuid := hq_fid(p_code);
begin
  perform hq_need_pin(v_fid, p_pin);
  if char_length(coalesce(trim(p_name),'')) not between 1 and 30 then raise exception '보상 이름을 1~30자로 써 주세요'; end if;
  if p_price not between 1 and 100000 then raise exception '가격을 확인해 주세요'; end if;
  if p_id is null then
    if (select count(*) from hq_reward where family_id = v_fid) >= 30 then raise exception '보상은 30개까지예요'; end if;
    insert into hq_reward (family_id, name, emoji, price, active, sort)
      values (v_fid, trim(p_name), coalesce(nullif(trim(p_emoji),''),'🎁'), p_price, coalesce(p_active,true),
              (select coalesce(max(sort),0)+1 from hq_reward where family_id = v_fid));
  else
    update hq_reward set name = trim(p_name), emoji = coalesce(nullif(trim(p_emoji),''),'🎁'),
      price = p_price, active = coalesce(p_active,true)
      where id = p_id and family_id = v_fid;
  end if;
end $$;

-- 부모 PIN 바꾸기 / 이름 바꾸기 / 코인 선물(부모)
create or replace function public.hq_parent_settings(p_code text, p_pin text, p_new_pin text, p_kid_name text, p_gift int default 0) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare v_fid uuid := hq_fid(p_code);
begin
  perform hq_need_pin(v_fid, p_pin);
  if coalesce(p_new_pin,'') <> '' then
    if p_new_pin !~ '^[0-9]{4,8}$' then raise exception 'PIN은 숫자 4~8자리로 해 주세요'; end if;
    update hq_family set parent_pin_hash = extensions.crypt(p_new_pin, extensions.gen_salt('bf')) where id = v_fid;
  end if;
  if char_length(coalesce(trim(p_kid_name),'')) between 1 and 20 then
    update hq_family set kid_name = trim(p_kid_name) where id = v_fid;
  end if;
  if coalesce(p_gift,0) <> 0 then
    if p_gift not between -1000 and 1000 then raise exception '선물 코인은 -1000~1000이에요'; end if;
    update hq_family set coins = greatest(0, coins + p_gift) where id = v_fid;
  end if;
end $$;

-- 함수 실행 권한: 앱(anon)은 아래 함수만
-- (같은 프로젝트의 다른 앱 함수는 건드리지 않도록 hq_ 함수만)
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'hq\_%' loop
    execute format('revoke execute on function %s from public, anon, authenticated', r.sig);
  end loop;
end $$;
grant execute on function
  public.hq_create_family(text,text),
  public.hq_sync(text,bigint),
  public.hq_check_pin(text,text),
  public.hq_add_task(text,date,text,text,int),
  public.hq_delete_task(text,bigint),
  public.hq_complete_task(text,bigint,boolean),
  public.hq_review_task(text,text,bigint,boolean),
  public.hq_buy_reward(text,bigint),
  public.hq_decide_purchase(text,text,bigint,text),
  public.hq_buy_item(text,text),
  public.hq_equip(text,text,text),
  public.hq_send(text,text,text,text),
  public.hq_save_reward(text,text,bigint,text,text,int,boolean),
  public.hq_parent_settings(text,text,text,text,int)
to anon;

-- ───────── 사진 (2026-11-29 추가) ─────────
-- 아이 얼굴 사진은 공개 주소에 올리지 않고, 320px로 줄인 작은 사진만 가족 코드로 열리는 표에 둔다.
-- 30초 새로고침(hq_sync)에는 포함하지 않고 photo_ver 숫자가 바뀔 때만 hq_get_photo로 한 번 받는다.
alter table public.hq_family add column if not exists photo_ver int not null default 0;
create table if not exists public.hq_photo (
  family_id uuid primary key references public.hq_family(id) on delete cascade,
  data text not null check (char_length(data) <= 80000),
  updated_at timestamptz not null default now()
);
alter table public.hq_photo enable row level security;
revoke all on public.hq_photo from anon, authenticated;
-- hq_sync 는 family 에 'photo_ver' 를 함께 돌려주도록 바뀜 (Supabase 에 적용된 버전 기준)
-- hq_set_photo(code, pin, data) : 부모만, 'data:image/jpeg;base64,...' 형식, 빈 글자면 삭제
-- hq_get_photo(code)            : 사진 데이터 돌려줌

-- ───────── 알림·위치 공유 (2026-11-29 추가) ─────────
-- hq_push   : 기기별 알림 주소(엄마·아빠 기기는 PIN 확인 후 등록). 지워진 기기는 알림 서버가 자동 삭제
-- hq_secret : 알림 키. 알림 서버(supabase/functions/hq-push)가 처음 실행될 때 스스로 만들어 보관 — 비밀키는 서버 밖으로 안 나감
-- hq_message.pushed : 한 메시지에 알림은 한 번만
-- hq_family.live_loc : 위치 공유 중 가장 최근 위치 하나만 덮어씀 (이동 기록 없음)
-- 함수: hq_save_push(code, role, pin, endpoint, p256dh, auth), hq_del_push(code, endpoint),
--       hq_set_live(code, lat, lng, acc, until_min)  until_min >0 시작, 0 갱신, -1 끝
-- 실제 적용된 SQL은 Supabase 마이그레이션 haram_quest_push, haram_quest_live_location 참고

-- ───────── 영재원 모의고사 (2026-11-29 추가) ─────────
-- hq_exam : 제출한 답(answers), 자동 채점(auto, auto_score), 서술형 문제 id(open_ids), 부모 점수(open_scores), 총점·보상
-- hq_submit_exam(code, set_id, set_name, answers, auto, auto_score, open_ids, max, minutes) → id   (하람)
-- hq_get_exam(code, id)                                                                         (결과 보기)
-- hq_grade_exam(code, pin, id, open_scores, comment) → XP = 점수+30, 코인 = 점수/4+10, 5레벨마다 +100 (부모)
-- hq_sync 에 'exams' 요약(최근 40개) 추가. 실제 SQL은 마이그레이션 haram_quest_exam 참고

-- ───────── Gemini AI 채점 (2026-11-29 추가) ─────────
-- 부모가 앱(부모 탭 → 🤖 AI 채점)에 넣은 Gemini 키를 hq_secret('gemini:<가족id>')에만 보관. 앱으로는 끝 4자리만 돌려줌
-- hq_set_ai_key(code, pin, key, model) / hq_ai_status(code)
-- hq_exam.ai : 서술형 AI 채점 결과. 알림 서버 hq-ai(supabase/functions/hq-ai)가 Gemini 를 불러 저장
-- hq_family.ai_day / ai_calls : 하루 80번 제한. 실제 SQL은 마이그레이션 haram_quest_ai_grading 참고

-- ───────── 응원 편지 · 성장 앨범 · 단어 보너스 (2026-11-29 추가) ─────────
-- hq_letter  : 부모가 "Lv.N에 도착하면 열리는 편지". hq_sync 는 열린 편지만 내용을 보냄(안 열린 건 레벨·보낸 사람만)
-- hq_levelup : 레벨마다 성장 카드(그동안 퀘스트 수·공부 분·많이 한 과목·모의고사 수)
-- hq_on_level(fid, from, to) : 성장 카드 기록 + 가족방 "레벨 업!" 소식. hq_review_task / hq_grade_exam 에서 부름
-- hq_write_letter / hq_delete_letter / hq_letters_parent (부모 PIN 필요)
-- hq_add_task : 제목에 단어·voca·word 가 있으면 XP·코인 1.5배 (30분 → 90 XP, 22코인)
-- 실제 SQL은 마이그레이션 haram_quest_letters_growth, haram_quest_word_bonus 참고

-- ───────── 🐂 황소 도전 (2026-11-29 추가) ─────────
-- hq_bull_state : 목표 날짜(D-day), 시작일, 진단 결과(영역별 시작 레벨)
-- hq_bull_log   : 문제 하나 풀 때마다 (pid, 영역, 레벨, 정답 여부, 힌트, 모드 daily/review/diag/mock/free)
-- hq_bull_day   : 하루 미션 보상 기록 (하루 한 번)  / hq_bull_mock : 모의고사 결과
-- hq_bull_gen   : Gemini가 만든 문제(만든 뒤 다시 풀어 답이 같은 것만), 신고하면 reported
-- 함수: hq_bull_get, hq_bull_answer, hq_bull_set_diag, hq_bull_set_target(부모), hq_bull_finish, hq_bull_mock_submit, hq_bull_report
-- 보상: 정답 L1 10·L2 15·L3 20·L4 30 XP(힌트 절반) + 완주 50, 하루 최대 500 XP / 모의고사 점수×2+50 XP (3일에 한 번)
-- 실제 SQL은 마이그레이션 haram_quest_bull 참고. 문제은행은 bull/*.json → node build-bull.js → bull-data.js

-- ───────── 봄이 (2026-11-30 추가) ─────────
-- 하람이 여동생(취학 전). 가족방에만 참여. hq_message.sender / hq_push.role 에 'bom' 추가 (PIN 없이 보냄)
-- 실제 SQL은 마이그레이션 haram_quest_bom 참고. 알림 서버 hq-push 도 'bom'(👧 봄) 지원

-- ───────── ⏰ 공부 안 하면 자동 메시지 (2026-12-05 추가) ─────────
-- hq_nudge : 켜기·몇 시간·보내는 시간대·보내는 사람·문구·하루 최대 (부모 PIN으로 저장)
-- hq_last_study(fid) : 퀘스트 완료·황소 문제·모의고사 제출 중 가장 최근 시각
-- hq_nudge_tick() : pg_cron 'hq-nudge-every-10min' 이 10분마다 실행 → 조건 맞으면 가족방 메시지 + pg_net 으로 hq-push 호출(only='kid')
--   오늘 황소 미션 완료했거나, 오늘 퀘스트가 있고 남은 게 없으면 보내지 않음
-- 실제 SQL은 마이그레이션 haram_quest_nudge 참고

-- ───────── 어려운 과제·성과 보너스 코인 (2026-12-13 추가) ─────────
-- 🐂 미션: 기본(XP÷4) + 난이도(정답 L1 5·L2 10·L3 20·L4 30, 힌트 절반) + 성과(100% 100·90% 70·80% 50·70% 30)
-- 🏆 황소 모의고사: 기본(점수÷2) + 난이도(정답 1개 5) + 성과(60점 기준 경시 300·심화 200·실력 100·일품 50), 3일에 한 번
-- 🧠 영재원 모의고사: 기본(점수÷4+10) + 어려운 과제 50 + 성과(90% 150·80% 100·70% 60·60% 30)
-- 내역은 hq_bull_day.bonus / hq_bull_mock.bonus / hq_exam.bonus 에 {base, diff, perf}. 마이그레이션 haram_quest_hard_bonus

-- ───────── 🎟️ 힌트권 + 문답 오답 도우미 (2026-12-27 추가, 하람이 아이디어) ─────────
-- hq_hint : 힌트권 장부. delta 합계가 남은 장수. (kind, ref)가 같으면 한 번만 기록돼 두 번 받거나 두 번 쓰지 않음
--   시작 선물 3 · 힌트 없이 맞힌 황소 문제 5개마다 1 · 황소 미션 완료 2 (70% 이상이면 +1) · 올클리어 1 · 레벨 업 1 · 오답 스스로 해결 1
create table if not exists public.hq_hint (
  family_id uuid not null references public.hq_family(id) on delete cascade,
  kind text not null check (kind in ('start','correct','mission','perf','clear','level','solved','use')),
  ref text not null default '',
  delta int not null,
  created_at timestamptz not null default now(),
  primary key (family_id, kind, ref)
);
alter table public.hq_hint enable row level security;
revoke all on public.hq_hint from anon, authenticated;

-- 새로 번 힌트권을 장부에 적고 남은 장수를 돌려줌 (밖에서 직접 부를 수 없음)
create or replace function public.hq_hint_settle(v_fid uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_t0 timestamptz; v_ok int; v_bal int; v_new int;
begin
  perform 1 from hq_family where id = v_fid for update;
  insert into hq_hint (family_id, kind, delta) values (v_fid, 'start', 3) on conflict do nothing;
  select created_at into v_t0 from hq_hint where family_id = v_fid and kind = 'start';
  select count(*) into v_ok from hq_bull_log where family_id = v_fid and correct and not coalesce(hint,false) and created_at > v_t0;
  with g as (
    insert into hq_hint (family_id, kind, ref, delta)
      select v_fid, 'correct', n::text, 1 from generate_series(1, v_ok/5) n
      union all select v_fid, 'mission', d.day::text, 2 from hq_bull_day d where d.family_id = v_fid and d.day >= (v_t0 at time zone 'Asia/Seoul')::date
      union all select v_fid, 'perf', d.day::text, 1 from hq_bull_day d where d.family_id = v_fid and d.day >= (v_t0 at time zone 'Asia/Seoul')::date and d.correct >= d.done * 0.7
      union all select v_fid, 'clear', c.day::text, 1 from hq_clear c where c.family_id = v_fid and c.created_at > v_t0
      union all select v_fid, 'level', l.level::text, 1 from hq_levelup l where l.family_id = v_fid and l.reached_at > v_t0
    on conflict do nothing returning delta)
  select coalesce(sum(delta),0) into v_new from g;
  select coalesce(sum(delta),0) into v_bal from hq_hint where family_id = v_fid;
  return jsonb_build_object('left', v_bal, 'got', v_new, 'to_next', 5 - v_ok % 5);
end $$;

create or replace function public.hq_hint_get(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin return hq_hint_settle(hq_fid(p_code)); end $$;

-- 힌트권 1장 쓰기. 같은 문제의 같은 단계 힌트는 하루에 한 번만 빠짐
create or replace function public.hq_hint_use(p_code text, p_pid text, p_step int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_fid uuid := hq_fid(p_code); v jsonb;
  v_ref text := left(p_pid,40) || ':' || p_step || ':' || (now() at time zone 'Asia/Seoul')::date;
begin
  v := hq_hint_settle(v_fid);
  if exists (select 1 from hq_hint where family_id = v_fid and kind = 'use' and ref = v_ref) then return v; end if;
  if (v->>'left')::int < 1 then raise exception '힌트권이 없어요. 문제를 풀어서 모아 보자!'; end if;
  insert into hq_hint (family_id, kind, ref, delta) values (v_fid, 'use', v_ref, -1);
  return v || jsonb_build_object('left', (v->>'left')::int - 1);
end $$;

-- 오답을 스스로 해결하면 1장 (오늘 틀린 기록이 있는 문제만, 문제마다 하루 한 번)
create or replace function public.hq_hint_solved(p_code text, p_pid text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_fid uuid := hq_fid(p_code); v_day date := (now() at time zone 'Asia/Seoul')::date; v jsonb; n int;
begin
  v := hq_hint_settle(v_fid);
  if not exists (select 1 from hq_bull_log where family_id = v_fid and pid = p_pid and day = v_day and not correct) then return v; end if;
  insert into hq_hint (family_id, kind, ref, delta) values (v_fid, 'solved', left(p_pid,40) || ':' || v_day, 1) on conflict do nothing;
  get diagnostics n = row_count;
  return v || jsonb_build_object('left', (v->>'left')::int + n, 'got', (v->>'got')::int + n);
end $$;

revoke execute on function public.hq_hint_settle(uuid) from public, anon, authenticated;
revoke execute on function public.hq_hint_get(text), public.hq_hint_use(text,text,int), public.hq_hint_solved(text,text) from public;
grant execute on function public.hq_hint_get(text), public.hq_hint_use(text,text,int), public.hq_hint_solved(text,text) to anon, authenticated;

-- ───────── 🎁 등급 상자 + 황소 이벤트 (2026-12-30 추가, 하람이 아이디어) ─────────
-- hq_box : 잘했을 때 받는 선물 상자. 코인으로는 살 수 없고, (kind, ref)가 같으면 한 번만 생김
--   q(상자 질) 0 끝까지 해냄 · 1 잘함 · 2 아주 잘함 → 질이 높을수록 높은 등급이 잘 나옴
--   황소 미션(70%↑ 1, 90%↑ 2, 그 밖 0) · 황소 모의고사(20점↑ 1, 40점↑ 2) · 올클리어 3번마다 1 · 레벨 업 1(5레벨마다 2) · 이벤트 성공 1~2
-- 등급 0 일반 · 1 희귀 · 2 영웅 · 3 신화 · 4 전설 · 5 울트라. 뽑기는 서버에서만 함
alter table public.hq_hint drop constraint if exists hq_hint_kind_check;
alter table public.hq_hint add constraint hq_hint_kind_check check (kind in ('start','correct','mission','perf','clear','level','solved','use','box'));
create table if not exists public.hq_box (
  id bigserial primary key,
  family_id uuid not null references public.hq_family(id) on delete cascade,
  kind text not null check (kind in ('start','mission','mock','clear','level','event')),
  ref text not null default '',
  q int not null check (q between 0 and 2),
  rarity int, coins int, hints int,
  created_at timestamptz not null default now(),
  opened_at timestamptz,
  unique (family_id, kind, ref)
);
alter table public.hq_box enable row level security;
revoke all on public.hq_box from anon, authenticated;

-- 그날의 이벤트: 토요일은 보스전, 다른 날은 세 번에 한 번쯤 (가족과 날짜로 정해져 하루 동안 바뀌지 않음)
create or replace function public.hq_event_on(v_fid uuid, v_day date) returns text
language sql immutable set search_path = public as $$
  select case when extract(dow from v_day) = 6 then 'boss' when h % 100 < 35 then (array['combo','hunt'])[1 + (h / 100) % 2] end
  from (select ('x' || substr(md5(v_fid::text || v_day::text), 1, 6))::bit(24)::int as h) x;
$$;

-- 새로 번 상자를 만들고, 안 연 상자·모은 등급·오늘 이벤트를 돌려줌 (밖에서 직접 부를 수 없음)
create or replace function public.hq_box_settle(v_fid uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_t0 timestamptz; v_day date := (now() at time zone 'Asia/Seoul')::date; v_ev text; v_goal int; v_n int := 0; v_next jsonb;
begin
  perform 1 from hq_family where id = v_fid for update;
  insert into hq_box (family_id, kind, q) values (v_fid, 'start', 1) on conflict do nothing;
  select created_at into v_t0 from hq_box where family_id = v_fid and kind = 'start';
  insert into hq_box (family_id, kind, ref, q)
    select v_fid, 'mission', d.day::text, case when d.correct >= d.done * 0.9 then 2 when d.correct >= d.done * 0.7 then 1 else 0 end
      from hq_bull_day d where d.family_id = v_fid and d.day >= (v_t0 at time zone 'Asia/Seoul')::date
    union all select v_fid, 'mock', m.id::text, case when m.score * 60 >= m.max_score * 40 then 2 when m.score * 60 >= m.max_score * 20 then 1 else 0 end
      from hq_bull_mock m where m.family_id = v_fid and m.xp > 0 and m.created_at > v_t0
    union all select v_fid, 'clear', n::text, 1
      from generate_series(1, (select count(*)::int / 3 from hq_clear c where c.family_id = v_fid and c.created_at > v_t0)) n
    union all select v_fid, 'level', l.level::text, case when l.level % 5 = 0 then 2 else 1 end
      from hq_levelup l where l.family_id = v_fid and l.reached_at > v_t0
  on conflict do nothing;
  v_ev := hq_event_on(v_fid, v_day);
  if v_ev = 'boss' then v_goal := 2;
    select count(distinct pid) into v_n from hq_bull_log where family_id = v_fid and day = v_day and mode in ('daily','review','free') and correct and not hint and level >= 3;
  elsif v_ev = 'combo' then v_goal := 5;
    select coalesce(max(c),0) into v_n from (select count(distinct pid) c from
      (select pid, correct and not hint as ok, sum(case when correct and not hint then 0 else 1 end) over (order by id) g
         from hq_bull_log where family_id = v_fid and day = v_day and mode in ('daily','review','free')) a where ok group by g) b;
  elsif v_ev = 'hunt' then v_goal := 2;
    select count(*) into v_n from hq_hint where family_id = v_fid and kind = 'solved' and ref like '%:' || v_day;
  end if;
  if v_ev is not null and v_n >= v_goal then
    insert into hq_box (family_id, kind, ref, q) values (v_fid, 'event', v_day::text, case when v_ev = 'boss' then 2 else 1 end) on conflict do nothing;
  end if;
  select jsonb_build_object('day', v_day + n, 'type', hq_event_on(v_fid, v_day + n)) into v_next
    from generate_series(1, 7) n where hq_event_on(v_fid, v_day + n) is not null order by n limit 1;
  return jsonb_build_object(
    'boxes', coalesce((select jsonb_agg(jsonb_build_object('id',id,'kind',kind,'q',q) order by id) from hq_box where family_id = v_fid and opened_at is null), '[]'::jsonb),
    'got', coalesce((select jsonb_object_agg(rarity, c) from (select rarity, count(*) c from hq_box where family_id = v_fid and opened_at is not null group by rarity) t), '{}'::jsonb),
    'event', case when v_ev is null then null else jsonb_build_object('type', v_ev, 'n', least(v_n, v_goal), 'goal', v_goal) end,
    'next', v_next);
end $$;

create or replace function public.hq_box_get(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin return hq_box_settle(hq_fid(p_code)); end $$;

-- 상자 열기: 등급을 뽑아 코인·힌트권을 바로 지급. 이미 연 상자는 다시 주지 않음
create or replace function public.hq_box_open(p_code text, p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_fid uuid := hq_fid(p_code); b hq_box; w int[]; x numeric := random() * 100; r int := 0; s numeric := 0; v_c int; v_h int;
begin
  perform 1 from hq_family where id = v_fid for update;
  select * into b from hq_box where id = p_id and family_id = v_fid for update;
  if b.id is null then raise exception '없는 상자예요'; end if;
  if b.opened_at is not null then raise exception '이미 연 상자예요'; end if;
  w := case b.q when 0 then array[60,30,10,0,0,0] when 1 then array[35,30,20,10,4,1] else array[0,30,35,22,10,3] end;
  for i in 1..6 loop s := s + w[i]; if x < s then r := i - 1; exit; end if; end loop;
  v_c := (array[0,20,60,150,400,1000])[r + 1]; v_h := (array[1,1,1,2,2,3])[r + 1];
  update hq_box set rarity = r, coins = v_c, hints = v_h, opened_at = now() where id = b.id;
  update hq_family set coins = coins + v_c where id = v_fid;
  insert into hq_hint (family_id, kind, ref, delta) values (v_fid, 'box', b.id::text, v_h) on conflict do nothing;
  return jsonb_build_object('rarity', r, 'coins', v_c, 'hints', v_h);
end $$;
revoke execute on function public.hq_event_on(uuid,date), public.hq_box_settle(uuid) from public, anon, authenticated;
revoke execute on function public.hq_box_get(text), public.hq_box_open(text,bigint) from public, anon, authenticated;
grant execute on function public.hq_box_get(text), public.hq_box_open(text,bigint) to anon;
