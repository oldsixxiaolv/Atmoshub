import Link from "next/link";
import { CONTACT_EMAIL, SITE_NAME } from "@/lib/constants";

export function SiteFooter() {
  return (
    <footer className="footer">
      <div className="wrap" style={{ display: "grid", gap: 8 }}>
        <div>{SITE_NAME}</div>
        <div className="footer-links">
          <Link href="/guide">新手上路</Link>
          <Link href="/rules">站规</Link>
          <Link href="/privacy">隐私说明</Link>
          <Link href="/terms">使用条款</Link>
          <Link href="/ai-content">AI 生成内容规则</Link>
          <Link href="/about">关于本站</Link>
          <Link href="/levels">等级说明</Link>
          <Link href="/ai-quota">AI 额度</Link>
        </div>
        <div>联系与申诉：{CONTACT_EMAIL}</div>
      </div>
    </footer>
  );
}
