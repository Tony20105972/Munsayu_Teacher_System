// pnpm admin:create -- --email <이메일> --name <이름> — 첫 본사 계정을 만드는 유일한 방법 (화면 없음)
import { config } from "dotenv";

config({ path: ".env.local" });

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { createAdminIfMissing } from "../src/server/auth/create-admin";

function parseArgs() {
  const args = process.argv.slice(2);
  const get = (flag: string) => {
    const i = args.indexOf(flag);
    return i >= 0 ? args[i + 1] : undefined;
  };
  return { email: get("--email"), name: get("--name") };
}

async function main() {
  const { email, name } = parseArgs();
  if (!email || !name) {
    console.error(
      "사용법: pnpm admin:create -- --email <이메일> --name <이름>",
    );
    process.exitCode = 1;
    return;
  }

  const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
  const db = drizzle(sql);

  try {
    const { created } = await createAdminIfMissing({ db }, email, name);
    console.log(
      created
        ? `본사 계정을 만들었습니다: ${email.toLowerCase()}`
        : `이미 있는 계정입니다: ${email.toLowerCase()}`,
    );
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
