import { NextResponse } from "next/server";
import { appUrl, callbackUrl, createOAuthState, providerConfig, providerReady } from "@/lib/oauth";

export async function GET(request: Request) {
  if (!providerReady("github")) {
    return NextResponse.redirect(appUrl(request, "/login?error=github_unconfigured"));
  }
  try {
    const { clientId } = providerConfig("github");
    const state = await createOAuthState("github");
    const url = new URL("https://github.com/login/oauth/authorize");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("redirect_uri", callbackUrl(request, "github"));
    url.searchParams.set("scope", "read:user user:email");
    url.searchParams.set("state", state);
    return NextResponse.redirect(url);
  } catch {
    return NextResponse.redirect(appUrl(request, "/login?error=github_failed"));
  }
}
