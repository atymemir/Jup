-- External delivery of committed Jup events. Old notifications are not replayed.
begin;
create table public.fb_delivery_preferences (
  user_id uuid primary key references auth.users on delete cascade,
  email_enabled boolean not null default false,
  locale text not null default 'ru' check(locale in ('ru','kk','en'))
);
create table public.fb_delivery_queue (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  event_key text not null,
  kind text not null,
  entity_id uuid not null,
  reminder_at timestamptz,
  lead_minutes int check(lead_minutes in (15,60)),
  email_only boolean not null default false,
  available_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '20 hours',
  claim uuid,
  attempts int not null default 0,
  done boolean not null default false,
  last_result text,
  unique(user_id,event_key)
);
create index fb_delivery_test_state on public.fb_delivery_queue(user_id,id desc) where kind='channel_test';
create index fb_delivery_ready on public.fb_delivery_queue(available_at,id) where not done;
alter table public.fb_delivery_preferences enable row level security;
alter table public.fb_delivery_queue enable row level security;
revoke all on public.fb_delivery_preferences,public.fb_delivery_queue from public,anon,authenticated;
revoke all on sequence public.fb_delivery_queue_id_seq from public,anon,authenticated;

create function public.fb_delivery_settings(p_email boolean default null,p_notices boolean default null,p_reminders boolean default null,p_locale text default null,p_test boolean default false)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); tg fb_telegram; verified boolean; test_state text;
begin
  if u is null then raise exception 'Войдите в аккаунт.' using errcode='42501'; end if;
  select email_confirmed_at is not null and nullif(email,'') is not null into verified from auth.users where id=u;
  if p_email then
    if not coalesce(verified,false) then raise exception 'Подтвердите почту в аккаунте.'; end if;
  end if;
  if p_email is not null or p_locale is not null then
    insert into fb_delivery_preferences(user_id,email_enabled,locale) values(u,coalesce(p_email,false),coalesce(p_locale,'ru'))
    on conflict(user_id) do update set email_enabled=coalesce(p_email,fb_delivery_preferences.email_enabled),
      locale=coalesce(p_locale,fb_delivery_preferences.locale)
    where (p_email is not null and p_email<>fb_delivery_preferences.email_enabled)
       or (p_locale is not null and p_locale<>fb_delivery_preferences.locale);
  end if;
  if p_notices is not null or p_reminders is not null then
    update fb_telegram set notices_enabled=coalesce(p_notices,notices_enabled),
      reminders_enabled=coalesce(p_reminders,reminders_enabled) where user_id=u and chat_id is not null;
    if not found then raise exception 'Сначала подключите Telegram.'; end if;
  end if;
  select * into tg from fb_telegram where user_id=u;
  if p_test then
    if not (coalesce(tg.notices_enabled and tg.chat_id is not null,false) or
        (verified and exists(select from fb_delivery_preferences where user_id=u and email_enabled))) then
      raise exception 'Сначала включите канал уведомлений.';
    end if;
    insert into fb_delivery_queue(user_id,event_key,kind,entity_id,expires_at)
      values(u,'channel-test:'||floor(extract(epoch from now())/300),'channel_test',u,now()+interval '10 minutes')
      on conflict do nothing;
  end if;
  select case when last_result='sent' then 'sent' when done or attempts>=10 or expires_at<=now() then 'failed' else 'queued' end
    into test_state from fb_delivery_queue where user_id=u and kind='channel_test' and expires_at>now()-interval '5 minutes'
    order by id desc limit 1;
  return jsonb_build_object('linked',tg.chat_id is not null,'notices',coalesce(tg.notices_enabled,false),
    'reminders',coalesce(tg.reminders_enabled,false),'verified',coalesce(verified,false),'testState',test_state,
    'email',exists(select from fb_delivery_preferences where user_id=u and email_enabled));
end $$;

create function public.fb_enqueue_delivery() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if new.kind <> 'lesson_soon' and
    (exists(select from fb_telegram where user_id=new.user_id and chat_id is not null and notices_enabled)
    or exists(select from fb_delivery_preferences where user_id=new.user_id and email_enabled)) then
    insert into fb_delivery_queue(user_id,event_key,kind,entity_id)
      values(new.user_id,new.event_key,new.kind,new.entity_id) on conflict do nothing;
  end if;
  return new;
end $$;
create trigger fb_external_notice after insert on public.fb_notifications
for each row execute function public.fb_enqueue_delivery();

