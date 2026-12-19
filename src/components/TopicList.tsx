import Link from "next/link";
import { formatRelative } from "@/lib/format";
import type { TopicListItem } from "@/lib/forum";

export function TopicList({ topics }: { topics: TopicListItem[] }) {
  if (topics.length === 0) {
    return <p className="meta">这个列表里还没有帖子。</p>;
  }
  return (
    <div>
      <div className="list-head">
        <span>话题</span>
        <span style={{ textAlign: "right" }}>回复</span>
        <span style={{ textAlign: "right" }}>最后回复</span>
      </div>
      {topics.map((topic) => (
        <article key={topic.id} className="topic-row">
          <div>
            <Link href={`/t/${topic.id}`} className="topic-title">{topic.title}</Link>
            <div className="meta">
              {topic.pinned ? <span className="flag-pin">置顶</span> : null}
              {topic.solved_post_id ? <span className="flag-solved">已解决</span> : null}
              <Link href={`/c/${topic.board_slug}`}>{topic.board_name}</Link>
              <Link href={`/u/${topic.author_username}`}>{topic.author_name}</Link>
              {topic.tags.map((tag) => (
                <Link key={tag} href={`/tags/${encodeURIComponent(tag)}`}>{tag}</Link>
              ))}
            </div>
          </div>
          <div className="topic-stat">{topic.reply_count}</div>
          <div className="topic-time">{formatRelative(topic.last_reply_at)}</div>
        </article>
      ))}
    </div>
  );
}
