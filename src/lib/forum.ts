import {
  ALL_TAGS,
  AUTO_HIDE_REPORTS,
  BLOCKED_WORDS,
  MAX_TAGS_PER_TOPIC,
  POST_INTERVAL_MS,
} from "./constants";
import { sql, withTransaction } from "./db";
import { countImages, countLinks, extractMentions } from "./markdown";
import type { Member } from "./auth";
import { canPost, isStaff } from "./auth";
import { getSetting } from "./settings";
import { parsePositiveInt } from "./ids";

export type Board = {
  id: number;
  slug: string;
  name: string;
  description: string;
  sort_order: number;
  staff_only: boolean;
  allow_solved: boolean;
};

export type TopicListItem = {
  id: number;
  title: string;
  pinned: boolean;
  closed: boolean;
  hidden: boolean;
  reply_count: number;
  view_count: number;
  last_reply_at: string;
  created_at: string;
  solved_post_id: number | null;
  board_slug: string;
  board_name: string;
  author_username: string;
  author_name: string;
  tags: string[];
};

export type PostRow = {
  id: number;
  topic_id: number;
  author_id: number;
  body: string;
  is_first: boolean;
  like_count: number;
  hidden: boolean;
  created_at: string;
  updated_at: string;
  author_username: string;
  author_name: string;
  author_role: string;
};

export async function listBoards(): Promise<Board[]> {
  return sql<Board>("select * from boards order by sort_order, id");
}

export async function getBoard(slug: string): Promise<Board | null> {
  const rows = await sql<Board>("select * from boards where slug = $1", [slug]);
  return rows[0] ?? null;
}

export async function listTags() {
  return sql<{ id: number; name: string; group_name: string; uses: string }>(
    `select t.id, t.name, t.group_name, count(tt.topic_id)::text as uses
     from tags t left join topic_tags tt on tt.tag_id = t.id
     group by t.id order by t.group_name, t.name`,
  );
}

export async function listTopics(options: {
  boardSlug?: string;
  tag?: string;
  sort?: "latest" | "new" | "hot";
  q?: string;
  includeHidden?: boolean;
  limit?: number;
}): Promise<TopicListItem[]> {
  const sort = options.sort ?? "latest";
  const order =
    sort === "new" ? "t.created_at desc" : sort === "hot" ? "(t.reply_count * 3 + t.view_count) desc, t.last_reply_at desc" : "t.pinned desc, t.last_reply_at desc";
  const params: unknown[] = [];
  const where: string[] = [];
  if (!options.includeHidden) where.push("t.hidden = false");
  if (options.boardSlug) {
    params.push(options.boardSlug);
    where.push(`b.slug = $${params.length}`);
  }
  if (options.tag) {
    params.push(options.tag);
    where.push(`exists (select 1 from topic_tags tt join tags tg on tg.id = tt.tag_id where tt.topic_id = t.id and tg.name = $${params.length})`);
  }
  if (options.q) {
    params.push(`%${options.q}%`);
    where.push(`(t.title ilike $${params.length} or exists (select 1 from posts p where p.topic_id = t.id and p.body ilike $${params.length}))`);
  }
  params.push(Math.min(Math.max(options.limit ?? 50, 1), 100));
  const rows = await sql<TopicListItem & { tag_list: string | null }>(
    `select t.id, t.title, t.pinned, t.closed, t.hidden, t.reply_count, t.view_count, t.last_reply_at, t.created_at, t.solved_post_id,
            b.slug as board_slug, b.name as board_name, m.username as author_username, m.display_name as author_name,
            (select string_agg(tg.name, ',') from topic_tags tt join tags tg on tg.id = tt.tag_id where tt.topic_id = t.id) as tag_list
     from topics t
     join boards b on b.id = t.board_id
     join members m on m.id = t.author_id
     ${where.length ? `where ${where.join(" and ")}` : ""}
     order by ${order}
     limit $${params.length}`,
    params,
  );
  return rows.map((row) => ({ ...row, tags: row.tag_list ? row.tag_list.split(",") : [] }));
}

