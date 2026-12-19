import { NextResponse } from "next/server";
import {
  callbackUrl,
  consumeOAuthState,
  createSession,
  exchangeGitHub,
  providerReady,
  sessionCookie,
  upsertOAuthMember,
} from "@/lib/oauth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (!providerReady("github")) {
    return NextResponse.redirect(new URL("/login?error=github_unconfigured", request.url));
  }
  if (url.searchParams.get("error")) {
    return NextResponse.redirect(new URL("/login?error=github_denied", request.url));
  }
  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  if (!code || !(await consumeOAuthState(state, "github"))) {
    return NextResponse.redirect(new URL("/login?error=state", request.url));
  }
  try {
    const profile = await exchangeGitHub(code, callbackUrl(request, "github"));
    const member = await upsertOAuthMember({ provider: "github", ...profile });
    const token = await createSession(member.id);
    const response = NextResponse.redirect(new URL("/", request.url));
    response.cookies.set(sessionCookie(token, url.protocol === "https:"));
    return response;
  } catch {
    return NextResponse.redirect(new URL("/login?error=github_failed", request.url));
  }
}
