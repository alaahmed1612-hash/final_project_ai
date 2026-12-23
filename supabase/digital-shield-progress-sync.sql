-- الدرع الرقمي — حفظ تقدم الطالب عبر الأجهزة بالاسم + رقم سري من 4 أرقام
-- شغّلي هذا الملف مرة واحدة في Supabase SQL Editor (نفس مشروع FINAL_PROJECT_AI
-- الذي يعمل عليه إرسال النتيجة النهائية). لا يحتاج أي استبدال قيم، ولا يحتوي
-- على service_role أو كلمة سر قاعدة البيانات أو رمز الفصل.
-- الرقم السري لا يُخزن نصيًا أبدًا: يُخزن hash مملّح (bcrypt) فقط، ورمز الفصل
-- يبقى hash كما هو في جدول الفصول الحالي.

begin;

set local search_path = public, extensions, pg_temp;
create extension if not exists pgcrypto with schema extensions;

-- يعتمد هذا الملف على جداول الإرسال المباشر الموجودة أصلًا
-- (digital_shield_classes / digital_shield_teachers). إن لم توجد، توقفي وشغّلي
-- ملف digital-shield-direct-results.sql أولًا.
do $$
begin
  if to_regclass('public.digital_shield_classes') is null
     or to_regclass('public.digital_shield_teachers') is null then
    raise exception 'Run digital-shield-direct-results.sql first: classes/teachers tables are missing';
  end if;
end;
$$;

create table if not exists public.digital_shield_progress (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.digital_shield_classes(id) on delete restrict,
  name_norm text not null check (char_length(name_norm) between 3 and 80),
  display_name text not null check (char_length(display_name) between 3 and 80),
  section text not null check (section ~ '^[A-Za-z0-9-]{2,12}$'),
  pin_hash text not null,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  payload_bytes integer not null check (payload_bytes between 1 and 262144),
  revision bigint not null default 1 check (revision >= 1),
  failed_attempts integer not null default 0 check (failed_attempts >= 0),
  locked_until timestamptz,
  last_failed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (class_id, name_norm, section)
);

create index if not exists digital_shield_progress_class_updated_idx
  on public.digital_shield_progress (class_id, updated_at desc);

alter table public.digital_shield_progress enable row level security;

-- لا وصول مباشر مجهول للجدول؛ الطالب يمر فقط عبر دوال RPC أدناه.
revoke all on table public.digital_shield_progress from anon, authenticated;

-- المعلمة المسجلة فقط ترى قائمة التقدم وتحذف/تصفّر ملف طالب، وRLS يقيدها بفصلها.
grant select, delete on table public.digital_shield_progress to authenticated;

drop policy if exists "teacher reads own class progress" on public.digital_shield_progress;
create policy "teacher reads own class progress"
  on public.digital_shield_progress
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.digital_shield_teachers t
      where t.class_id = digital_shield_progress.class_id
        and t.user_id = auth.uid()
    )
  );

drop policy if exists "teacher deletes own class progress" on public.digital_shield_progress;
create policy "teacher deletes own class progress"
  on public.digital_shield_progress
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.digital_shield_teachers t
      where t.class_id = digital_shield_progress.class_id
        and t.user_id = auth.uid()
    )
  );

-- تحميل التقدم: يرجع حالة واضحة دون استثناءات حتى يتصرف الموقع بهدوء.
-- status: ok | not_found | wrong_pin | locked | invalid_class | invalid_input
create or replace function public.load_digital_shield_progress(
  p_class_code text,
  p_name_norm text,
  p_section text,
  p_pin text
)
returns table(status text, payload jsonb, revision bigint, updated_at timestamptz)
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_class_id uuid;
  v_row public.digital_shield_progress%rowtype;
