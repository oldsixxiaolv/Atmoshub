"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="zh-CN">
      <body>
        <div style={{ padding: 24, fontFamily: "sans-serif" }}>
          <h1>Atmos 暂时无法显示</h1>
          <p>站点遇到错误。请重试，或稍后再访问。</p>
          <button type="button" onClick={() => reset()}>重试</button>
        </div>
      </body>
    </html>
  );
}
