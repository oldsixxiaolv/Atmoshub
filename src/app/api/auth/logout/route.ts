import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, appUrl, deleteSession } from "@/lib/oauth";

export async function POST(request: Request) {
  try {
    const jar = await cookies();
    await deleteSession(jar.get(SESSION_COOKIE)?.value);
  } catch {
    // Logout still clears the cookie if the session store is unavailable.
  }
  const response = NextResponse.redirect(appUrl(request, "/"));
  response.cookies.set({ name: SESSION_COOKIE, value: "", path: "/", maxAge: 0 });
  return response;
}
