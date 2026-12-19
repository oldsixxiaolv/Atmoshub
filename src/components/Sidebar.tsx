import Link from "next/link";
import { listBoards, listTags, listTopics } from "@/lib/forum";

export async function Sidebar() {
  const boards = await listBoards();
  const tags = (await listTags()).sort((a, b) => Number(b.uses) - Number(a.uses)).slice(0, 12);
  const hot = await listTopics({ sort: "hot", limit: 5 });
  return (
    <aside className="side">
      <section>
        <h2>板块</h2>
        <div className="side-list">
          {boards.map((board) => (
            <Link key={board.slug} href={`/c/${board.slug}`}>{board.name}</Link>
          ))}
        </div>
      </section>
      <section>
        <h2>常用标签</h2>
        <div className="meta">
          {tags.map((tag) => (
            <Link key={tag.name} href={`/tags/${encodeURIComponent(tag.name)}`}>{tag.name}</Link>
          ))}
        </div>
      </section>
      <section>
        <h2>讨论较多</h2>
        <div className="side-list">
          {hot.map((topic) => (
            <Link key={topic.id} href={`/t/${topic.id}`}>{topic.title}</Link>
          ))}
        </div>
      </section>
      <section>
        <h2>发帖前</h2>
        <p className="meta" style={{ display: "block", lineHeight: 1.6 }}>
          先检索是否已有相同问题。提问时写明模式版本、区域和已尝试的步骤。
        </p>
        <p style={{ marginTop: 8 }}><Link href="/guide">新手上路</Link></p>
      </section>
    </aside>
  );
}
