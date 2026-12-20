"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div style={{ padding: "36px 0 56px" }}>
      <h1 className="page-title">页面暂时无法显示</h1>
      <p className="meta">刚才的请求没有完成。可以重试，或返回首页继续浏览。</p>
      <p style={{ marginTop: 16, display: "flex", gap: 12 }}>
        <button className="btn" type="button" onClick={() => reset()}>重试</button>
        <Link href="/">返回首页</Link>
      </p>
    </div>
  );
}