export async function getTopic(id: number) {
  if (!parsePositiveInt(id)) return null;
  const rows = await sql<
    TopicListItem & { board_id: number; allow_solved: boolean; staff_only: boolean; author_id: number }
  >(
    `select t.*, b.slug as board_slug, b.name as board_name, b.allow_solved, b.staff_only,
            m.username as author_username, m.display_name as author_name
     from topics t join boards b on b.id = t.board_id join members m on m.id = t.author_id
     where t.id = $1`,
    [id],
  );
  const topic = rows[0];
  if (!topic) return null;
  const tagRows = await sql<{ name: string }>(
    "select tg.name from topic_tags tt join tags tg on tg.id = tt.tag_id where tt.topic_id = $1 order by tg.name",
    [id],
  );
  return { ...topic, tags: tagRows.map((t) => t.name) };
}

export async function listPosts(topicId: number, includeHidden = false): Promise<PostRow[]> {
  if (!parsePositiveInt(topicId)) return [];
  return sql<PostRow>(
    `select p.*, m.username as author_username, m.display_name as author_name, m.role as author_role
     from posts p join members m on m.id = p.author_id
     where p.topic_id = $1 ${includeHidden ? "" : "and p.hidden = false"}
     order by p.is_first desc, p.created_at asc`,
    [topicId],
  );
}

export async function relatedTopics(topicId: number, boardId: number, tags: string[]) {
  if (tags.length === 0) {
    return listTopics({ limit: 5 }).then((rows) => rows.filter((r) => r.id !== topicId).slice(0, 5));
  }
  const rows = await sql<TopicListItem & { tag_list: string | null }>(
    `select t.id, t.title, t.pinned, t.closed, t.hidden, t.reply_count, t.view_count, t.last_reply_at, t.created_at, t.solved_post_id,
            b.slug as board_slug, b.name as board_name, m.username as author_username, m.display_name as author_name,
            (select string_agg(tg.name, ',') from topic_tags tt join tags tg on tg.id = tt.tag_id where tt.topic_id = t.id) as tag_list
     from topics t
     join boards b on b.id = t.board_id
     join members m on m.id = t.author_id
     where t.hidden = false and t.id <> $1 and (
       t.board_id = $2 or exists (
         select 1 from topic_tags tt join tags tg on tg.id = tt.tag_id
         where tt.topic_id = t.id and tg.name = any($3::text[])
       )
     )
     order by t.last_reply_at desc
     limit 5`,
    [topicId, boardId, tags],
  );
  return rows.map((row) => ({ ...row, tags: row.tag_list ? row.tag_list.split(",") : [] }));
}

export async function recordView(topicId: number, member: Member | null) {
  await sql("update topics set view_count = view_count + 1 where id = $1", [topicId]);
  if (!member) return;
  await sql(
    `insert into topic_visits (member_id, topic_id) values ($1,$2)
     on conflict (member_id, topic_id) do nothing`,
    [member.id, topicId],
  );
  const visits = await sql<{ n: string }>("select count(*)::text as n from topic_visits where member_id = $1", [member.id]);
  await sql("update members set topics_entered = $1, posts_read = posts_read + 1, read_seconds = read_seconds + 20 where id = $2", [
    Number(visits[0]?.n ?? 0),
    member.id,
  ]);
  await maybePromote(member.id);
}

export async function likedPostIds(memberId: number, postIds: number[]) {
  if (postIds.length === 0) return new Set<number>();
  const rows = await sql<{ post_id: number }>("select post_id from likes where member_id = $1 and post_id = any($2::int[])", [
    memberId,
    postIds,
  ]);
  return new Set(rows.map((r) => r.post_id));
}

function containsBlocked(text: string) {
  return BLOCKED_WORDS.some((word) => text.includes(word));
}

