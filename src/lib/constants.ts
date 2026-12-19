export const SITE_NAME = "Atmos";
export const SITE_TAGLINE = "大气科学与人工智能相关的问答、资料和代码讨论。";
export const CONTACT_EMAIL = "admin@atmos-ai.example";

export const BOARDS = [
  {
    slug: "announcements",
    name: "公告",
    description: "站规、更新说明、活动与社区通知。仅管理员和版主可以发帖。",
    staffOnly: true,
    allowSolved: false,
  },
  {
    slug: "qa",
    name: "大气科学问答",
    description: "气象、气候、数值模式、数据处理与绘图方面的提问和回答。提问者可以采纳解决方案。",
    staffOnly: false,
    allowSolved: true,
  },
  {
    slug: "ai",
    name: "AI 工具与用法",
    description: "AI 工具的使用经验、提示词写法，以及 AI 辅助科研的讨论。",
    staffOnly: false,
    allowSolved: false,
  },
  {
    slug: "resources",
    name: "资料和代码分享",
    description: "教程、数据集链接、脚本与工具推荐。请注明来源和许可。",
    staffOnly: false,
    allowSolved: false,
  },
  {
    slug: "feedback",
    name: "站务反馈",
    description: "对网站功能、管理的意见和建议，以及问题报告。",
    staffOnly: false,
    allowSolved: false,
  },
] as const;

export const TAG_GROUPS: { group: string; tags: string[] }[] = [
  { group: "学科方向", tags: ["天气", "气候", "大气化学", "遥感", "海洋大气相互作用"] },
  { group: "工具和软件", tags: ["WRF", "Python", "NCL", "GrADS", "MATLAB", "Fortran"] },
  { group: "工作类型", tags: ["数据处理", "绘图", "模式运行", "资料下载", "安装配置"] },
  { group: "AI 相关", tags: ["大模型", "提示词", "AI 编程", "AI 读论文", "本地部署"] },
  { group: "资料类型", tags: ["教程", "数据集", "代码", "论文笔记"] },
];

export const ALL_TAGS = TAG_GROUPS.flatMap((g) => g.tags);

export const BLOCKED_WORDS = ["代开发票", "刷单兼职", "加微信领资料", "出售论文"];

export const ALLOWED_MIME: Record<string, string[]> = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/gif": [".gif"],
  "text/plain": [".txt", ".log", ".nml", ".cfg", ".py", ".ncl", ".f90", ".f", ".m"],
  "text/x-python": [".py"],
  "application/zip": [".zip"],
  "application/pdf": [".pdf"],
  "application/octet-stream": [".log", ".nml", ".zip"],
};

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const MAX_ATTACHMENTS_PER_POST = 5;
export const MAX_TAGS_PER_TOPIC = 5;
export const POST_INTERVAL_MS = 30_000;
export const AUTO_HIDE_REPORTS = 3;

export const TRUST_NAMES = ["新成员", "基本成员", "活跃成员", "可信成员", "核心成员"];
