import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { sql } from "./db";
import { slugUsername } from "./format";
import type { Member } from "./auth";

export const SESSION_COOKIE = "atmos_session";
const SESSION_DAYS = 30;

export type OAuthProvider = "github" | "orcid";

export function providerConfig(provider: OAuthProvider) {
  if (provider === "github") {
    return {
      clientId: process.env.GITHUB_CLIENT_ID?.trim() ?? "",
      clientSecret: process.env.GITHUB_CLIENT_SECRET?.trim() ?? "",
    };
  }
  return {
    clientId: process.env.ORCID_CLIENT_ID?.trim() ?? "",
    clientSecret: process.env.ORCID_CLIENT_SECRET?.trim() ?? "",
  };
}

export function providerReady(provider: OAuthProvider) {
  const config = providerConfig(provider);
  return Boolean(config.clientId && config.clientSecret);
}

export function publicOrigin(request: Request) {
  const configured = process.env.AUTH_BASE_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  return new URL(request.url).origin;
}

export function callbackUrl(request: Request, provider: OAuthProvider) {
  return `${publicOrigin(request)}/api/auth/${provider}/callback`;
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createOAuthState(provider: OAuthProvider) {
  const state = randomBytes(24).toString("hex");
  await sql("insert into oauth_states (state, provider) values ($1, $2)", [state, provider]);
  return state;
}

export async function consumeOAuthState(state: string, provider: OAuthProvider) {
  const rows = await sql<{ state: string }>(
    "delete from oauth_states where state = $1 and provider = $2 and created_at > now() - interval '15 minutes' returning state",
    [state, provider],
  );
  return rows.length > 0;
}

export async function createSession(memberId: number) {
  const token = randomBytes(32).toString("hex");
  await sql(
    "insert into sessions (token_hash, member_id, expires_at) values ($1, $2, now() + ($3::int * interval '1 day'))",
    [hashToken(token), memberId, SESSION_DAYS],
  );
  return token;
}

export async function memberFromSessionToken(token: string | undefined) {
  if (!token) return null;
  const rows = await sql<Member>(
    `select m.* from sessions s
     join members m on m.id = s.member_id
     where s.token_hash = $1 and s.expires_at > now()`,
    [hashToken(token)],
  );
  return rows[0] ?? null;
}

export async function deleteSession(token: string | undefined) {
  if (!token) return;
  await sql("delete from sessions where token_hash = $1", [hashToken(token)]);
}

export async function readSessionMember() {
  const jar = await cookies();
  return memberFromSessionToken(jar.get(SESSION_COOKIE)?.value);
}

export function sessionCookie(token: string, secure: boolean) {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  };
}

export async function upsertOAuthMember(input: {
  provider: OAuthProvider;
  providerUserId: string;
  displayName: string;
  email?: string | null;
}) {
  const identitySub = `${input.provider}:${input.providerUserId}`;
  const existing = await sql<Member>("select * from members where identity_sub = $1", [identitySub]);
  if (existing[0]) {
    await sql("update members set last_seen_at = now(), display_name = $2, email = coalesce($3, email) where id = $1", [
      existing[0].id,
      input.displayName || existing[0].display_name,
      input.email || null,
    ]);
    return existing[0];
  }
  const base = slugUsername(input.displayName || input.providerUserId);
  let username = base;
  for (let i = 0; i < 20; i += 1) {
    const clash = await sql("select id from members where username = $1", [username]);
    if (clash.length === 0) break;
    username = `${base}${i + 2}`;
  }
  const inserted = await sql<Member>(
    `insert into members (identity_sub, username, display_name, email, role, trust_level)
     values ($1,$2,$3,$4,'member',0) returning *`,
    [identitySub, username, input.displayName || username, input.email || null],
  );
  return inserted[0];
}

export async function exchangeGitHub(code: string, redirectUri: string) {
  const { clientId, clientSecret } = providerConfig("github");
  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
    }),
  });
  const tokenJson = (await tokenRes.json()) as { access_token?: string; error?: string };
  if (!tokenJson.access_token) throw new Error("GitHub 未能返回访问令牌。");
  const userRes = await fetch("https://api.github.com/user", {
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${tokenJson.access_token}`,
      "user-agent": "Atmos",
    },
  });
  const user = (await userRes.json()) as { id?: number; login?: string; name?: string | null; email?: string | null };
  if (!user.id) throw new Error("GitHub 未能返回用户资料。");
  let email = user.email ?? null;
  if (!email) {
    const emailRes = await fetch("https://api.github.com/user/emails", {
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${tokenJson.access_token}`,
        "user-agent": "Atmos",
      },
    });
    const emails = (await emailRes.json()) as { email: string; primary: boolean; verified: boolean }[];
    email = emails.find((item) => item.primary && item.verified)?.email ?? emails.find((item) => item.verified)?.email ?? null;
  }
  return {
    providerUserId: String(user.id),
    displayName: user.name?.trim() || user.login || `github-${user.id}`,
    email,
  };
}

export async function exchangeOrcid(code: string, redirectUri: string) {
  const { clientId, clientSecret } = providerConfig("orcid");
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
  });
  const tokenRes = await fetch("https://orcid.org/oauth/token", {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  const tokenJson = (await tokenRes.json()) as { orcid?: string; name?: string; error?: string };
  if (!tokenJson.orcid) throw new Error("ORCID 未能返回用户标识。");
  return {
    providerUserId: tokenJson.orcid,
    displayName: tokenJson.name?.trim() || tokenJson.orcid,
    email: null,
  };
}
