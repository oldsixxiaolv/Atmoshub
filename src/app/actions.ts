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
import { parsePositiveInt } from "@/lib/ids";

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

function collectFiles(formData: FormData) {
  return formData.getAll("files").filter((item): item is File => item instanceof File && item.size > 0);
}

function assertFiles(files: File[]) {
  if (files.length > MAX_ATTACHMENTS_PER_POST) throw new Error("每个帖子最多 5 个附件。");
  for (const file of files) validateAttachment(file);
}

export async function createTopicAction(formData: FormData) {
  try {
    const member = await requireMember();
    const files = collectFiles(formData);
    assertFiles(files);
    const tags = formData.getAll("tags").map(String);
    const result = await createTopic(member, {
      boardSlug: String(formData.get("board") ?? ""),
      title: String(formData.get("title") ?? ""),
      body: String(formData.get("body") ?? ""),
      tags,
    });
    for (const file of files) {
      await saveAttachment(member.id, result.postId, file);
    }
    revalidatePath("/");
    redirect(result.pending ? `/t/${result.topicId}?pending=1` : `/t/${result.topicId}`);
  } catch (error) {
    fail("/new", error);
  }
}

export async function replyAction(formData: FormData) {
  const topicId = parsePositiveInt(String(formData.get("topicId") ?? ""));
  if (!topicId) redirect("/");
  try {
    const member = await requireMember();
    const files = collectFiles(formData);
    assertFiles(files);
    const result = await createReply(member, topicId, String(formData.get("body") ?? ""));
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
  const topicId = parsePositiveInt(String(formData.get("topicId") ?? ""));
  const postId = parsePositiveInt(String(formData.get("postId") ?? ""));
  if (!topicId) redirect("/");
  try {
    const member = await requireMember();
    if (!postId) throw new Error("帖子不存在。");
    await toggleLike(member, postId);
    revalidatePath(`/t/${topicId}`);
  } catch (error) {
    fail(`/t/${topicId}`, error);
  }
}

export async function acceptAction(formData: FormData) {
  const topicId = parsePositiveInt(String(formData.get("topicId") ?? ""));
  const postId = parsePositiveInt(String(formData.get("postId") ?? ""));
  if (!topicId) redirect("/");
  try {
    const member = await requireMember();
    if (!postId) throw new Error("只能采纳一条回复。");
    await acceptSolution(member, topicId, postId);
    revalidatePath(`/t/${topicId}`);
  } catch (error) {
    fail(`/t/${topicId}`, error);
  }
}

export async function reportAction(formData: FormData) {
  const topicId = parsePositiveInt(String(formData.get("topicId") ?? ""));
  const postId = parsePositiveInt(String(formData.get("postId") ?? ""));
  if (!topicId) redirect("/");
  try {
    const member = await requireMember();
    if (!postId) throw new Error("帖子不存在。");
    await createReport(member, postId, String(formData.get("reason") ?? ""));
    revalidatePath(`/t/${topicId}`);
    redirect(`/t/${topicId}?reported=1`);
  } catch (error) {
    fail(`/t/${topicId}`, error);
  }
}

export async function updateProfileAction(formData: FormData) {
  try {
    const member = await requireMember();
    const bio = String(formData.get("bio") ?? "").slice(0, 200);
    const display = String(formData.get("display_name") ?? "").trim().slice(0, 32) || member.display_name;
    await sql("update members set bio = $1, display_name = $2 where id = $3", [bio, display, member.id]);
    revalidatePath(`/u/${member.username}`);
    redirect(`/u/${member.username}`);
  } catch (error) {
    const viewer = await getViewer();
    fail(viewer.member ? `/u/${viewer.member.username}` : "/login", error);
  }
}

export async function adminSettingAction(formData: FormData) {
  try {
    const member = await requireMember();
    if (!isStaff(member)) throw new Error("没有管理权限。");
    await setSetting("invite_required", formData.get("invite_required") === "on" ? "true" : "false");
    await setSetting("first_post_review", formData.get("first_post_review") === "on" ? "true" : "false");
    await sql("insert into mod_log (actor_id, action, target, detail) values ($1,'settings','site',$2)", [
      member.id,
      "更新邀请码与首帖审核开关",
    ]);
    revalidatePath("/admin");
  } catch (error) {
    fail("/admin", error);
  }
}

export async function adminHidePostAction(formData: FormData) {
  try {
    const member = await requireMember();
    if (!isStaff(member)) throw new Error("没有管理权限。");
    const postId = parsePositiveInt(String(formData.get("postId") ?? ""));
    if (!postId) throw new Error("帖子不存在。");
    await sql("update posts set hidden = true where id = $1", [postId]);
    await sql("update reports set status = 'handled', handled_by = $1, handled_at = now(), result = 'hidden' where post_id = $2", [
      member.id,
      postId,
    ]);
    await sql("insert into mod_log (actor_id, action, target, detail) values ($1,'hide','post',$2)", [member.id, String(postId)]);
    revalidatePath("/admin");
  } catch (error) {
    fail("/admin", error);
  }
}

export async function adminMemberStatusAction(formData: FormData) {
  try {
    const member = await requireMember();
    if (!isStaff(member)) throw new Error("没有管理权限。");
    const targetId = parsePositiveInt(String(formData.get("memberId") ?? ""));
    const status = String(formData.get("status") ?? "active");
    if (!targetId) throw new Error("成员不存在。");
    if (!["active", "silenced", "banned"].includes(status)) throw new Error("无效的成员状态。");
    if (targetId === member.id && status !== "active") throw new Error("不能禁言或封禁自己。");
    await sql("update members set status = $1, silenced_until = case when $1 = 'silenced' then now() + interval '7 days' else null end where id = $2", [
      status,
      targetId,
    ]);
    await sql("insert into mod_log (actor_id, action, target, detail) values ($1,'status','member',$2)", [
      member.id,
      `${targetId}:${status}`,
    ]);
    revalidatePath("/admin");
  } catch (error) {
    fail("/admin", error);
  }
}

export async function markReadAction() {
  try {
    const member = await requireMember();
    await sql("update notifications set read = true where member_id = $1", [member.id]);
    revalidatePath("/notifications");
  } catch (error) {
    fail("/notifications", error);
  }
}

function validateAttachment(file: File) {
  if (file.size > MAX_ATTACHMENT_BYTES) throw new Error("单个附件不能超过 10 MB。");
  const ext = `.${file.name.split(".").pop()?.toLowerCase() ?? ""}`;
  const allowed = Object.entries(ALLOWED_MIME).some(([mime, exts]) => (file.type === mime || file.type === "") && exts.includes(ext));
  if (!allowed) throw new Error("不支持的附件类型。可上传图片、日志、代码、zip 或 pdf。");
  if ([".exe", ".bat", ".sh", ".msi"].includes(ext)) throw new Error("不允许上传可执行程序。");
}

async function saveAttachment(uploaderId: number, postId: number | null, file: File) {
  validateAttachment(file);
  const buffer = Buffer.from(await file.arrayBuffer());
  await sql(
    "insert into attachments (post_id, uploader_id, filename, mime, size_bytes, content_base64) values ($1,$2,$3,$4,$5,$6)",
    [postId, uploaderId, file.name.slice(0, 120), file.type || "application/octet-stream", file.size, buffer.toString("base64")],
  );
}
