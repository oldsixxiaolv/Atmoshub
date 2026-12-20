import { getViewer, isStaff } from "@/lib/auth";
import { getAttachmentForDownload } from "@/lib/forum";
import { parsePositiveInt } from "@/lib/ids";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const attachmentId = parsePositiveInt(id);
  if (!attachmentId) return new Response("Not found", { status: 404 });
  const file = await getAttachmentForDownload(attachmentId);
  if (!file) return new Response("Not found", { status: 404 });
  const viewer = await getViewer();
  const hidden = Boolean(file.post_hidden || file.topic_hidden);
  if (hidden && !isStaff(viewer.member) && viewer.member?.id !== file.author_id) {
    return new Response("Not found", { status: 404 });
  }
  const bytes = Buffer.from(file.content_base64, "base64");
  return new Response(bytes, {
    headers: {
      "content-type": file.mime || "application/octet-stream",
      "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
      "cache-control": "private, max-age=60",
      "x-content-type-options": "nosniff",
    },
  });
}
