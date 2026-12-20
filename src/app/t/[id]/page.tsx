import Link from "next/link";
import { notFound } from "next/navigation";
import { MarkdownBody } from "@/components/MarkdownBody";
import { acceptAction, likeAction, replyAction, reportAction } from "@/app/actions";
import { getViewer, isStaff } from "@/lib/auth";
import { formatTime } from "@/lib/format";
import { getTopic, likedPostIds, listAttachments, listPosts, recordView, relatedTopics } from "@/lib/forum";
import { parsePositiveInt } from "@/lib/ids";

export default async function TopicPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pending?: string; error?: string; reported?: string }>;
}) {
  const { id } = await params;
  const { pending, error, reported } = await searchParams;
  const topicId = parsePositiveInt(id);
  if (!topicId) notFound();
  const topic = await getTopic(topicId);
  if (!topic) notFound();
  const viewer = await getViewer();
  if (topic.hidden && !isStaff(viewer.member) && topic.author_id !== viewer.member?.id) notFound();
  await recordView(topicId, viewer.member).catch(() => undefined);
  const posts = await listPosts(topicId, isStaff(viewer.member));
  const liked = viewer.member ? await likedPostIds(viewer.member.id, posts.map((p) => p.id)) : new Set<number>();
  const related = await relatedTopics(topicId, topic.board_id, topic.tags);
  const attachments = Object.fromEntries(
    await Promise.all(posts.map(async (post) => [post.id, await listAttachments(post.id)] as const)),
  );

  const ordered = [...posts].sort((a, b) => {
    if (a.is_first) return -1;
    if (b.is_first) return 1;
    if (topic.solved_post_id === a.id) return -1;
    if (topic.solved_post_id === b.id) return 1;
    return 0;
  });

  return (
    <div className="layout">
      <div className="stack">
        {pending ? <div className="notice">内容已提交，正在等待审核。</div> : null}
        {reported ? <div className="notice">举报已提交。</div> : null}
        {error ? <div className="notice">{error}</div> : null}
        {topic.hidden ? <div className="notice">该话题当前对普通访客隐藏。</div> : null}
        <section>
          <div className="meta">
            <Link href={`/c/${topic.board_slug}`}>{topic.board_name}</Link>
            {topic.tags.map((tag) => <Link key={tag} href={`/tags/${encodeURIComponent(tag)}`}>{tag}</Link>)}
            {topic.solved_post_id ? <span className="flag-solved">已解决</span> : null}
          </div>
          <h1 className="page-title">{topic.title}</h1>
          <div className="meta">
            <Link href={`/u/${topic.author_username}`}>{topic.author_name}</Link>
            <span>{formatTime(topic.created_at)}</span>
            <span>{topic.view_count} 浏览</span>
          </div>
        </section>
        <section className="panel">
          {ordered.map((post) => (
            <article key={post.id} className={`post ${topic.solved_post_id === post.id ? "accepted" : ""}`}>
              <div style={{ display: "flex", gap: 12 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="meta">
                    <Link href={`/u/${post.author_username}`} className="post-author">{post.author_name}</Link>
                    <span>{formatTime(post.created_at)}</span>
                    {post.is_first ? <span>主帖</span> : null}
                    {topic.solved_post_id === post.id ? <span className="flag-solved">解决方案</span> : null}
                    {post.hidden ? <span>已隐藏</span> : null}
                  </div>
                  <MarkdownBody source={post.body} />
                  {(attachments[post.id] ?? []).length ? (
                    <div className="meta" style={{ marginTop: 8 }}>
                      {(attachments[post.id] ?? []).map((file) => (
                        <a key={file.id} href={`/api/attachments/${file.id}`}>{file.filename}</a>
                      ))}
                    </div>
                  ) : null}
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
                    {viewer.member ? (
                      <form action={likeAction}>
                        <input type="hidden" name="postId" value={post.id} />
                        <input type="hidden" name="topicId" value={topic.id} />
                        <button className="btn-ghost" type="submit">{liked.has(post.id) ? "取消赞" : "点赞"} · {post.like_count}</button>
                      </form>
                    ) : (
                      <span className="meta">赞 {post.like_count}</span>
                    )}
                    {viewer.member && topic.allow_solved && !post.is_first && topic.solved_post_id !== post.id && (viewer.member.id === topic.author_id || isStaff(viewer.member)) ? (
                      <form action={acceptAction}>
                        <input type="hidden" name="postId" value={post.id} />
                        <input type="hidden" name="topicId" value={topic.id} />
                        <button className="btn-ghost" type="submit">采纳为解决方案</button>
                      </form>
                    ) : null}
                    {viewer.member ? (
                      <details>
                        <summary className="btn-ghost">举报</summary>
                        <form action={reportAction} className="form-grid" style={{ marginTop: 8 }}>
                          <input type="hidden" name="postId" value={post.id} />
                          <input type="hidden" name="topicId" value={topic.id} />
                          <input type="text" name="reason" placeholder="简要说明原因" required />
                          <button className="btn" type="submit">提交举报</button>
                        </form>
                      </details>
                    ) : null}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </section>
        {viewer.member ? (
          <section>
            <h2 className="kicker">回复</h2>
            <form action={replyAction} className="form-grid">
              <input type="hidden" name="topicId" value={topic.id} />
              <textarea name="body" placeholder="写下你的回答或补充。可用 Markdown，代码请放进代码块。" required />
              <input type="file" name="files" multiple />
              <button className="btn" type="submit">发布回复</button>
            </form>
          </section>
        ) : (
          <div className="notice"><a href="/login">登录</a>后可以回复、点赞和举报。</div>
        )}
      </div>
      <aside className="side">
        <section>
          <h2>相关话题</h2>
          <div style={{ display: "grid", gap: 8 }}>
            {related.map((item) => <Link key={item.id} href={`/t/${item.id}`}>{item.title}</Link>)}
          </div>
        </section>
      </aside>
    </div>
  );
}
