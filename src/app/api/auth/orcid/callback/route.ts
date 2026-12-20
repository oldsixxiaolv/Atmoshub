import { NextResponse } from "next/server";
import {
  appUrl,
  callbackUrl,
  consumeOAuthState,
  createSession,
  exchangeOrcid,
  providerReady,
  requestIsSecure,
  sessionCookie,
  upsertOAuthMember,
} from "@/lib/oauth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (!providerReady("orcid")) {
    return NextResponse.redirect(appUrl(request, "/login?error=orcid_unconfigured"));
  }
  if (url.searchParams.get("error")) {
    return NextResponse.redirect(appUrl(request, "/login?error=orcid_denied"));
  }
  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  try {
    if (!code || !(await consumeOAuthState(state, "orcid"))) {
      return NextResponse.redirect(appUrl(request, "/login?error=state"));
    }
    const profile = await exchangeOrcid(code, callbackUrl(request, "orcid"));
    const member = await upsertOAuthMember({ provider: "orcid", ...profile });
    if (!member || member.status === "banned") {
      return NextResponse.redirect(appUrl(request, "/login?error=orcid_failed"));
    }
    const token = await createSession(member.id);
    const response = NextResponse.redirect(appUrl(request, "/"));
    response.cookies.set(sessionCookie(token, requestIsSecure(request)));
    return response;
  } catch {
    return NextResponse.redirect(appUrl(request, "/login?error=orcid_failed"));
  }
}
