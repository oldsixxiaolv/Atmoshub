import { NextResponse } from "next/server";
import { callbackUrl, createOAuthState, providerConfig, providerReady } from "@/lib/oauth";

export async function GET(request: Request) {
  if (!providerReady("orcid")) {
    return NextResponse.redirect(new URL("/login?error=orcid_unconfigured", request.url));
  }
  const { clientId } = providerConfig("orcid");
  const state = await createOAuthState("orcid");
  const url = new URL("https://orcid.org/oauth/authorize");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "/authenticate");
  url.searchParams.set("redirect_uri", callbackUrl(request, "orcid"));
  url.searchParams.set("state", state);
  return NextResponse.redirect(url);
}
