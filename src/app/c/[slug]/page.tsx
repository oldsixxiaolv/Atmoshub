import { notFound } from "next/navigation";
import Link from "next/link";
import { Sidebar } from "@/components/Sidebar";
import { TopicList } from "@/components/TopicList";
import { getBoard, listTopics } from "@/lib/forum";
import { getViewer, isStaff } from "@/lib/auth";

export default async function BoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sort?: string }>;
}) {
  const { slug } = await params;
  const { sort } = await searchParams;
  const board = await getBoard(slug);
  if (!board) notFound();
  const current = sort === "new" || sort === "hot" ? sort : "latest";
  const topics = await listTopics({ boardSlug: slug, sort: current });
  const viewer = await getViewer();
  const canCreate = Boolean(viewer.member) && (!board.staff_only || isStaff(viewer.member));

  return (
    <div className="layout">
      <div className="stack">
        <section>
          <h1 className="page-title">{board.name}</h1>
          <p className="meta">{board.description}</p>
          {canCreate ? <p style={{ marginTop: 12 }}><Link href={`/new?board=${board.slug}`} className="btn">在本板块发帖</Link></p> : null}
        </section>
        <div className="sort-tabs">
          <Link href={`/c/${slug}?sort=latest`} className={current === "latest" ? "active" : ""}>最新回复</Link>
          <Link href={`/c/${slug}?sort=new`} className={current === "new" ? "active" : ""}>最新发布</Link>
          <Link href={`/c/${slug}?sort=hot`} className={current === "hot" ? "active" : ""}>热门</Link>
        </div>
        <TopicList topics={topics} />
      </div>
      <Sidebar />
    </div>
  );
}
