"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getViewer, isStaff } from "@/lib/auth";
import {
  acceptSolution,
  createReply,
  createReport,
  createTopic,
  toggleLike,
} from "@/lib/forum";
import { sql } from "@/lib/db";
import { setSetting } from "@/lib/settings";
import { ALLOWED_MIME, MAX_ATTACHMENT_BYTES, MAX_ATTACHMENTS_PER_POST } from "@/lib/constants";

async function requireMember() {
  const viewer = await getViewer();
  if (!viewer.member) throw new Error("请先通过站点登录后再操作。");
  return viewer.member;
}

function isRedirect(error: unknown) {
  return Boolean(error && typeof error === "object" && "digest" in error && String((error as { digest?: string }).digest).startsWith("NEXT_REDIRECT"));
}

function fail(path: string, error: unknown): never {
  if (isRedirect(error)) throw error;
  const message = error instanceof Error ? error.message : "操作失败，请稍后再试。";
  redirect(`${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(message)}`);
}

export async function createTopicAction(formData: FormData) {
  try {
    const member = await requireMember();
    const tags = formData.getAll("tags").map(String);
    const result = await createTopic(member, {
      boardSlug: String(formData.get("board") ?? ""),
      title: String(formData.get("title") ?? ""),
      body: String(formData.get("body") ?? ""),
      tags,
    });
    const files = formData.getAll("files").filter((item): item is File => item instanceof File && item.size > 0);
    if (files.length > MAX_ATTACHMENTS_PER_POST) throw new Error("每个帖子最多 5 个附件。");
    const first = await sql<{ id: number }>("select id from posts where topic_id = $1 and is_first = true", [result.topicId]);
    for (const file of files) {
      await saveAttachment(member.id, first[0]?.id ?? null, file);
    }
    revalidatePath("/");
    redirect(result.pending ? `/t/${result.topicId}?pending=1` : `/t/${result.topicId}`);
  } catch (error) {
    fail("/new", error);
  }
}

export async function replyAction(formData: FormData) {
  const topicId = Number(formData.get("topicId"));
  try {
    const member = await requireMember();
    const result = await createReply(member, topicId, String(formData.get("body") ?? ""));
    const files = formData.getAll("files").filter((item): item is File => item instanceof File && item.size > 0);
    if (files.length > MAX_ATTACHMENTS_PER_POST) throw new Error("每个帖子最多 5 个附件。");
    for (const file of files) {
      await saveAttachment(member.id, result.postId, file);
    }
    revalidatePath(`/t/${topicId}`);
    redirect(`/t/${topicId}${result.pending ? "?pending=1" : ""}`);
  } catch (error) {
    fail(`/t/${topicId}`, error);
  }
}

export async function likeAction(formData: FormData) {
  const member = await requireMember();
  const postId = Number(formData.get("postId"));
  const topicId = Number(formData.get("topicId"));
  await toggleLike(member, postId);
  revalidatePath(`/t/${topicId}`);
}

export async function acceptAction(formData: FormData) {
  const member = await requireMember();
  const topicId = Number(formData.get("topicId"));
  const postId = Number(formData.get("postId"));
  await acceptSolution(member, topicId, postId);
  revalidatePath(`/t/${topicId}`);
}

export async function reportAction(formData: FormData) {
  const member = await requireMember();
  const topicId = Number(formData.get("topicId"));
  await createReport(member, Number(formData.get("postId")), String(formData.get("reason") ?? ""));
  revalidatePath(`/t/${topicId}`);
}

export async function updateProfileAction(formData: FormData) {
  const member = await requireMember();
  const bio = String(formData.get("bio") ?? "").slice(0, 200);
  const display = String(formData.get("display_name") ?? "").trim().slice(0, 32) || member.display_name;
  await sql("update members set bio = $1, display_name = $2 where id = $3", [bio, display, member.id]);
  revalidatePath(`/u/${member.username}`);
  redirect(`/u/${member.username}`);
}

export async function adminSettingAction(formData: FormData) {
  const member = await requireMember();
  if (!isStaff(member)) throw new Error("没有管理权限。");
  await setSetting("invite_required", formData.get("invite_required") === "on" ? "true" : "false");
  await setSetting("first_post_review", formData.get("first_post_review") === "on" ? "true" : "false");
  await sql("insert into mod_log (actor_id, action, target, detail) values ($1,'settings','site',$2)", [
    member.id,
    "更新邀请码与首帖审核开关",
  ]);
  revalidatePath("/admin");
}

export async function adminHidePostAction(formData: FormData) {
  const member = await requireMember();
  if (!isStaff(member)) throw new Error("没有管理权限。");
  const postId = Number(formData.get("postId"));
  await sql("update posts set hidden = true where id = $1", [postId]);
  await sql("update reports set status = 'handled', handled_by = $1, handled_at = now(), result = 'hidden' where post_id = $2", [
    member.id,
    postId,
  ]);
  await sql("insert into mod_log (actor_id, action, target, detail) values ($1,'hide','post',$2)", [member.id, String(postId)]);
  revalidatePath("/admin");
}

export async function adminMemberStatusAction(formData: FormData) {
  const member = await requireMember();
  if (!isStaff(member)) throw new Error("没有管理权限。");
  const targetId = Number(formData.get("memberId"));
  const status = String(formData.get("status") ?? "active");
  await sql("update members set status = $1 where id = $2", [status, targetId]);
  await sql("insert into mod_log (actor_id, action, target, detail) values ($1,'status','member',$2)", [
    member.id,
    `${targetId}:${status}`,
  ]);
  revalidatePath("/admin");
}

export async function markReadAction() {
  const member = await requireMember();
  await sql("update notifications set read = true where member_id = $1", [member.id]);
  revalidatePath("/notifications");
}

async function saveAttachment(uploaderId: number, postId: number | null, file: File) {
  if (file.size > MAX_ATTACHMENT_BYTES) throw new Error("单个附件不能超过 10 MB。");
  const ext = `.${file.name.split(".").pop()?.toLowerCase() ?? ""}`;
  const allowed = Object.entries(ALLOWED_MIME).some(([mime, exts]) => (file.type === mime || file.type === "") && exts.includes(ext));
  if (!allowed) throw new Error("不支持的附件类型。可上传图片、日志、代码、zip 或 pdf。");
  if ([".exe", ".bat", ".sh", ".msi"].includes(ext)) throw new Error("不允许上传可执行程序。");
  const buffer = Buffer.from(await file.arrayBuffer());
  await sql(
    "insert into attachments (post_id, uploader_id, filename, mime, size_bytes, content_base64) values ($1,$2,$3,$4,$5,$6)",
    [postId, uploaderId, file.name.slice(0, 120), file.type || "application/octet-stream", file.size, buffer.toString("base64")],
  );
}