begin
  if p_pin is null or p_pin !~ '^[0-9]{4}$'
     or p_name_norm is null or char_length(trim(p_name_norm)) not between 3 and 80
     or p_section is null or trim(p_section) !~ '^[A-Za-z0-9-]{2,12}$' then
    return query select 'invalid_input'::text, null::jsonb, null::bigint, null::timestamptz;
    return;
  end if;

  select c.id into v_class_id
  from public.digital_shield_classes c
  where c.is_active
    and c.class_code_hash = digest(upper(regexp_replace(trim(coalesce(p_class_code, '')), '\s+', '', 'g')), 'sha256')
  limit 1;

  if v_class_id is null then
    return query select 'invalid_class'::text, null::jsonb, null::bigint, null::timestamptz;
    return;
  end if;

  select p.* into v_row
  from public.digital_shield_progress p
  where p.class_id = v_class_id
    and p.name_norm = trim(p_name_norm)
    and p.section = trim(p_section)
  for update;

  if not found then
    return query select 'not_found'::text, null::jsonb, null::bigint, null::timestamptz;
    return;
  end if;

  if v_row.locked_until is not null and v_row.locked_until > now() then
    return query select 'locked'::text, null::jsonb, null::bigint, null::timestamptz;
    return;
  end if;

  if v_row.pin_hash <> crypt(p_pin, v_row.pin_hash) then
    update public.digital_shield_progress
    set failed_attempts = failed_attempts + 1,
        last_failed_at = now(),
        locked_until = case when failed_attempts + 1 >= 5
                            then now() + interval '5 minutes' else locked_until end
    where id = v_row.id;
    return query select 'wrong_pin'::text, null::jsonb, null::bigint, null::timestamptz;
    return;
  end if;

  if v_row.failed_attempts > 0 or v_row.locked_until is not null then
    update public.digital_shield_progress
    set failed_attempts = 0, locked_until = null
    where id = v_row.id;
  end if;

  return query select 'ok'::text, v_row.payload, v_row.revision, v_row.updated_at;
end;
$$;

-- حفظ التقدم: ينشئ الملف أول مرة بالرقم السري المختار، وبعدها يشترط تطابقه.
-- p_base_revision هو آخر مراجعة يعرفها الجهاز؛ إن تقدّم الخادم عنها يرجع
-- conflict مع الحمولة الأحدث بدل الكتابة فوقها بصمت.
-- status: ok | wrong_pin | locked | conflict | invalid_class | invalid_input | rate_limited
create or replace function public.save_digital_shield_progress(
  p_class_code text,
  p_name_norm text,
  p_display_name text,
  p_section text,
  p_pin text,
  p_payload jsonb,
  p_base_revision bigint default 0
)
returns table(status text, payload jsonb, revision bigint, updated_at timestamptz)
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_class_id uuid;
  v_row public.digital_shield_progress%rowtype;
  v_bytes integer;
  v_now timestamptz := now();
begin
  if p_pin is null or p_pin !~ '^[0-9]{4}$'
     or p_name_norm is null or char_length(trim(p_name_norm)) not between 3 and 80
     or p_display_name is null or char_length(trim(p_display_name)) not between 3 and 80
     or p_section is null or trim(p_section) !~ '^[A-Za-z0-9-]{2,12}$'
     or p_payload is null or jsonb_typeof(p_payload) <> 'object'
     or jsonb_typeof(p_payload -> 'app') <> 'object' then
    return query select 'invalid_input'::text, null::jsonb, null::bigint, null::timestamptz;
    return;
  end if;

  v_bytes := octet_length(p_payload::text);
  if v_bytes > 262144 then
    return query select 'invalid_input'::text, null::jsonb, null::bigint, null::timestamptz;
    return;
  end if;

  select c.id into v_class_id
  from public.digital_shield_classes c
  where c.is_active
    and c.class_code_hash = digest(upper(regexp_replace(trim(coalesce(p_class_code, '')), '\s+', '', 'g')), 'sha256')
  limit 1;

  if v_class_id is null then
    return query select 'invalid_class'::text, null::jsonb, null::bigint, null::timestamptz;
    return;
  end if;

  select p.* into v_row
  from public.digital_shield_progress p
  where p.class_id = v_class_id
    and p.name_norm = trim(p_name_norm)
    and p.section = trim(p_section)
  for update;

  if not found then
    -- حد بسيط ضد إغراق إنشاء الملفات حتى لو تسرّب رمز الفصل.
    if (
      select count(*)
      from public.digital_shield_progress p
      where p.class_id = v_class_id
        and p.created_at >= now() - interval '1 hour'
    ) >= 200 then
      return query select 'rate_limited'::text, null::jsonb, null::bigint, null::timestamptz;
      return;
    end if;

    begin
      insert into public.digital_shield_progress (
        class_id, name_norm, display_name, section, pin_hash,
        payload, payload_bytes, revision, created_at, updated_at
      ) values (
        v_class_id, trim(p_name_norm), trim(p_display_name), trim(p_section),
        crypt(p_pin, gen_salt('bf', 8)),
        p_payload, v_bytes, 1, v_now, v_now
      )
      returning * into v_row;
      return query select 'ok'::text, null::jsonb, v_row.revision, v_row.updated_at;
      return;
    exception when unique_violation then
      -- جهازان أنشآ الملف في اللحظة نفسها: نعيد القراءة ونتابع كتحديث.
      select p.* into v_row
      from public.digital_shield_progress p
      where p.class_id = v_class_id
        and p.name_norm = trim(p_name_norm)
        and p.section = trim(p_section)
      for update;
      if not found then
        return query select 'invalid_input'::text, null::jsonb, null::bigint, null::timestamptz;
        return;
      end if;
    end;
  end if;

  if v_row.locked_until is not null and v_row.locked_until > now() then
    return query select 'locked'::text, null::jsonb, null::bigint, null::timestamptz;
    return;
  end if;

  if v_row.pin_hash <> crypt(p_pin, v_row.pin_hash) then
    update public.digital_shield_progress
    set failed_attempts = failed_attempts + 1,
        last_failed_at = now(),
        locked_until = case when failed_attempts + 1 >= 5
                            then now() + interval '5 minutes' else locked_until end
    where id = v_row.id;
    return query select 'wrong_pin'::text, null::jsonb, null::bigint, null::timestamptz;
    return;
  end if;

  if coalesce(p_base_revision, 0) <> v_row.revision then
    return query select 'conflict'::text, v_row.payload, v_row.revision, v_row.updated_at;
    return;
  end if;

  update public.digital_shield_progress
  set display_name = trim(p_display_name),
      payload = p_payload,
      payload_bytes = v_bytes,
      revision = revision + 1,
      failed_attempts = 0,
      locked_until = null,
      updated_at = v_now
  where id = v_row.id
  returning * into v_row;

  return query select 'ok'::text, null::jsonb, v_row.revision, v_row.updated_at;
