import Link from "next/link";
import { TAG_GROUPS } from "@/lib/constants";
import { listTags } from "@/lib/forum";

export default async function TagsPage() {
  const tags = await listTags();
  const uses = Object.fromEntries(tags.map((t) => [t.name, t.uses]));
  return (
    <div style={{ padding: "24px 0 48px", display: "grid", gap: 16 }}>
      <h1 className="page-title">标签</h1>
      <p className="meta">成员只能从预设标签中选择，每篇最多 5 个。</p>
      {TAG_GROUPS.map((group) => (
        <section key={group.group} className="card" style={{ padding: 16 }}>
          <h2 className="section-title">{group.group}</h2>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {group.tags.map((tag) => (
              <Link key={tag} href={`/tags/${encodeURIComponent(tag)}`} className="tag">
                {tag} · {uses[tag] ?? 0}
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
