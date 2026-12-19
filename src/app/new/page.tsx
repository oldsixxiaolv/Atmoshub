import { redirect } from "next/navigation";
import { createTopicAction } from "@/app/actions";
import { TAG_GROUPS } from "@/lib/constants";
import { getViewer, isStaff } from "@/lib/auth";
import { listBoards } from "@/lib/forum";

export default async function NewTopicPage({ searchParams }: { searchParams: Promise<{ board?: string; error?: string }> }) {
  const viewer = await getViewer();
  if (!viewer.member) redirect("/login");
  const { board, error } = await searchParams;
  const boards = (await listBoards()).filter((item) => !item.staff_only || isStaff(viewer.member));

  return (
    <div style={{ padding: "24px 0 48px" }}>
      <section>
        <h1 className="page-title">发布新话题</h1>
        <p className="meta">一个话题只问一个问题。请写清已尝试的方法，并附上日志、配置或图片。</p>
        {error ? <div className="notice" style={{ marginTop: 12 }}>{error}</div> : null}
        <form action={createTopicAction} className="form-grid" style={{ marginTop: 16 }}>
          <label>
            板块
            <select name="board" defaultValue={board ?? "qa"}>
              {boards.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
            </select>
          </label>
          <label>
            标题
            <input type="text" name="title" required minLength={6} placeholder="例如：WRF 内层出现 CFL 报错，已尝试减小 time_step" />
          </label>
          <label>
            正文
            <textarea name="body" required placeholder="问题现象、环境、已尝试的方法、日志片段……" />
          </label>
          <fieldset>
            <legend>标签（最多 5 个）</legend>
            {TAG_GROUPS.map((group) => (
              <div key={group.group} style={{ marginTop: 8 }}>
                <div className="meta">{group.group}</div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
                  {group.tags.map((tag) => (
                    <label key={tag} className="chip">
                      <input type="checkbox" name="tags" value={tag} /> {tag}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </fieldset>
          <label>
            附件（图片、日志、代码、zip、pdf，单个不超过 10 MB）
            <input type="file" name="files" multiple />
          </label>
          <button className="btn" type="submit">发布</button>
        </form>
      </section>
    </div>
  );
}
