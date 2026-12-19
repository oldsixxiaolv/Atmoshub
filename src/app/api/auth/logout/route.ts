import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, deleteSession } from "@/lib/oauth";

export async function POST(request: Request) {
  const jar = await cookies();
  await deleteSession(jar.get(SESSION_COOKIE)?.value);
  const response = NextResponse.redirect(new URL("/", request.url));
  response.cookies.set({ name: SESSION_COOKIE, value: "", path: "/", maxAge: 0 });
  return response;
}
