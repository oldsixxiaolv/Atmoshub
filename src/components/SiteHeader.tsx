import Link from "next/link";
import { getViewer, isStaff } from "@/lib/auth";
import { listBoards, unreadCount } from "@/lib/forum";
import { SITE_NAME } from "@/lib/constants";

export async function SiteHeader() {
  const viewer = await getViewer();
  const boards = await listBoards();
  const unread = viewer.member ? await unreadCount(viewer.member.id) : 0;

  return (
    <header className="topbar">
      <div className="wrap">
        <div className="masthead">
          <Link href="/" className="brand">{SITE_NAME}</Link>
          <div className="header-tools">
            <form action="/search" className="search-box">
              <input type="search" name="q" placeholder="搜索标题、正文或标签" aria-label="搜索" />
              <button type="submit">搜索</button>
            </form>
            <div className="header-links">
              {viewer.member ? (
                <>
                  <Link href="/notifications">通知{unread ? ` ${unread}` : ""}</Link>
                  <Link href={`/u/${viewer.member.username}`}>{viewer.member.display_name}</Link>
                  {isStaff(viewer.member) ? <Link href="/admin">管理</Link> : null}
                  <Link href="/new" className="btn">发帖</Link>
                  <form action="/api/auth/logout" method="post">
                    <button className="btn-ghost" type="submit">退出</button>
                  </form>
                </>
              ) : (
                <Link href="/login" className="btn">登录</Link>
              )}
            </div>
          </div>
        </div>
        <nav className="site-nav desktop-only">
          <Link href="/">首页</Link>
          {boards.map((board) => (
            <Link key={board.slug} href={`/c/${board.slug}`}>{board.name}</Link>
          ))}
          <Link href="/tags">标签</Link>
        </nav>
        <nav className="mobile-nav">
          <Link href="/">首页</Link>
          {boards.map((board) => (
            <Link key={board.slug} href={`/c/${board.slug}`}>{board.name}</Link>
          ))}
          <Link href="/tags">标签</Link>
        </nav>
      </div>
    </header>
  );
}
