import Link from "next/link";
import { Sidebar } from "@/components/Sidebar";
import { TopicList } from "@/components/TopicList";
import { listTopics } from "@/lib/forum";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string }>;
}) {
  const { sort } = await searchParams;
  const current = sort === "new" || sort === "hot" ? sort : "latest";
  const announcements = await listTopics({ boardSlug: "announcements", sort: "new", limit: 3 });
  const topics = await listTopics({ sort: current, limit: 40 });

  return (
    <div className="layout">
      <div className="stack">
        <section>
          <h2 className="kicker">公告</h2>
          <div className="announce-list">
            {announcements.map((item) => (
              <Link key={item.id} href={`/t/${item.id}`}>{item.title}</Link>
            ))}
          </div>
        </section>
        <section>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "end", flexWrap: "wrap" }}>
            <h1 className="page-title" style={{ margin: 0 }}>最新讨论</h1>
            <div className="sort-tabs">
              <Link href="/?sort=latest" className={current === "latest" ? "active" : ""}>最新回复</Link>
              <Link href="/?sort=new" className={current === "new" ? "active" : ""}>最新发布</Link>
              <Link href="/?sort=hot" className={current === "hot" ? "active" : ""}>热门</Link>
            </div>
          </div>
          <TopicList topics={topics} />
        </section>
      </div>
      <Sidebar />
    </div>
  );
}
