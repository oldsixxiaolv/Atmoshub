import { NextResponse } from "next/server";
import {
  callbackUrl,
  consumeOAuthState,
  createSession,
  exchangeOrcid,
  providerReady,
  sessionCookie,
  upsertOAuthMember,
} from "@/lib/oauth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (!providerReady("orcid")) {
    return NextResponse.redirect(new URL("/login?error=orcid_unconfigured", request.url));
  }
  if (url.searchParams.get("error")) {
    return NextResponse.redirect(new URL("/login?error=orcid_denied", request.url));
  }
  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  if (!code || !(await consumeOAuthState(state, "orcid"))) {
    return NextResponse.redirect(new URL("/login?error=state", request.url));
  }
  try {
    const profile = await exchangeOrcid(code, callbackUrl(request, "orcid"));
    const member = await upsertOAuthMember({ provider: "orcid", ...profile });
    const token = await createSession(member.id);
    const response = NextResponse.redirect(new URL("/", request.url));
    response.cookies.set(sessionCookie(token, url.protocol === "https:"));
    return response;
  } catch {
    return NextResponse.redirect(new URL("/login?error=orcid_failed", request.url));
  }
}