async function enforceNewUserLimits(member: Member, body: string, topicId?: number) {
  if (member.trust_level > 0 || isStaff(member)) return;
  if (countLinks(body) > 2) throw new Error("新成员每篇最多包含 2 个链接。");
  if (countImages(body) > 2) throw new Error("新成员每篇最多包含 2 张图片。");
  if (extractMentions(body).length > 2) throw new Error("新成员每篇最多提及 2 位成员。");
  if (topicId) {
    const recent = await sql<{ author_id: number }>(
      "select author_id from posts where topic_id = $1 and hidden = false order by created_at desc limit 3",
      [topicId],
    );
    if (recent.length === 3 && recent.every((p) => p.author_id === member.id)) {
      throw new Error("在同一话题中，别人回复你之前，新成员最多连续回复 3 次。");
    }
  }
}

async function enforceInterval(member: Member) {
  if (!member.last_post_at) return;
  const elapsed = Date.now() - new Date(member.last_post_at).getTime();
  if (elapsed < POST_INTERVAL_MS) {
    throw new Error("发帖过于频繁，请间隔约 30 秒后再试。");
  }
}

async function reviewStatusFor(member: Member) {
  const enabled = (await getSetting("first_post_review", "false")) === "true";
  if (!enabled || isStaff(member) || member.trust_level >= 2) return "published";
  const count = Number(await getSetting("first_post_review_count", "3"));
  const posted = await sql<{ n: string }>("select count(*)::text as n from posts where author_id = $1", [member.id]);
  return Number(posted[0]?.n ?? 0) < count ? "pending" : "published";
}

export async function createTopic(member: Member, input: { boardSlug: string; title: string; body: string; tags: string[] }) {
  if (!canPost(member)) throw new Error("当前账号不能发帖。");
  const board = await getBoard(input.boardSlug);
  if (!board) throw new Error("板块不存在。");
  if (board.staff_only && !isStaff(member)) throw new Error("该板块仅管理员和版主可以发帖。");
  const title = input.title.trim();
  const body = input.body.trim();
  if (title.length < 6) throw new Error("标题至少 6 个字。");
  if (body.length < 10) throw new Error("正文太短，请把问题或分享写清楚。");
  if (containsBlocked(title + body)) throw new Error("内容包含屏蔽词，请修改后再发。");
  const tags = [...new Set(input.tags)].filter((t) => ALL_TAGS.includes(t));
  if (tags.length > MAX_TAGS_PER_TOPIC) throw new Error("每篇最多 5 个标签。");
  await enforceInterval(member);
  await enforceNewUserLimits(member, body);
  const review = await reviewStatusFor(member);
  return withTransaction(async () => {
    const topic = await sql<{ id: number }>(
      `insert into topics (board_id, author_id, title, review_status, hidden)
       values ($1,$2,$3,$4,$5) returning id`,
      [board.id, member.id, title, review, review === "pending"],
    );
    const topicId = topic[0]?.id;
    if (!topicId) throw new Error("发帖失败，请稍后再试。");
    const post = await sql<{ id: number }>(
      "insert into posts (topic_id, author_id, body, is_first, review_status, hidden) values ($1,$2,$3,true,$4,$5) returning id",
      [topicId, member.id, body, review, review === "pending"],
    );
    const postId = post[0]?.id;
    if (!postId) throw new Error("发帖失败，请稍后再试。");
    for (const tag of tags) {
      await sql("insert into topic_tags (topic_id, tag_id) select $1, id from tags where name = $2", [topicId, tag]);
    }
    await sql("update members set last_post_at = now() where id = $1", [member.id]);
    await notifyMentions(member, topicId, postId, body);
    return { topicId, postId, pending: review === "pending" };
  });
}

