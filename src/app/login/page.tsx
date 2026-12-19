import Link from "next/link";
import { SITE_NAME } from "@/lib/constants";
import { getViewer } from "@/lib/auth";
import { providerReady } from "@/lib/oauth";

const ERRORS: Record<string, string> = {
  github_unconfigured: "GitHub 登录尚未配置。需要 GITHUB_CLIENT_ID 和 GITHUB_CLIENT_SECRET。",
  orcid_unconfigured: "ORCID 登录尚未配置。需要 ORCID_CLIENT_ID 和 ORCID_CLIENT_SECRET。",
  github_denied: "GitHub 登录已取消。",
  orcid_denied: "ORCID 登录已取消。",
  github_failed: "GitHub 登录没有完成，请再试一次。",
  orcid_failed: "ORCID 登录没有完成，请再试一次。",
  state: "登录状态已失效，请重新开始。",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const viewer = await getViewer();
  const githubReady = providerReady("github");
  const orcidReady = providerReady("orcid");

  return (
    <div className="login-page">
      <h1 className="page-title">登录 {SITE_NAME}</h1>
      <p className="meta">使用 GitHub 或 ORCID 登录后，可以发帖、回复、点赞和举报。阅读和搜索不需要登录。</p>
      {viewer.member ? (
        <p className="notice">当前已登录为 {viewer.member.display_name}。</p>
      ) : null}
      {error && ERRORS[error] ? <p className="notice">{ERRORS[error]}</p> : null}
      <div className="login-actions">
        <a className="btn" href="/api/auth/github">使用 GitHub 登录</a>
        <a className="btn-ghost" href="/api/auth/orcid">使用 ORCID 登录</a>
      </div>
      <dl className="login-status">
        <div>
          <dt>GitHub</dt>
          <dd>{githubReady ? "已配置，可以开始授权。" : "尚未配置客户端编号和密钥。"}</dd>
        </div>
        <div>
          <dt>ORCID</dt>
          <dd>{orcidReady ? "已配置，可以开始授权。" : "尚未配置客户端编号和密钥。"}</dd>
        </div>
      </dl>
      <p className="meta"><Link href="/">返回首页</Link></p>
    </div>
  );
}
