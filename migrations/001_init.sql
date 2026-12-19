create table if not exists members (
  id serial primary key,
  identity_sub text unique,
  username text not null unique,
  display_name text not null,
  email text,
  bio text not null default '',
  role text not null default 'member',
  trust_level integer not null default 0,
  status text not null default 'active',
  silenced_until timestamptz,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  last_post_at timestamptz,
  topics_entered integer not null default 0,
  posts_read integer not null default 0,
  read_seconds integer not null default 0
);

create table if not exists boards (
  id serial primary key,
  slug text not null unique,
  name text not null,
  description text not null,
  sort_order integer not null default 0,
  staff_only boolean not null default false,
  allow_solved boolean not null default false
);

create table if not exists tags (
  id serial primary key,
  name text not null unique,
  group_name text not null
);

create table if not exists topics (
  id serial primary key,
  board_id integer not null references boards(id),
  author_id integer not null references members(id),
  title text not null,
  pinned boolean not null default false,
  closed boolean not null default false,
  hidden boolean not null default false,
  solved_post_id integer,
  reply_count integer not null default 0,
  view_count integer not null default 0,
  last_reply_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  review_status text not null default 'published'
);

create table if not exists posts (
  id serial primary key,
  topic_id integer not null references topics(id),
  author_id integer not null references members(id),
  body text not null,
  is_first boolean not null default false,
  like_count integer not null default 0,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  review_status text not null default 'published'
);

create table if not exists topic_tags (
  topic_id integer not null references topics(id),
  tag_id integer not null references tags(id),
  primary key (topic_id, tag_id)
);

create table if not exists likes (
  member_id integer not null references members(id),
  post_id integer not null references posts(id),
  created_at timestamptz not null default now(),
  primary key (member_id, post_id)
);

create table if not exists notifications (
  id serial primary key,
  member_id integer not null references members(id),
  kind text not null,
  topic_id integer references topics(id),
  post_id integer references posts(id),
  actor_id integer references members(id),
  body text not null default '',
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists reports (
  id serial primary key,
  reporter_id integer not null references members(id),
  post_id integer not null references posts(id),
  reason text not null,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  handled_by integer references members(id),
  handled_at timestamptz,
  result text
);

create table if not exists attachments (
  id serial primary key,
  post_id integer references posts(id),
  uploader_id integer not null references members(id),
  filename text not null,
  mime text not null,
  size_bytes integer not null,
  content_base64 text not null,
  created_at timestamptz not null default now()
);

create table if not exists site_settings (
  key text primary key,
  value text not null
);

create table if not exists mod_log (
  id serial primary key,
  actor_id integer references members(id),
  action text not null,
  target text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists topic_visits (
  member_id integer not null references members(id),
  topic_id integer not null references topics(id),
  visited_at timestamptz not null default now(),
  primary key (member_id, topic_id)
);

create index if not exists topics_board_last_reply_idx on topics (board_id, last_reply_at desc);
create index if not exists posts_topic_created_idx on posts (topic_id, created_at);
create index if not exists notifications_member_idx on notifications (member_id, read, created_at desc);