export async function createReply(member: Member, topicId: number, body: string) {
  if (!canPost(member)) throw new Error("当前账号不能回复。");
  if (!parsePositiveInt(topicId)) throw new Error("话题不存在。");
  const topic = await getTopic(topicId);
  if (!topic || topic.hidden) throw new Error("话题不存在。");
  if (topic.closed) throw new Error("话题已关闭。");
  const text = body.trim();
  if (text.length < 2) throw new Error("回复太短。");
  if (containsBlocked(text)) throw new Error("内容包含屏蔽词，请修改后再发。");
  await enforceInterval(member);
  await enforceNewUserLimits(member, text, topicId);
  const review = await reviewStatusFor(member);
  return withTransaction(async () => {
    const post = await sql<{ id: number }>(
      "insert into posts (topic_id, author_id, body, is_first, review_status, hidden) values ($1,$2,$3,false,$4,$5) returning id",
      [topicId, member.id, text, review, review === "pending"],
    );
    const postId = post[0]?.id;
    if (!postId) throw new Error("回复失败，请稍后再试。");
    if (review === "published") {
      await sql("update topics set reply_count = reply_count + 1, last_reply_at = now() where id = $1", [topicId]);
      if (topic.author_id !== member.id) {
        await sql(
          "insert into notifications (member_id, kind, topic_id, post_id, actor_id, body) values ($1,'reply',$2,$3,$4,$5)",
          [topic.author_id, topicId, postId, member.id, `${member.display_name} 回复了你的话题`],
        );
      }
    }
    await sql("update members set last_post_at = now() where id = $1", [member.id]);
    await notifyMentions(member, topicId, postId, text);
    return { postId, pending: review === "pending" };
  });
}

async function notifyMentions(actor: Member, topicId: number, postId: number, body: string) {
  for (const name of extractMentions(body)) {
    const rows = await sql<{ id: number }>("select id from members where username = $1 or display_name = $1", [name]);
    const target = rows[0];
    if (!target || target.id === actor.id) continue;
    await sql(
      "insert into notifications (member_id, kind, topic_id, post_id, actor_id, body) values ($1,'mention',$2,$3,$4,$5)",
      [target.id, topicId, postId, actor.id, `${actor.display_name} 在帖子中提到了你`],
    );
  }
}

export async function toggleLike(member: Member, postId: number) {
  if (!canPost(member)) throw new Error("当前账号不能点赞。");
  if (!parsePositiveInt(postId)) throw new Error("帖子不存在。");
  return withTransaction(async () => {
    const post = await sql<{ id: number; author_id: number; topic_id: number; hidden: boolean }>(
      "select id, author_id, topic_id, hidden from posts where id = $1",
      [postId],
    );
    if (!post[0] || post[0].hidden) throw new Error("帖子不存在。");
    const existing = await sql("select 1 from likes where member_id = $1 and post_id = $2", [member.id, postId]);
    if (existing.length) {
      await sql("delete from likes where member_id = $1 and post_id = $2", [member.id, postId]);
      await sql("update posts set like_count = greatest(like_count - 1, 0) where id = $1", [postId]);
      return false;
    }
    const inserted = await sql(
      "insert into likes (member_id, post_id) values ($1,$2) on conflict do nothing returning post_id",
      [member.id, postId],
    );
    if (inserted.length === 0) return true;
    await sql("update posts set like_count = like_count + 1 where id = $1", [postId]);
    if (post[0].author_id !== member.id) {
      await sql(
        "insert into notifications (member_id, kind, topic_id, post_id, actor_id, body) values ($1,'like',$2,$3,$4,$5)",
        [post[0].author_id, post[0].topic_id, postId, member.id, `${member.display_name} 赞了你的帖子`],
      );
      await maybePromote(post[0].author_id);
    }
    return true;
  });
}

export async function acceptSolution(member: Member, topicId: number, postId: number) {
  if (!parsePositiveInt(topicId) || !parsePositiveInt(postId)) throw new Error("话题不存在。");
  const topic = await getTopic(topicId);
  if (!topic) throw new Error("话题不存在。");
  if (!topic.allow_solved) throw new Error("该板块不支持采纳答案。");
  if (topic.author_id !== member.id && !isStaff(member)) throw new Error("只有提问者或管理人员可以采纳答案。");
  const post = await sql<{ id: number; is_first: boolean; topic_id: number; hidden: boolean }>(
    "select id, is_first, topic_id, hidden from posts where id = $1",
    [postId],
  );
  if (!post[0] || post[0].topic_id !== topicId || post[0].is_first || post[0].hidden) throw new Error("只能采纳一条回复。");
  await sql("update topics set solved_post_id = $1 where id = $2", [postId, topicId]);
}

