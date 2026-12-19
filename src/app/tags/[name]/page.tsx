import { Sidebar } from "@/components/Sidebar";
import { TopicList } from "@/components/TopicList";
import { listTopics } from "@/lib/forum";

export default async function TagPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const tag = decodeURIComponent(name);
  const topics = await listTopics({ tag, sort: "latest" });
  return (
    <div className="layout">
      <div style={{ display: "grid", gap: 16 }}>
        <h1 className="page-title">标签：{tag}</h1>
        <TopicList topics={topics} />
      </div>
      <Sidebar />
    </div>
  );
}
