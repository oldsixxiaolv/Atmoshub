import { Sidebar } from "@/components/Sidebar";
import { TopicList } from "@/components/TopicList";
import { listBoards, listTags, listTopics } from "@/lib/forum";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; board?: string; tag?: string }>;
}) {
  const { q = "", board = "", tag = "" } = await searchParams;
  const keyword = q.trim().slice(0, 80);
  const boards = await listBoards();
  const tags = await listTags();
  const topics = await listTopics({ q: keyword || undefined, boardSlug: board || undefined, tag: tag || undefined, sort: "latest" });

  return (
    <div className="layout">
      <div className="stack">
        <section>
          <h1 className="page-title">搜索</h1>
          <form className="form-grid">
            <input type="search" name="q" defaultValue={keyword} placeholder="关键词" />
            <select name="board" defaultValue={board}>
              <option value="">全部板块</option>
              {boards.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
            </select>
            <select name="tag" defaultValue={tag}>
              <option value="">全部标签</option>
              {tags.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
            </select>
            <button className="btn" type="submit">搜索</button>
          </form>
        </section>
        <TopicList topics={topics} />
      </div>
      <Sidebar />
    </div>
  );
}
