-- الدرع الرقمي — الإرسال المباشر للنتيجة النهائية فقط
-- شغّلي هذا الملف مرة واحدة في Supabase SQL Editor بعد استبدال القيمتين
-- المميزتين بـ CHANGE_ME في قسم الإعداد أسفل الملف.
-- لا يحتوي هذا الملف على service_role أو كلمة سر قاعدة البيانات.

begin;

set local search_path = public, extensions, pg_temp;
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.digital_shield_classes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  class_code_hash bytea not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.digital_shield_teachers (
  class_id uuid not null references public.digital_shield_classes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'teacher' check (role = 'teacher'),
  created_at timestamptz not null default now(),
  primary key (class_id, user_id)
);

create table if not exists public.digital_shield_results (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.digital_shield_classes(id) on delete restrict,
  submission_id uuid not null unique,
  certificate_id text not null check (certificate_id ~ '^CERT-SEC6-[A-Za-z0-9-]{4,40}$'),
  reference_code text not null unique check (reference_code ~ '^DS-[A-Z0-9]{8}$'),
  student_name text not null check (char_length(student_name) between 2 and 80),
  section text not null check (section ~ '^[A-Za-z0-9-]{2,12}$'),
  finished_at timestamptz not null,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  payload_bytes integer not null check (payload_bytes between 1 and 32768),
  created_at timestamptz not null default now(),
  unique (class_id, certificate_id)
);

create index if not exists digital_shield_results_class_created_idx
  on public.digital_shield_results (class_id, created_at desc);
create index if not exists digital_shield_teachers_user_idx
  on public.digital_shield_teachers (user_id);

alter table public.digital_shield_classes enable row level security;
alter table public.digital_shield_teachers enable row level security;
alter table public.digital_shield_results enable row level security;

-- لا صلاحيات مباشرة للطالب المجهول على أي جدول.
revoke all on table public.digital_shield_classes from anon, authenticated;
revoke all on table public.digital_shield_teachers from anon, authenticated;
revoke all on table public.digital_shield_results from anon, authenticated;

-- المعلمة المسجلة فقط، وRLS أدناه يقيدها بفصلها.
grant select on table public.digital_shield_classes to authenticated;
grant select on table public.digital_shield_teachers to authenticated;
grant select, delete on table public.digital_shield_results to authenticated;

drop policy if exists "teacher reads own class" on public.digital_shield_classes;
create policy "teacher reads own class"
  on public.digital_shield_classes
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.digital_shield_teachers t
      where t.class_id = digital_shield_classes.id
        and t.user_id = auth.uid()
    )
  );

drop policy if exists "teacher reads own membership" on public.digital_shield_teachers;
create policy "teacher reads own membership"
  on public.digital_shield_teachers
  for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "teacher reads own class results" on public.digital_shield_results;
create policy "teacher reads own class results"
  on public.digital_shield_results
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.digital_shield_teachers t
      where t.class_id = digital_shield_results.class_id
        and t.user_id = auth.uid()
    )
  );

drop policy if exists "teacher deletes own class results" on public.digital_shield_results;
create policy "teacher deletes own class results"
  on public.digital_shield_results
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.digital_shield_teachers t
      where t.class_id = digital_shield_results.class_id
        and t.user_id = auth.uid()
    )
  );

create or replace function public.submit_digital_shield_result(
  p_class_code text,
  p_submission_id uuid,
  p_certificate_id text,
  p_payload jsonb
)
returns table(reference_code text, duplicate boolean)
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_class public.digital_shield_classes%rowtype;
  v_existing public.digital_shield_results%rowtype;
  v_payload_bytes integer;
  v_student_name text;
  v_section text;
  v_finished_at timestamptz;
  v_reference text;
  v_attempt integer := 0;
