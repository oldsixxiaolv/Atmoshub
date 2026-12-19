import { headers } from "next/headers";
import { getIdentity, type Identity } from "../../cursor/identity";
import { sql } from "./db";
import { readSessionMember } from "./oauth";

export type Member = {
  id: number;
  identity_sub: string | null;
  username: string;
  display_name: string;
  email: string | null;
  bio: string;
  role: string;
  trust_level: number;
  status: string;
  silenced_until: string | null;
  created_at: string;
  last_seen_at: string;
  last_post_at: string | null;
  topics_entered: number;
  posts_read: number;
  read_seconds: number;
};

export type Viewer = {
  identity: Identity | null;
  member: Member | null;
  simulated: boolean;
};

export async function getViewer(): Promise<Viewer> {
  const sessionMember = await readSessionMember();
  if (sessionMember) {
    await sql("update members set last_seen_at = now() where id = $1", [sessionMember.id]);
    return { identity: null, member: sessionMember, simulated: false };
  }
  const identity = await getIdentity(await headers());
  return {
    identity: identity.verified ? identity : null,
    member: null,
    simulated: identity.verified ? identity.simulated : false,
  };
}

export function isStaff(member: Member | null): boolean {
  return Boolean(member && (member.role === "admin" || member.role === "moderator") && member.status === "active");
}

export function canPost(member: Member | null): boolean {
  if (!member) return false;
  if (member.status === "banned") return false;
  if (member.status === "silenced") {
    if (!member.silenced_until) return false;
    return new Date(member.silenced_until).getTime() < Date.now();
  }
  return member.status === "active";
}
