import Link from "next/link";

export default function NotFound() {
  return (
    <div style={{ padding: "36px 0 56px" }}>
      <h1 className="page-title">页面不存在</h1>
      <p className="meta">这个地址没有对应的内容，可能已被移动或删除。</p>
      <p style={{ marginTop: 16 }}><Link href="/">返回首页</Link></p>
    </div>
  );
}
