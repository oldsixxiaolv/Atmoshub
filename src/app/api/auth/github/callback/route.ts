import { NextResponse } from "next/server";
import {
  appUrl,
  callbackUrl,
  consumeOAuthState,
  createSession,
  exchangeGitHub,
  providerReady,
  requestIsSecure,
  sessionCookie,
  upsertOAuthMember,
} from "@/lib/oauth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (!providerReady("github")) {
    return NextResponse.redirect(appUrl(request, "/login?error=github_unconfigured"));
  }
  if (url.searchParams.get("error")) {
    return NextResponse.redirect(appUrl(request, "/login?error=github_denied"));
  }
  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  try {
    if (!code || !(await consumeOAuthState(state, "github"))) {
      return NextResponse.redirect(appUrl(request, "/login?error=state"));
    }
    const profile = await exchangeGitHub(code, callbackUrl(request, "github"));
    const member = await upsertOAuthMember({ provider: "github", ...profile });
    if (!member || member.status === "banned") {
      return NextResponse.redirect(appUrl(request, "/login?error=github_failed"));
    }
    const token = await createSession(member.id);
    const response = NextResponse.redirect(appUrl(request, "/"));
    response.cookies.set(sessionCookie(token, requestIsSecure(request)));
    return response;
  } catch {
    return NextResponse.redirect(appUrl(request, "/login?error=github_failed"));
  }
}