end;
$$;

-- حذف تقدم الطالب نفسه (عند إعادة رحلته من جهازه) بشرط رقمه السري.
-- status: ok | not_found | wrong_pin | locked | invalid_class | invalid_input
create or replace function public.delete_digital_shield_progress(
  p_class_code text,
  p_name_norm text,
  p_section text,
  p_pin text
)
returns table(status text)
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_class_id uuid;
  v_row public.digital_shield_progress%rowtype;
begin
  if p_pin is null or p_pin !~ '^[0-9]{4}$'
     or p_name_norm is null or char_length(trim(p_name_norm)) not between 3 and 80
     or p_section is null or trim(p_section) !~ '^[A-Za-z0-9-]{2,12}$' then
    return query select 'invalid_input'::text;
    return;
  end if;

  select c.id into v_class_id
  from public.digital_shield_classes c
  where c.is_active
    and c.class_code_hash = digest(upper(regexp_replace(trim(coalesce(p_class_code, '')), '\s+', '', 'g')), 'sha256')
  limit 1;

  if v_class_id is null then
    return query select 'invalid_class'::text;
    return;
  end if;

  select p.* into v_row
  from public.digital_shield_progress p
  where p.class_id = v_class_id
    and p.name_norm = trim(p_name_norm)
    and p.section = trim(p_section)
  for update;

  if not found then
    return query select 'not_found'::text;
    return;
  end if;

  if v_row.locked_until is not null and v_row.locked_until > now() then
    return query select 'locked'::text;
    return;
  end if;

  if v_row.pin_hash <> crypt(p_pin, v_row.pin_hash) then
    update public.digital_shield_progress
    set failed_attempts = failed_attempts + 1,
        last_failed_at = now(),
        locked_until = case when failed_attempts + 1 >= 5
                            then now() + interval '5 minutes' else locked_until end
    where id = v_row.id;
    return query select 'wrong_pin'::text;
    return;
  end if;

  delete from public.digital_shield_progress where id = v_row.id;
  return query select 'ok'::text;
end;
$$;

revoke all on function public.load_digital_shield_progress(text, text, text, text) from public;
revoke all on function public.save_digital_shield_progress(text, text, text, text, text, jsonb, bigint) from public;
revoke all on function public.delete_digital_shield_progress(text, text, text, text) from public;
grant execute on function public.load_digital_shield_progress(text, text, text, text) to anon, authenticated;
grant execute on function public.save_digital_shield_progress(text, text, text, text, text, jsonb, bigint) to anon, authenticated;
grant execute on function public.delete_digital_shield_progress(text, text, text, text) to anon, authenticated;

comment on table public.digital_shield_progress is
  'Per-student Digital Shield progress for cross-device resume. PIN stored only as bcrypt hash; anonymous access only via RPC.';
comment on function public.load_digital_shield_progress(text, text, text, text) is
  'Returns saved progress when class code + normalized name + section + 4-digit PIN match; locks after repeated wrong PINs.';
comment on function public.save_digital_shield_progress(text, text, text, text, text, jsonb, bigint) is
  'Creates the progress profile on first save with the chosen PIN, then requires it; revision check prevents silent overwrite from another device.';

commit;

-- فحص سريع بعد التشغيل: يجب أن يرجع progress_profiles = 0 في البداية.
select
  (select count(*) from public.digital_shield_classes where is_active) as active_classes,
  (select count(*) from public.digital_shield_progress) as progress_profiles;
