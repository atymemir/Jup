import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import {
  telegramAppLink,
  miniAppDestination,
} from "../app/lib/telegramMiniApp.mjs";

test("notification links open the correct Mini App screen or retain the original web destination", () => {
  const base = "https://example.test/findbuddy";
  const id = "11111111-1111-4111-8111-111111111111";
  assert.equal(
    telegramAppLink(base, base + "/teacher#account/lesson/" + id),
    base + "/telegram?screen=lesson_" + id,
  );
  assert.equal(
    telegramAppLink(base, base + "#notifications"),
    base + "/telegram?screen=notifications",
  );
  assert.equal(
    miniAppDestination("business", "notifications"),
    "/business#notifications",
  );
  assert.equal(telegramAppLink(base, base + "/admin#reports"), null);
});

test("delivery preferences, queue leases, fallback and reminders use the committed event and the recipient's current settings", async () => {
  const db = new PGlite();
  const student = "11111111-1111-4111-8111-111111111111";
  const teacher = "22222222-2222-4222-8222-222222222222";
  const sql = (statement, args = []) => db.query(statement, args);
  const value = async (statement, args = []) =>
    (await sql(statement, args)).rows[0].v;
  const claim = () => value("select fb_claim_deliveries(true,true) v");
  const finish = (job, result) =>
    sql("select fb_finish_delivery($1,$2,$3)", [job.id, job.claim, result]);
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
      create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}',email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth,public to anon,authenticated,service_role;`);
    const dir = new URL("../supabase/sql/", import.meta.url);
    for (const file of (await readdir(dir))
      .filter((f) => f.endsWith(".sql"))
      .sort())
      await db.exec(await readFile(new URL(file, dir), "utf8"));
    await sql(
      "insert into auth.users(id,email) values($1,'student@example.test')",
      [student],
    );
    await sql(
      "insert into auth.users(id,email,raw_user_meta_data) values($1,'teacher@example.test','{\"account_type\":\"teacher\"}')",
      [teacher],
    );
    await sql("select set_config('request.jwt.claim.sub',$1,false)", [student]);
    await db.exec("set role authenticated");
    await assert.rejects(
      () => sql("select fb_claim_deliveries(true,true)"),
      /permission denied/,
    );
    await assert.rejects(
      () => sql("select * from fb_delivery_queue"),
      /permission denied/,
    );
    await assert.rejects(
      () => sql("select fb_delivery_settings(true)"),
      /Подтвердите/,
    );
    await db.exec("reset role");
    await sql("update auth.users set email_confirmed_at=now() where id=$1", [
      student,
    ]);
    assert.equal(
      (await value("select fb_delivery_settings(true) v")).email,
      true,
    );
    await sql("insert into fb_telegram(user_id,chat_id) values($1,888888)", [
      student,
    ]);
    await sql(
      "insert into fb_tutors(id,display_name,headline,bio,subject,exam,language,city,price,experience,verification) values($1,'Test Tutor','Test mentor','Long enough teacher biography here.','Математика','SAT','Русский','Онлайн',3000,3,'verified')",
      [teacher],
    );
    const slot = await value(
      "insert into fb_groups(tutor_id,title,description,price,capacity,starts_at,subject,exam,language,city) values($1,'Test lesson','Test lesson description',3000,2,now()+interval '40 minutes','Математика','SAT','Русский','Онлайн') returning id v",
      [teacher],
    );
    const booking = await value(
      "insert into fb_bookings(student_id,tutor_id,group_id,subject,price,starts_at) values($1,$2,$3,'Математика',3000,now()+interval '40 minutes') returning id v",
      [student, teacher, slot],
    );
    await value("select fb_delivery_settings(null,null,null,'en') v");
    const [first] = await claim();
    assert.equal(first.locale, "en");
    assert.equal(first.kind, "booking_confirmed");
    assert.equal(first.destination, "888888");
    assert.equal(first.channel, "telegram");
    assert.deepEqual(await claim(), []);
    await finish({ ...first, claim: student }, "sent");
    await finish(first, "fallback");
    const [fallback] = await claim();
    assert.equal(fallback.id, first.id);
    assert.equal(fallback.channel, "email");
    assert.equal(fallback.destination, "student@example.test");
    await finish(fallback, "sent");
    const testSettings = () =>
      value("select fb_delivery_settings(null,null,null,'en',true) v");
    assert.equal((await testSettings()).testState, "queued");
    await testSettings();
    const testJobs = await claim();
    assert.equal(testJobs.length, 1);
    assert.equal(testJobs[0].kind, "channel_test");
    await finish(testJobs[0], "sent");
    assert.equal(
      (await value("select fb_delivery_settings() v")).testState,
      "sent",
    );
    await sql("select fb_prepare_reminders()");
    await sql("select fb_prepare_reminders()");
    const [reminder] = await claim();
    assert.equal(reminder.lead_minutes, 60);
    assert.equal(reminder.channel, "telegram");
    await finish(reminder, "sent");
    await sql(
      "update fb_bookings set starts_at=now()+interval '10 minutes' where id=$1",
      [booking],
    );
    await sql("select fb_prepare_reminders()");
    const moved = await claim();
    assert.ok(moved.some((job) => job.lead_minutes === 15));
    for (const job of moved) await finish(job, "sent");
    await sql("select fb_delivery_settings(null,false,false)");
    await sql(
      "update fb_bookings set starts_at=now()+interval '30 minutes' where id=$1",
      [booking],
    );
    await sql("select fb_prepare_reminders()");
    const byMail = await claim();
    assert.ok(
      byMail.some((job) => job.lead_minutes === 60 && job.channel === "email"),
    );
    for (const job of byMail) await finish(job, "sent");
    await sql(
      "update fb_bookings set starts_at=now()+interval '35 minutes' where id=$1",
      [booking],
    );
    await sql("select fb_prepare_reminders()");
    await sql("update fb_bookings set status='cancelled' where id=$1", [
      booking,
    ]);
    assert.ok(!(await claim()).some((job) => job.kind === "lesson_soon"));
    await sql("select fb_delivery_settings(false)");
    await sql(
      "select fb_record_notification($1,'direct_message',$2,'after-opt-out')",
      [student, booking],
    );
    assert.deepEqual(await claim(), []);
  } finally {
    await db.close();
  }
});