-- One reminder per upcoming slot for a group tutor, even with multiple students.
create function public.fb_prepare_reminders() returns void
language sql security definer set search_path=public,pg_temp as $$
  with upcoming as (
    select distinct on (r.recipient,r.lesson_key,b.starts_at)
      r.recipient,r.lesson_key,b.id,b.starts_at,
      case when b.starts_at<=now()+interval '15 minutes' and tg.chat_id is not null and tg.reminders_enabled then 15 else 60 end as lead
    from fb_bookings b
    cross join lateral (values(b.student_id,b.id),(b.tutor_id,coalesce(b.group_id,b.id))) r(recipient,lesson_key)
    left join fb_telegram tg on tg.user_id=r.recipient
    left join fb_delivery_preferences p on p.user_id=r.recipient
    where b.status<>'cancelled' and b.starts_at>now() and b.starts_at<=now()+interval '1 hour'
      and ((tg.chat_id is not null and tg.reminders_enabled) or p.email_enabled)
    order by r.recipient,r.lesson_key,b.starts_at,b.id
  )
  insert into fb_delivery_queue(user_id,event_key,kind,entity_id,reminder_at,expires_at,lead_minutes)
  select recipient,'reminder:'||lesson_key||':'||extract(epoch from u.starts_at)||':'||lead,
    'lesson_soon',id,u.starts_at,
    case when lead=60 and exists(select from fb_telegram where user_id=recipient and chat_id is not null and reminders_enabled)
      then greatest(now(),u.starts_at-interval '15 minutes') else u.starts_at end,lead
  from upcoming u
  where not exists(select from fb_telegram_reminders old where old.user_id=u.recipient and old.lesson_key=u.lesson_key
    and old.starts_at=u.starts_at and old.lead_minutes=u.lead and old.delivered)
  on conflict(user_id,event_key) do update set entity_id=excluded.entity_id
    where fb_delivery_queue.entity_id<>excluded.entity_id and not fb_delivery_queue.done;
$$;

create function public.fb_claim_deliveries(p_telegram boolean,p_email boolean) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare result jsonb;
begin
  with ready as (
    select q.id, a.role, coalesce(pref.locale,'ru') as locale, u.email, tg.chat_id, b.starts_at, coalesce(b.lesson_title,b.subject) as title,
      case when p_telegram and not q.email_only and (case when q.reminder_at is null then tg.notices_enabled else tg.reminders_enabled end) and tg.chat_id is not null then 'telegram'
        when p_email and q.lead_minutes is distinct from 15 and pref.email_enabled and u.email_confirmed_at is not null and nullif(u.email,'') is not null then 'email'
      end as channel
    from fb_delivery_queue q join auth.users u on u.id=q.user_id join fb_accounts a on a.id=q.user_id
    left join fb_telegram tg on tg.user_id=q.user_id
    left join fb_delivery_preferences pref on pref.user_id=q.user_id
    left join fb_bookings b on b.id=q.entity_id and q.user_id in(b.student_id,b.tutor_id)
    where (q.kind not in ('booking_confirmed','booking_moved','move_requested') or b.status<>'cancelled')
      and not q.done and q.available_at<=now() and q.expires_at>now() and q.attempts<10
      and (q.reminder_at is null or (b.status<>'cancelled' and q.reminder_at=b.starts_at))
      and ((p_telegram and not q.email_only and (case when q.reminder_at is null then tg.notices_enabled else tg.reminders_enabled end) and tg.chat_id is not null)
        or (p_email and q.lead_minutes is distinct from 15 and pref.email_enabled and u.email_confirmed_at is not null and nullif(u.email,'') is not null))
    order by q.available_at,q.id limit 12 for update of q skip locked
  ), leased as (
    update fb_delivery_queue q set claim=gen_random_uuid(),available_at=now()+interval '2 minutes',attempts=attempts+1
    from ready r where q.id=r.id
    returning q.id,q.kind,q.entity_id,q.lead_minutes,q.claim,r.channel,r.role,r.locale,r.starts_at,r.title,
      case when r.channel='telegram' then r.chat_id::text else r.email end as destination
  )
  select coalesce(jsonb_agg(to_jsonb(leased) order by id),'[]'::jsonb) into result from leased;
  return result;
end $$;

create function public.fb_finish_delivery(p_id bigint,p_claim uuid,p_result text) returns void
language sql security definer set search_path=public,pg_temp as $$
  update fb_delivery_queue q set done=p_result in ('sent','stop') or
    (p_result='fallback' and not exists(select from fb_delivery_preferences p join auth.users u on u.id=p.user_id
      where p.user_id=q.user_id and p.email_enabled and u.email_confirmed_at is not null and nullif(u.email,'') is not null)),
    last_result=p_result,claim=null,
    email_only=email_only or p_result='fallback',
    available_at=case when p_result='fallback' then now() else now()+least(30,attempts*attempts)*interval '1 minute' end
  where id=p_id and claim=p_claim and p_result in ('sent','stop','fallback','retry');
$$;
create function public.fb_clean_deliveries() returns void language sql security definer set search_path=public,pg_temp as $$
  delete from fb_delivery_queue where expires_at<now()-interval '1 day';
$$;
revoke all on function public.fb_delivery_settings(boolean,boolean,boolean,text,boolean),public.fb_enqueue_delivery(),
  public.fb_prepare_reminders(),public.fb_claim_deliveries(boolean,boolean),
  public.fb_finish_delivery(bigint,uuid,text),public.fb_clean_deliveries() from public,anon,authenticated;
grant execute on function public.fb_delivery_settings(boolean,boolean,boolean,text,boolean) to authenticated;
grant execute on function public.fb_prepare_reminders(),public.fb_claim_deliveries(boolean,boolean),
  public.fb_finish_delivery(bigint,uuid,text),public.fb_clean_deliveries() to service_role;
commit;
