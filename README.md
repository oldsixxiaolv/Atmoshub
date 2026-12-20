# Atmos

面向中文用户的问答与分享论坛。当前实现建站方案中的第一阶段：五个板块、预设标签、搜索、发帖回复、点赞、举报、采纳答案、通知和规则页面。

## 本地运行

```bash
npm install
env -u DATABASE_URL npm run dev
```

开发服务器默认使用本地 PGlite，数据保存在 `.pglite/`，重启后仍在。未设置 `DATABASE_URL` 时，生产启动 `next start` 也使用同一本地库。

## 登录

- 站点登录页：`/login`
- 支持 GitHub 与 ORCID
- 需要环境变量：`GITHUB_CLIENT_ID`、`GITHUB_CLIENT_SECRET`、`ORCID_CLIENT_ID`、`ORCID_CLIENT_SECRET`
- 可选：`AUTH_BASE_URL`
- 未配置密钥时，登录入口会失败并回到登录页，站点本身仍可阅读
- 不登录可阅读和搜索；发帖、回复、点赞、举报需要登录

## 说明

- 社区共享 AI 额度与成员贡献属于后续阶段，尚未开放。
