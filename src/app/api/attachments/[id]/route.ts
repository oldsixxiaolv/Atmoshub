import { sql } from "@/lib/db";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rows = await sql<{ filename: string; mime: string; content_base64: string }>(
    "select filename, mime, content_base64 from attachments where id = $1",
    [Number(id)],
  );
  const file = rows[0];
  if (!file) return new Response("Not found", { status: 404 });
  const bytes = Buffer.from(file.content_base64, "base64");
  return new Response(bytes, {
    headers: {
      "content-type": file.mime || "application/octet-stream",
      "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
      "cache-control": "private, max-age=60",
    },
  });
}
