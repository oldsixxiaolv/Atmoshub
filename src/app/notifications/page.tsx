import Link from "next/link";
import { redirect } from "next/navigation";
import { markReadAction } from "@/app/actions";
import { getViewer } from "@/lib/auth";
import { formatRelative } from "@/lib/format";
import { listNotifications } from "@/lib/forum";

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const viewer = await getViewer();
  if (!viewer.member) redirect("/login");
  const { error } = await searchParams;
  const items = await listNotifications(viewer.member.id);
  return (
    <div style={{ padding: "24px 0 48px", display: "grid", gap: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1 className="page-title">通知</h1>
        <form action={markReadAction}><button className="btn-ghost" type="submit">全部标为已读</button></form>
      </div>
      {error ? <div className="notice">{error}</div> : null}
      <section className="card">
        {items.length === 0 ? <div style={{ padding: 20 }}>暂时没有通知。</div> : items.map((item) => (
          <div key={item.id} className="topic-row">
            <div>
              {item.topic_id ? <Link href={`/t/${item.topic_id}`}>{item.body}</Link> : item.body}
              <div className="meta">{item.read ? "已读" : "未读"} · {formatRelative(item.created_at)}</div>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
