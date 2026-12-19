import { sql } from "./db";

export async function getSetting(key: string, fallback = ""): Promise<string> {
  const rows = await sql<{ value: string }>("select value from site_settings where key = $1", [key]);
  return rows[0]?.value ?? fallback;
}

export async function setSetting(key: string, value: string) {
  await sql(
    `insert into site_settings (key, value) values ($1,$2)
     on conflict (key) do update set value = excluded.value`,
    [key, value],
  );
}

export async function getPublicSettings() {
  const rows = await sql<{ key: string; value: string }>("select key, value from site_settings");
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}
