import { redirect } from "next/navigation";
import { adminHidePostAction, adminMemberStatusAction, adminSettingAction } from "@/app/actions";
import { getViewer, isStaff } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getPublicSettings } from "@/lib/settings";
import { formatTime } from "@/lib/format";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const viewer = await getViewer();
  if (!viewer.member) redirect("/login");
  if (!isStaff(viewer.member)) redirect("/");
  const { error } = await searchParams;
  const settings = await getPublicSettings();
  const reports = await sql<{
    id: number;
    reason: string;
    status: string;
    created_at: string;
    post_id: number;
    topic_id: number;
    reporter: string;
  }>(
    `select r.id, r.reason, r.status, r.created_at, r.post_id, p.topic_id, m.display_name as reporter
     from reports r join posts p on p.id = r.post_id join members m on m.id = r.reporter_id
     order by r.created_at desc limit 50`,
  );
  const members = await sql<{ id: number; username: string; display_name: string; role: string; status: string; trust_level: number }>(
    "select id, username, display_name, role, status, trust_level from members order by id",
  );
  const logs = await sql<{ id: number; action: string; target: string; detail: string; created_at: string }>(
    "select id, action, target, detail, created_at from mod_log order by created_at desc limit 30",
  );

  return (
    <div style={{ padding: "24px 0 48px", display: "grid", gap: 16 }}>
      <h1 className="page-title">管理后台</h1>
      {error ? <div className="notice">{error}</div> : null}
      <section className="card" style={{ padding: 18 }}>
        <h2 className="section-title">站点设置</h2>
        <form action={adminSettingAction} className="form-grid">
          <label><input type="checkbox" name="invite_required" defaultChecked={settings.invite_required === "true"} /> 邀请码模式（默认关闭；本阶段登录由站点登录完成，此开关先保留）</label>
          <label><input type="checkbox" name="first_post_review" defaultChecked={settings.first_post_review === "true"} /> 打开人工首帖审核</label>
          <button className="btn" type="submit">保存设置</button>
        </form>
      </section>
      <section className="card" style={{ padding: 18 }}>
        <h2 className="section-title">待处理举报</h2>
        {reports.length === 0 ? <p>暂无举报。</p> : reports.map((report) => (
          <div key={report.id} className="topic-row">
            <div>
              <div>{report.reporter} 举报了帖子 #{report.post_id}：{report.reason}</div>
              <div className="meta">{report.status} · {formatTime(report.created_at)} · <a href={`/t/${report.topic_id}`}>查看话题</a></div>
            </div>
            {report.status === "open" ? (
              <form action={adminHidePostAction}>
                <input type="hidden" name="postId" value={report.post_id} />
                <button className="btn" type="submit">隐藏并处理</button>
              </form>
            ) : null}
          </div>
        ))}
      </section>
      <section className="card" style={{ padding: 18 }}>
        <h2 className="section-title">成员管理</h2>
        {members.map((member) => (
          <div key={member.id} className="topic-row">
            <div>
              <a href={`/u/${member.username}`}>{member.display_name}</a>
              <div className="meta">@{member.username} · {member.role} · {member.status} · TL{member.trust_level}</div>
            </div>
            <form action={adminMemberStatusAction} style={{ display: "flex", gap: 8 }}>
              <input type="hidden" name="memberId" value={member.id} />
              <select name="status" defaultValue={member.status}>
                <option value="active">正常</option>
                <option value="silenced">禁言</option>
                <option value="banned">封禁</option>
              </select>
              <button className="btn-ghost" type="submit">更新</button>
            </form>
          </div>
        ))}
      </section>
      <section className="card" style={{ padding: 18 }}>
        <h2 className="section-title">操作记录</h2>
        {logs.length === 0 ? <p>还没有管理操作。</p> : logs.map((log) => (
          <div key={log.id} className="meta">{formatTime(log.created_at)} · {log.action} · {log.target} · {log.detail}</div>
        ))}
      </section>
    </div>
  );
}