export async function createReport(member: Member, postId: number, reason: string) {
  if (!canPost(member)) throw new Error("当前账号不能举报。");
  if (!parsePositiveInt(postId)) throw new Error("帖子不存在。");
  const text = reason.trim();
  if (text.length < 4) throw new Error("请简要说明举报原因。");
  const post = await sql<{ id: number; hidden: boolean }>("select id, hidden from posts where id = $1", [postId]);
  if (!post[0] || post[0].hidden) throw new Error("帖子不存在。");
  const existing = await sql(
    "select id from reports where reporter_id = $1 and post_id = $2 and status = 'open'",
    [member.id, postId],
  );
  if (existing.length) throw new Error("你已经举报过这篇内容。");
  await sql("insert into reports (reporter_id, post_id, reason) values ($1,$2,$3)", [member.id, postId, text]);
  const count = await sql<{ n: string }>(
    "select count(distinct reporter_id)::text as n from reports where post_id = $1 and status = 'open'",
    [postId],
  );
  if (Number(count[0]?.n ?? 0) >= AUTO_HIDE_REPORTS) {
    await sql("update posts set hidden = true where id = $1", [postId]);
  }
}

export async function getMemberByUsername(username: string) {
  const rows = await sql<Member>("select * from members where username = $1", [username]);
  return rows[0] ?? null;
}

export async function memberActivity(memberId: number) {
  const topics = await sql<{ id: number; title: string; created_at: string }>(
    "select id, title, created_at from topics where author_id = $1 and hidden = false order by created_at desc limit 20",
    [memberId],
  );
  const replies = await sql<{ id: number; topic_id: number; title: string; created_at: string }>(
    `select p.id, p.topic_id, t.title, p.created_at
     from posts p join topics t on t.id = p.topic_id
     where p.author_id = $1 and p.is_first = false and p.hidden = false
     order by p.created_at desc limit 20`,
    [memberId],
  );
  const likes = await sql<{ n: string }>(
    "select coalesce(sum(like_count),0)::text as n from posts where author_id = $1",
    [memberId],
  );
  return { topics, replies, likes: Number(likes[0]?.n ?? 0) };
}

export async function listNotifications(memberId: number) {
  return sql<{
    id: number;
    kind: string;
    topic_id: number | null;
    body: string;
    read: boolean;
    created_at: string;
  }>("select id, kind, topic_id, body, read, created_at from notifications where member_id = $1 order by created_at desc limit 50", [
    memberId,
  ]);
}

export async function unreadCount(memberId: number) {
  const rows = await sql<{ n: string }>("select count(*)::text as n from notifications where member_id = $1 and read = false", [memberId]);
  return Number(rows[0]?.n ?? 0);
}

export async function markNotificationsRead(memberId: number) {
  await sql("update notifications set read = true where member_id = $1 and read = false", [memberId]);
}

async function maybePromote(memberId: number) {
  const rows = await sql<Member>("select * from members where id = $1", [memberId]);
  const member = rows[0];
  if (!member || member.trust_level >= 2) return;
  if (member.trust_level === 0 && member.topics_entered >= 5 && member.posts_read >= 30 && member.read_seconds >= 600) {
    await sql("update members set trust_level = 1 where id = $1", [memberId]);
  }
}

export async function listAttachments(postId: number) {
  if (!parsePositiveInt(postId)) return [];
  return sql<{ id: number; filename: string; mime: string; size_bytes: number }>(
    "select id, filename, mime, size_bytes from attachments where post_id = $1 order by id",
    [postId],
  );
}

export async function getAttachmentForDownload(id: number) {
  if (!parsePositiveInt(id)) return null;
  const rows = await sql<{
    filename: string;
    mime: string;
    content_base64: string;
    post_hidden: boolean | null;
    topic_hidden: boolean | null;
    author_id: number | null;
  }>(
    `select a.filename, a.mime, a.content_base64, p.hidden as post_hidden, t.hidden as topic_hidden, p.author_id
     from attachments a
     left join posts p on p.id = a.post_id
     left join topics t on t.id = p.topic_id
     where a.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}