begin
  if p_class_code is null or char_length(trim(p_class_code)) not between 10 and 64 then
    raise exception 'invalid class code' using errcode = '22023';
  end if;
  if p_submission_id is null then
    raise exception 'missing submission id' using errcode = '22023';
  end if;
  if p_certificate_id is null or p_certificate_id !~ '^CERT-SEC6-[A-Za-z0-9-]{4,40}$' then
    raise exception 'invalid certificate id' using errcode = '22023';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'invalid payload' using errcode = '22023';
  end if;

  v_payload_bytes := octet_length(p_payload::text);
  if v_payload_bytes > 32768 then
    raise exception 'payload too large' using errcode = '22023';
  end if;

  select c.* into v_class
  from public.digital_shield_classes c
  where c.is_active
    and c.class_code_hash = digest(upper(regexp_replace(trim(p_class_code), '\s+', '', 'g')), 'sha256')
  limit 1;

  if not found then
    raise exception 'invalid class code' using errcode = '22023';
  end if;

  -- منع التكرار عند إعادة الإرسال بعد انقطاع الإنترنت.
  select r.* into v_existing
  from public.digital_shield_results r
  where r.submission_id = p_submission_id
     or (r.class_id = v_class.id and r.certificate_id = p_certificate_id)
  order by case when r.submission_id = p_submission_id then 0 else 1 end
  limit 1;

  if found then
    if v_existing.class_id <> v_class.id then
      raise exception 'invalid submission' using errcode = '22023';
    end if;
    return query select v_existing.reference_code, true;
    return;
  end if;

  -- تحقق صارم من شكل النتيجة النهائية قبل قبولها.
  if coalesce((p_payload ->> 'v')::integer, 0) <> 2
     or coalesce(p_payload ->> 'certId', '') <> p_certificate_id
     or jsonb_typeof(p_payload -> 'diag') <> 'object'
     or jsonb_typeof(p_payload -> 'book') <> 'object'
     or jsonb_typeof(p_payload -> 'levels') <> 'object'
     or jsonb_typeof(p_payload -> 'mastery') <> 'object'
     or jsonb_typeof(p_payload #> '{diag,answers}') <> 'array'
     or jsonb_typeof(p_payload #> '{levels,answers}') <> 'array'
     or jsonb_typeof(p_payload #> '{mastery,attempts}') <> 'array'
     or jsonb_array_length(p_payload #> '{diag,answers}') > 20
     or jsonb_array_length(p_payload #> '{levels,answers}') > 120
     or jsonb_array_length(p_payload #> '{mastery,attempts}') not between 1 and 10
     or coalesce((p_payload #>> '{mastery,bestScore}')::numeric, 0) < 80
     or coalesce((p_payload #>> '{mastery,bestScore}')::numeric, 101) > 100
     or coalesce((p_payload #>> '{diag,score}')::numeric, -1) not between 0 and 100
  then
    raise exception 'invalid final result' using errcode = '22023';
  end if;

  v_student_name := trim(coalesce(p_payload ->> 'name', ''));
  v_section := trim(coalesce(p_payload ->> 'section', ''));
  if char_length(v_student_name) not between 2 and 80
     or v_section !~ '^[A-Za-z0-9-]{2,12}$' then
    raise exception 'invalid student identity' using errcode = '22023';
  end if;

  begin
    v_finished_at := (p_payload ->> 'finishedAt')::timestamptz;
  exception when others then
    raise exception 'invalid finished time' using errcode = '22023';
  end;
  if v_finished_at < now() - interval '370 days' or v_finished_at > now() + interval '2 days' then
    raise exception 'invalid finished time' using errcode = '22023';
  end if;

  -- حد بسيط ضد الإغراق حتى لو تسرّب رمز الفصل.
  if (
    select count(*)
    from public.digital_shield_results r
    where r.class_id = v_class.id
      and r.created_at >= now() - interval '1 hour'
  ) >= 200 then
    raise exception 'too many submissions, try later' using errcode = '54000';
  end if;

  loop
    v_attempt := v_attempt + 1;
    v_reference := 'DS-' || upper(substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 8));
    begin
      insert into public.digital_shield_results (
        class_id,
        submission_id,
        certificate_id,
        reference_code,
        student_name,
        section,
        finished_at,
        payload,
        payload_bytes
      ) values (
        v_class.id,
        p_submission_id,
        p_certificate_id,
        v_reference,
        v_student_name,
        v_section,
        v_finished_at,
        p_payload,
        v_payload_bytes
      );
      return query select v_reference, false;
      return;
    exception
      when unique_violation then
        select r.* into v_existing
        from public.digital_shield_results r
        where r.submission_id = p_submission_id
           or (r.class_id = v_class.id and r.certificate_id = p_certificate_id)
        limit 1;
        if found and v_existing.class_id = v_class.id then
          return query select v_existing.reference_code, true;
          return;
        end if;
        if v_attempt >= 5 then
          raise;
        end if;
    end;
  end loop;
end;
$$;

revoke all on function public.submit_digital_shield_result(text, uuid, text, jsonb) from public;
grant execute on function public.submit_digital_shield_result(text, uuid, text, jsonb) to anon, authenticated;

comment on table public.digital_shield_results is
  'Final Digital Shield results only. Anonymous students submit through RPC and cannot read results.';
comment on function public.submit_digital_shield_result(text, uuid, text, jsonb) is
  'Validates class code and final-result payload, deduplicates submission/certificate, returns a short reference.';

-- =====================================================================
-- الإعداد الأول: استبدلي القيمتين التاليتين قبل التشغيل.
-- 1) بريد حساب المعلمة الذي أنشأتِه في Supabase Authentication.
-- 2) رمز فصل طويل عشوائي من 10 إلى 64 حرفًا/رقمًا، تعطينه لطلابك فقط.
-- لا ترسلي رمز الفصل أو كلمة سر المعلمة في المحادثة.
-- =====================================================================
do $$
declare
  v_teacher_email text := 'CHANGE_ME_TEACHER_EMAIL';
  v_class_code text := 'CHANGE_ME_LONG_RANDOM_CLASS_CODE';
  v_teacher_id uuid;
  v_class_id uuid;
begin
  if v_teacher_email like 'CHANGE_ME%' or v_class_code like 'CHANGE_ME%' then
    raise exception 'Replace CHANGE_ME_TEACHER_EMAIL and CHANGE_ME_LONG_RANDOM_CLASS_CODE before running this SQL';
  end if;
  if char_length(v_class_code) not between 10 and 64 then
    raise exception 'Class code must be 10 to 64 characters';
  end if;

  select id into v_teacher_id
  from auth.users
  where lower(email) = lower(trim(v_teacher_email))
  limit 1;

  if v_teacher_id is null then
    raise exception 'Teacher Auth user not found. Create the teacher user first, then rerun this SQL';
  end if;

  insert into public.digital_shield_classes (name, class_code_hash)
  values (
    'الدرع الرقمي — الصف السادس',
    digest(upper(regexp_replace(trim(v_class_code), '\s+', '', 'g')), 'sha256')
  )
  on conflict (class_code_hash) do update
    set is_active = true
  returning id into v_class_id;

  insert into public.digital_shield_teachers (class_id, user_id, role)
  values (v_class_id, v_teacher_id, 'teacher')
  on conflict (class_id, user_id) do nothing;
end;
$$;

commit;

-- فحص سريع بعد التشغيل: يجب أن يرجع صفًا واحدًا للفصل وصفًا واحدًا للمعلمة.
select
  (select count(*) from public.digital_shield_classes where is_active) as active_classes,
  (select count(*) from public.digital_shield_teachers) as teachers,
  (select count(*) from public.digital_shield_results) as results;
