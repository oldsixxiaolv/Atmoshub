import Link from "next/link";
import { notFound } from "next/navigation";
import { updateProfileAction } from "@/app/actions";
import { getViewer } from "@/lib/auth";
import { TRUST_NAMES } from "@/lib/constants";
import { formatTime } from "@/lib/format";
import { getMemberByUsername, memberActivity } from "@/lib/forum";
import { safeDecodeURIComponent } from "@/lib/ids";

export default async function ProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { username: raw } = await params;
  const username = safeDecodeURIComponent(raw);
  if (!username) notFound();
  const member = await getMemberByUsername(username);
  if (!member) notFound();
  const viewer = await getViewer();
  const activity = await memberActivity(member.id);
  const own = viewer.member?.id === member.id;
  const { error } = await searchParams;

  return (
    <div style={{ padding: "24px 0 48px", display: "grid", gap: 16 }}>
      <section className="card" style={{ padding: 20, display: "flex", gap: 16, alignItems: "center" }}>
        <div className="avatar" style={{ width: 64, height: 64, fontSize: 24 }}>{member.display_name.slice(0, 1)}</div>
        <div>
          <h1 className="page-title">{member.display_name}</h1>
          <div className="meta">@{member.username} · 注册于 {formatTime(member.created_at)}</div>
          <p>{member.bio || "这位成员还没有填写简介。"}</p>
          <div className="meta">收到的赞 {activity.likes}</div>
        </div>
      </section>
      {error ? <div className="notice">{error}</div> : null}
      {own ? (
        <section className="card" style={{ padding: 20 }}>
          <h2 className="section-title">账号设置</h2>
          <p className="meta">当前参与记录：进入话题 {member.topics_entered}，阅读帖子 {member.posts_read}。等级会随阅读和互动自动变化，第一阶段不以等级作为功能门槛。</p>
          <p className="meta">内部记录：{TRUST_NAMES[member.trust_level] ?? "成员"}</p>
          <form action={updateProfileAction} className="form-grid" style={{ marginTop: 12 }}>
            <input type="text" name="display_name" defaultValue={member.display_name} />
            <textarea name="bio" defaultValue={member.bio} placeholder="个人简介" />
            <button className="btn" type="submit">保存</button>
          </form>
        </section>
      ) : null}
      <section className="card" style={{ padding: 20 }}>
        <h2 className="section-title">话题</h2>
        <div style={{ display: "grid", gap: 8 }}>
          {activity.topics.map((topic) => <Link key={topic.id} href={`/t/${topic.id}`}>{topic.title}</Link>)}
        </div>
      </section>
      <section className="card" style={{ padding: 20 }}>
        <h2 className="section-title">回复</h2>
        <div style={{ display: "grid", gap: 8 }}>
          {activity.replies.map((reply) => <Link key={reply.id} href={`/t/${reply.topic_id}`}>{reply.title}</Link>)}
        </div>
      </section>
    </div>
  );
}
