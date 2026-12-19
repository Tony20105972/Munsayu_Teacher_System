#!/usr/bin/env node
// pnpm qa:wipe -- --keep <남길 관리자 메일> [--yes] [--keep-branches]
// 점검(QA) 데이터를 지운다: app 스키마의 모든 데이터, 남길 관리자 한 명을 뺀 모든 직원과 로그인 계정, 사진 저장소의 파일.
// 기본은 지우지 않고 개수만 보인다. --yes를 붙여야 지운다. 되돌릴 수 없다 (Free 플랜은 복구할 백업이 없다).
// 남길 관리자는 본사(hq_admin)여야 한다 (지점 없이 남을 수 있는 역할). 메일은 저장소에 적지 않으려고 인자로 받는다.
// .env.qa.local(점검 DB 주소, 서비스 키)을 읽는다. 운영 시작 전 공용 DB 정리용 (docs/reports/phase-5.5.md 7절)
import postgres from "postgres";
import { createClient } from "@supabase/supabase-js";
import { qaEnv } from "./env.mjs";

const args = process.argv.slice(2).filter((a) => a !== "--");
const keepIdx = args.indexOf("--keep");
const keep = keepIdx >= 0 ? String(args[keepIdx + 1] || "").trim().toLowerCase() : "";
const yes = args.includes("--yes");
const keepBranches = args.includes("--keep-branches");
const fail = (m) => {
  console.error(m);
  process.exit(1);
};

if (!/^[^@\s]+@[^@\s]+$/.test(keep)) fail("남길 관리자 메일이 필요합니다: pnpm qa:wipe -- --keep <메일>");
for (const [k, v] of Object.entries({
  QA_DATABASE_URL: qaEnv.databaseUrl,
  QA_SUPABASE_URL: qaEnv.supabaseUrl,
  QA_SUPABASE_SERVICE_ROLE_KEY: qaEnv.serviceRoleKey,
  QA_PROJECT_REF: qaEnv.projectRef,
}))
  if (!v) fail(`.env.qa.local에 ${k}가 없습니다`);
if (!qaEnv.databaseUrl.includes(qaEnv.projectRef) || !qaEnv.supabaseUrl.includes(qaEnv.projectRef))
  fail("DB 주소와 Supabase 주소가 QA_PROJECT_REF와 맞지 않습니다. 다른 프로젝트를 지우지 않도록 멈춥니다");

const bucket = process.env.QA_MEDIA_BUCKET || "cosmo-media-private";
const sql = postgres(qaEnv.databaseUrl, { prepare: false, max: 1 });
const supa = createClient(qaEnv.supabaseUrl, qaEnv.serviceRoleKey, { auth: { persistSession: false } });

async function authUsers() {
  const all = [];
  for (let page = 1; ; page++) {
    const { data, error } = await supa.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`로그인 계정 목록을 못 읽음: ${error.message}`);
    all.push(...data.users);
    if (data.users.length < 1000) return all;
  }
}

async function storagePaths(prefix = "") {
  const out = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supa.storage.from(bucket).list(prefix, { limit: 1000, offset });
    if (error) throw new Error(`저장소 목록을 못 읽음: ${error.message}`);
    for (const e of data) {
      const p = prefix ? `${prefix}/${e.name}` : e.name;
      if (e.id === null) out.push(...(await storagePaths(p)));
      else out.push(p);
    }
    if (data.length < 1000) return out;
  }
}

async function snapshot(tables) {
  const counts = {};
  for (const t of tables) counts[t] = (await sql.unsafe(`select count(*)::int as n from app."${t}"`))[0].n;
  return counts;
}

try {
  const [admin] = await sql`select id, role from app.staff where lower(email) = ${keep}`;
  if (!admin) fail("남길 관리자가 app.staff에 없습니다. 메일을 확인하세요");
  if (admin.role !== "hq_admin") fail(`남길 관리자의 역할이 ${admin.role}입니다. 본사(hq_admin)만 지점 없이 남을 수 있습니다`);

  const tables = (
    await sql`select table_name from information_schema.tables
              where table_schema = 'app' and table_type = 'BASE TABLE' order by table_name`
  ).map((r) => r.table_name);
  const wiped = tables.filter((t) => t !== "staff" && t !== "branches");
  const before = await snapshot(tables);
  const branchNames = (await sql`select name from app.branches order by name`).map((r) => r.name);
  const users = await authUsers();
  const usersToDelete = users.filter((u) => (u.email || "").toLowerCase() !== keep);
  const files = await storagePaths();

  console.log("지울 것 (지금 개수):");
  for (const t of wiped) if (before[t]) console.log(`  app.${t}: ${before[t]}행`);
  console.log(`  app.staff: ${before.staff - 1}명 (남김: 관리자 1명)`);
  console.log(keepBranches ? `  app.branches: 남김 (${before.branches}개)` : `  app.branches: ${before.branches}개 (${branchNames.join(", ") || "없음"})`);
  console.log(`  로그인 계정: ${usersToDelete.length}개 (남김: ${users.length - usersToDelete.length}개)`);
  console.log(`  사진 저장소(${bucket}): 파일 ${files.length}개`);

  if (!yes) {
    console.log("\n아직 지우지 않았습니다. 위 목록이 맞으면 --yes를 붙여 다시 실행합니다.");
    process.exit(0);
  }

  await sql.begin(async (tx) => {
    if (wiped.length) await tx.unsafe(`truncate table ${wiped.map((t) => `app."${t}"`).join(", ")}`);
    await tx`update app.staff set branch_id = null where id = ${admin.id}`;
    await tx`delete from app.staff where id <> ${admin.id}`;
    if (!keepBranches) await tx`delete from app.branches`;
  });
  for (const u of usersToDelete) {
    const { error } = await supa.auth.admin.deleteUser(u.id);
    if (error) console.error(`로그인 계정 하나를 못 지움 (${error.message}). 다시 실행하면 이어서 지웁니다`);
  }
  for (let i = 0; i < files.length; i += 100) {
    const { error } = await supa.storage.from(bucket).remove(files.slice(i, i + 100));
    if (error) console.error(`사진 파일 일부를 못 지움 (${error.message}). 다시 실행하면 이어서 지웁니다`);
  }

  const after = await snapshot(tables);
  const left = Object.entries(after).filter(([t, n]) => n && !(t === "staff" && n === 1) && !(keepBranches && t === "branches"));
  const usersLeft = (await authUsers()).length;
  const filesLeft = (await storagePaths()).length;
  console.log(`\n지운 뒤: 남은 행 ${left.length ? left.map(([t, n]) => `app.${t} ${n}`).join(", ") : "관리자 1명뿐"}, 로그인 계정 ${usersLeft}개, 사진 파일 ${filesLeft}개`);
} finally {
  await sql.end({ timeout: 2 });
}
