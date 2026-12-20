import { ALL_TAGS, BOARDS, TAG_GROUPS } from "./constants";
import { query, withDbTransaction } from "./db";

type SeedMember = {
  username: string;
  display_name: string;
  bio: string;
  role: string;
  trust_level: number;
};

const MEMBERS: SeedMember[] = [
  { username: "zhangzhan", display_name: "站长", bio: "负责社区规则、审核与日常维护。", role: "admin", trust_level: 4 },
  { username: "linxiaoyu", display_name: "林晓雨", bio: "数值模式方向研究生，常跑 WRF。", role: "member", trust_level: 2 },
  { username: "chenqiming", display_name: "陈启明", bio: "用 Python 处理再分析资料和站点观测。", role: "member", trust_level: 2 },
  { username: "zhounanfeng", display_name: "周南风", bio: "关注气候诊断、距平与极端事件。", role: "member", trust_level: 2 },
  { username: "suqing", display_name: "苏晴", bio: "整理 AI 辅助科研的可复现用法。", role: "member", trust_level: 2 },
  { username: "hanmu", display_name: "韩牧", bio: "卫星遥感与降水估计。", role: "member", trust_level: 1 },
];

type SeedTopic = {
  board: string;
  author: string;
  title: string;
  tags: string[];
  body: string;
  replies: { author: string; body: string }[];
  solvedReply?: number;
  pinned?: boolean;
  views: number;
};

const TOPICS: SeedTopic[] = [
  {
    board: "announcements",
    author: "zhangzhan",
    title: "开站说明：板块划分与发帖要求",
    tags: ["教程"],
    pinned: true,
    views: 186,
    body: `这里是面向中文用户的学习交流社区，内容以**问答**和**分享**为主。

你可以在这里讨论 WRF、数据处理、绘图、资料下载，以及怎样把 AI 用在读论文、写脚本和排查报错上。

请先阅读页脚的站规、新手上路和 AI 生成内容规则。提问前请先搜索，一个话题只问一个问题，并尽量附上日志、配置和已尝试的方法。

本社区非商业、不收费。第一阶段先把论坛本身做好；等级说明和社区共享 AI 额度会在后续阶段再开放。`,
    replies: [],
  },
  {
    board: "announcements",
    author: "zhangzhan",
    title: "种子帖说明：三个内容板块各准备了起步讨论",
    tags: ["教程"],
    pinned: true,
    views: 94,
    body: `为避免新人进来看到空版，开站前准备了 15 篇种子帖：大气科学问答 5 篇、AI 工具与用法 5 篇、资料和代码分享 5 篇。

这些帖子来自常见的模式报错、资料处理和绘图问题，方便搜索，也方便后来的人补充更好的解法。如果你有更稳妥的做法，欢迎直接回复。`,
    replies: [],
  },
  {
    board: "qa",
    author: "linxiaoyu",
    title: "WRF 积分中途报 CFL 错误，应该先查哪些量？",
    tags: ["WRF", "模式运行", "天气"],
    views: 142,
    solvedReply: 1,
    body: `区域设置是 9 km 外层、3 km 内层，微物理用 Thompson。积分到第 7 小时左右 rsl.out.0000 出现：

\`\`\`
-------------- FATAL CALLED ---------------
FATAL CALLED FROM FILE: <stdin>: LINE: 1234
  cfl too high
-------------------------------------------
\`\`\`

已经把 time_step 从 54 降到 36，仍然偶发。想确认：除了继续减小时间步长，还应优先检查地形坡度、垂直层间距，还是边界条件更新频率？`,
    replies: [
      {
        author: "chenqiming",
        body: `CFL 往往不是单一参数问题。建议按这个顺序查：

1. 看 \`rsl.error.0000\` 里 CFL 报错前的最大风速和出错格点位置，确认是不是地形陡峭区或急流附近。
2. 检查 \`e_vert\` 与 \`p_top\`，低层过密时垂直 CFL 也会炸。
3. 外层 time_step 可先按经验取约 \`6 * dx(km)\` 秒，内层再按 3:1 缩小。
4. 若只在强对流时段出现，可打开 \`w_damping = 1\`，并确认没有把垂直速度输出间隔设得过密导致 I/O 干扰判断。

把出错前后 20 行日志和 \`namelist.input\` 贴上来，更容易判断是水平还是垂直 CFL。`,
      },
      {
        author: "linxiaoyu",
        body: "按这个顺序查了，出错点在内侧山脉背风坡。把内层 time_step 改到 12 秒后跑完了 48 小时。谢谢。",
      },
    ],
  },
  {
    board: "qa",
    author: "chenqiming",
    title: "ERA5 经度是 0–360，怎样稳妥转到 -180–180？",
    tags: ["Python", "数据处理", "资料下载"],
    views: 121,
    solvedReply: 0,
    body: `用 CDS 下载的 ERA5 单层资料，经度坐标是 0 到 359.75。画东亚区域时图被切开了。

我试过 \`ds.assign_coords(longitude=(((ds.longitude + 180) % 360) - 180)).sortby('longitude')\`，但有的变量在日界线附近出现一条缝。想问有没有更稳妥、可复现的写法？`,
    replies: [
      {
        author: "zhounanfeng",
        body: `缝通常是因为只改了坐标、没有同步滚动数据。可以：

\`\`\`python
import numpy as np

lon = ds.longitude
ds = ds.assign_coords(longitude=(((lon + 180) % 360) - 180)).sortby("longitude")
# 若原数据在 0/360 相接，滚动后再检查是否仍有重复经度
_, index = np.unique(ds.longitude, return_index=True)
ds = ds.isel(longitude=np.sort(index))
\`\`\`

画图前用 \`ds.sel(longitude=slice(70, 140))\` 裁东亚，不要先 plot 再转。`,
      },
    ],
  },
  {
    board: "qa",
    author: "hanmu",
    title: "用 Cartopy 画中国降水填色图，投影后色块被拉斜",
    tags: ["Python", "绘图", "天气"],
    views: 88,
    body: `数据是规则经纬网格的日降水。我用 \`PlateCarree\` 读入、\`LambertConformal\` 显示，结果色块边缘发斜，海岸线却是正的。

\`\`\`python
ax = plt.axes(projection=ccrs.LambertConformal(central_longitude=105, central_latitude=35))
ax.pcolormesh(lon, lat, precip, transform=ccrs.PlateCarree())
\`\`\`

是 transform 写错了，还是降水场需要先插值到投影坐标？`,
    replies: [
      {
        author: "chenqiming",
        body: "你这段代码的 transform 是对的：数据仍在 PlateCarree，axes 负责投影。发斜更常见的原因是 `lon/lat` 用了二维网格但 `pcolormesh` 没对齐单元边界，或降水数组的维度是 `(lat, lon)` 却按 `(lon, lat)` 传入。先 `print(precip.shape, lon.shape, lat.shape)`，再用 `shading='auto'` 试一次。",
      },
    ],
  },
  {
    board: "qa",
    author: "zhounanfeng",
    title: "计算日降水气候态时，闰年 2 月 29 日要怎么处理？",
    tags: ["气候", "数据处理", "Python"],
    views: 76,
    solvedReply: 0,
    body: `想做 1991–2020 的日气候态，再算 2024 年距平。直接按 dayofyear 平均时，闰年和非闰年在 3 月以后会对不齐。

目前的做法是丢掉所有 2 月 29 日。这样会不会让气候态偏干或偏湿？有没有社区里更常用的处理？`,
    replies: [
      {
        author: "chenqiming",
        body: "日气候态常用两种做法：一是丢掉 2 月 29 日，保证每年 365 天；二是保留并用月日对齐，2 月 29 日单独平均。做距平时，待分析年份必须用同一套日历。丢掉 2 月 29 日对年总量影响很小，但写方法时要注明。不要用 dayofyear 直接对齐闰年和非闰年。",
      },
    ],
  },
  {
    board: "qa",
    author: "linxiaoyu",
    title: "NCL 读取新下载的 GRIB2，变量名和以前脚本对不上",
    tags: ["NCL", "数据处理", "资料下载"],
    views: 64,
    body: `以前脚本读的是 \`TMP_P0_L103_GLL0\` 这类名字。新文件 \`ncl_filedump\` 里变成了 \`TMP_3_ISBL\`。层次和单位看起来一样，但原来的 \`addfile\` 后直接取变量会失败。

这是 NCL 版本变化，还是 GRIB2 表更新了？有没有办法在脚本里兼容两种名字？`,
    replies: [
      {
        author: "hanmu",
        body: "多半是 eccodes/NCL 的 GRIB2 命名约定变了，不是资料本身换了物理量。可以先 `print(getfilevarnames(f))`，再用短名字匹配：温度找包含 `TMP` 且层次类型为等压面的变量。长期更省事的做法是转成 NetCDF 后再分析。",
      },
    ],
  },
  {
    board: "ai",
    author: "suqing",
    title: "用大模型读 WRF 报错日志时，怎样写提示词才不容易被带偏？",
    tags: ["大模型", "提示词", "WRF", "模式运行"],
    views: 133,
    body: `我把 rsl.error.0000 末尾 80 行交给模型，它有时会直接建议“重装 WRF”，却不看真正的 FATAL 行。

目前比较有用的提示词结构是：

1. 先只提取 FATAL / ERROR 行和它前面的模块名；
2. 区分配置错误、输入资料缺失和数值不稳定；
3. 每个判断都要引用日志原句；
4. 不确定就列出还需要的文件，例如 namelist.input、rsl.out.0000。

欢迎补充你们实际用过、并且人工核对过的写法。以下经验由 AI 辅助整理，已按真实日志检查。`,
    replies: [
      {
        author: "linxiaoyu",
        body: "我会再加一句：不要改 namelist，先解释现有配置。模型很喜欢直接给一份“完整 namelist”，其中 time_step 和 e_vert 经常和我的区域不匹配。",
      },
    ],
  },
  {
    board: "ai",
    author: "chenqiming",
    title: "让 AI 写 xarray 脚本时，怎样避免它编造不存在的函数？",
    tags: ["AI 编程", "Python", "大模型", "数据处理"],
    views: 109,
    body: `模型常写出 \`ds.resample(time='1D').mean()\` 这种还能跑的代码，但也会发明 \`ds.to_china_timezone()\` 或 \`xr.open_grib()\`。

我现在的约束是：只允许使用 xarray、numpy、pandas 的公开 API；写出的每个函数调用都要能在官方文档标题里对上；跑不通就把完整 traceback 贴回去，而不是让它“再猜一次”。

如果脚本要进论文附图，我还会自己逐行跑，不直接采用模型给的图。`,
    replies: [
      {
        author: "suqing",
        body: "补充一个检查：让它先列出将要调用的函数清单，再写代码。清单对不上文档时，代码通常也不可信。",
      },
    ],
  },
  {
    board: "ai",
    author: "suqing",
    title: "本地部署小模型，辅助整理地面观测缺测记录",
    tags: ["本地部署", "大模型", "数据处理"],
    views: 71,
    body: `台站 CSV 里缺测有时写成 999999、空值或 -999。我想让本地模型先标出可疑行，再由人确认，而不是直接改数据。

流程草案：

- 本地模型只输出“行号 + 原因 + 建议标记”，不回写原文件；
- 温度超出 -80 到 60、风速为负、同一时刻重复记录，先用规则筛一遍；
- 模型只处理规则覆盖不到的备注字段。

这样可以把 AI 用在阅读备注上，把数值检查留给确定性脚本。`,
    replies: [],
  },
  {
    board: "ai",
    author: "zhounanfeng",
    title: "AI 总结论文公式后，怎样快速核对它有没有写错？",
    tags: ["AI 读论文", "论文笔记", "气候"],
    views: 97,
    body: `让模型总结一篇关于极端降水指数的论文时，它把 Rx5day 写成了“连续 5 日最大降水量的年平均值”，漏了“年最大值”这一层。

我现在的核对步骤：

1. 让模型给出公式编号和原文句子；
2. 自己打开 PDF 对公式，不看它的二次解释；
3. 用一个最小数值例子手算；
4. 笔记里分开写“原文定义”和“我的理解”。

AI 适合帮我定位段落，不适合代替我确认定义。`,
    replies: [
      {
        author: "suqing",
        body: "如果模型给不出公式编号，这次总结就先不要写进笔记。没有出处的转述最容易在后面的讨论里被当成原文。",
      },
    ],
  },
  {
    board: "ai",
    author: "linxiaoyu",
    title: "用代码助手改 Fortran 输出模块时的人工检查清单",
    tags: ["AI 编程", "Fortran", "WRF", "模式运行"],
    views: 58,
    body: `代码助手改 WRF 相关 Fortran 时，表面能编译，但可能改坏单位或循环范围。我现在合并前会查：

- 数组维度是否仍与 \`ims:ime\` 等内存范围一致；
- 输出变量单位有没有被“顺便改成国际单位”；
- \`ifdef\` 分支有没有被删掉；
- 是否误改了并行相关的 halo 交换。

助手可以起草补丁，合并前必须按这四条看一遍。`,
    replies: [],
  },
  {
    board: "resources",
    author: "chenqiming",
    title: "ERA5 官方下载入口与引用说明",
    tags: ["数据集", "资料下载", "教程"],
    views: 154,
    body: `ERA5 请从 Copernicus Climate Data Store 官方页面获取，不要转发来路不明的再打包文件。

- 产品页：https://cds.climate.copernicus.eu/
- 使用前阅读数据集页面上的许可与引用要求
- 论文或报告中按官方建议引用 Hersbach 等人和 CDS

本帖只分享入口和注意事项，不提供资料镜像。大数据集请走官方下载。`,
    replies: [
      {
        author: "hanmu",
        body: "补充：CDS 的请求有时要排队，脚本里应保存 request id，失败后按官方状态页重试，不要反复提交同一大范围请求。",
      },
    ],
  },
  {
    board: "resources",
    author: "zhounanfeng",
    title: "一份可复现的降水距平绘图脚本（Python）",
    tags: ["代码", "Python", "绘图", "气候"],
    views: 118,
    body: `下面是最小可运行结构，输入为已经统一到 -180–180 经度的月降水 NetCDF。请按自己的资料路径修改。

\`\`\`python
import xarray as xr
import matplotlib.pyplot as plt
import cartopy.crs as ccrs

clim = xr.open_dataset("pr_1991_2020_monthly_clim.nc")["pr"]
now = xr.open_dataset("pr_2024_monthly.nc")["pr"]
anom = now.groupby("time.month") - clim

fig = plt.figure(figsize=(8, 5))
ax = plt.axes(projection=ccrs.PlateCarree())
anom.sel(month=7).plot(ax=ax, transform=ccrs.PlateCarree(), cmap="BrBG")
ax.coastlines()
fig.savefig("pr_anom_2024_07.png", dpi=150, bbox_inches="tight")
\`\`\`

许可：示例代码可自由改写，用于论文时请注明来自本帖并自行验证。`,
    replies: [],
  },
  {
    board: "resources",
    author: "linxiaoyu",
    title: "WRF 编译前常见依赖清单",
    tags: ["WRF", "安装配置", "教程"],
    views: 101,
    body: `在 Linux 上编译 WRF/WPS 前，建议先确认这些依赖可用：

- Fortran / C 编译器（如 gfortran、gcc）
- MPI（如 OpenMPI 或 MPICH）
- NetCDF（建议同时有 C 与 Fortran 接口）
- JasPer、libpng、zlib（处理 GRIB 时常用）
- 可选：HDF5，视 NetCDF 构建方式而定

具体版本以你所用 WRF 发行说明为准。本清单只作起步核对，不替代官方编译文档。`,
    replies: [
      {
        author: "chenqiming",
        body: "如果 `./configure` 找不到 netcdf.inc，优先检查 `NETCDF` 环境变量，而不是先重装系统。",
      },
    ],
  },
  {
    board: "resources",
    author: "hanmu",
    title: "CMIP6 数据使用时需要记下的条款备忘",
    tags: ["数据集", "气候", "论文笔记"],
    views: 69,
    body: `分享 CMIP6 相关结果时，建议至少记下：

1. 原始下载节点与模式、试验、变体标签；
2. 数据提供方要求的引用格式；
3. 是否允许再分发原始文件。很多情况下应只分享官方链接，不上传原始资料；
4. 自己做的后处理步骤，避免别人把衍生产品当成原始输出。

不确定能否转发文件时，只分享链接。`,
    replies: [],
  },
  {
    board: "resources",
    author: "chenqiming",
    title: "大气科学常用 Python 环境配置笔记",
    tags: ["Python", "安装配置", "教程", "代码"],
    views: 90,
    body: `一份偏保守的环境组合，适合处理 NetCDF / GRIB 和画图：

\`\`\`bash
conda create -n atmos python=3.11
conda activate atmos
conda install -c conda-forge xarray netcdf4 cfgrib eccodes cartopy matplotlib pandas
\`\`\`

\`cfgrib\` 依赖 eccodes。若读取 GRIB 失败，先在同一环境里运行 \`python -m cfgrib selfcheck\`。不要混用系统 Python 和多个 conda 环境里的 eccodes。`,
    replies: [],
  },
  {
    board: "feedback",
    author: "suqing",
    title: "建议在问答帖模板里固定“已尝试的方法”一栏",
    tags: ["教程"],
    views: 41,
    body: `新人提问时常常只写“跑不出来”。如果发帖页能提示填写模式版本、区域、已尝试的参数和日志片段，回复的人会快很多。这是功能建议，不是投诉。`,
    replies: [
      {
        author: "zhangzhan",
        body: "已记下。发帖页会保留这些提示。若你还有具体字段建议，可以继续补在本帖。",
      },
    ],
  },
];

export async function seedIfEmpty() {
  await withDbTransaction(async () => {
    await query("select pg_advisory_xact_lock(7272742)");
    const existing = await query<{ n: string }>("select count(*)::text as n from boards");
    if (Number(existing[0]?.n ?? 0) > 0) return;
    await seedForum();
  });
}

async function seedForum() {

  for (const [index, board] of BOARDS.entries()) {
    await query(
      "insert into boards (slug, name, description, sort_order, staff_only, allow_solved) values ($1,$2,$3,$4,$5,$6)",
      [board.slug, board.name, board.description, index, board.staffOnly, board.allowSolved],
    );
  }

  for (const group of TAG_GROUPS) {
    for (const tag of group.tags) {
      await query("insert into tags (name, group_name) values ($1,$2)", [tag, group.group]);
    }
  }

  for (const member of MEMBERS) {
    await query(
      "insert into members (username, display_name, bio, role, trust_level) values ($1,$2,$3,$4,$5)",
      [member.username, member.display_name, member.bio, member.role, member.trust_level],
    );
  }

  await query("insert into site_settings (key, value) values ($1,$2), ($3,$4), ($5,$6), ($7,$8)", [
    "invite_required",
    "false",
    "first_post_review",
    "false",
    "first_post_review_count",
    "3",
    "site_notice",
    "Atmos",
  ]);

  const boards = await query<{ id: number; slug: string }>("select id, slug from boards");
  const members = await query<{ id: number; username: string }>("select id, username from members");
  const tags = await query<{ id: number; name: string }>("select id, name from tags");
  const boardId = Object.fromEntries(boards.map((b) => [b.slug, b.id]));
  const memberId = Object.fromEntries(members.map((m) => [m.username, m.id]));
  const tagId = Object.fromEntries(tags.map((t) => [t.name, t.id]));

  for (const topic of TOPICS) {
    const hoursAgo = 8 + TOPICS.indexOf(topic) * 7;
    const inserted = await query<{ id: number }>(
      `insert into topics (board_id, author_id, title, pinned, reply_count, view_count, created_at, last_reply_at)
       values ($1,$2,$3,$4,$5,$6, now() - ($7::int * interval '1 hour'), now() - ($8::int * interval '1 hour')) returning id`,
      [boardId[topic.board], memberId[topic.author], topic.title, Boolean(topic.pinned), topic.replies.length, topic.views, hoursAgo, Math.max(1, hoursAgo - topic.replies.length * 2)],
    );
    const topicId = inserted[0].id;
    const first = await query<{ id: number }>(
      "insert into posts (topic_id, author_id, body, is_first, created_at) values ($1,$2,$3,true, now() - ($4::int * interval '1 hour')) returning id",
      [topicId, memberId[topic.author], topic.body, hoursAgo],
    );
    for (const tag of topic.tags) {
      if (!ALL_TAGS.includes(tag) || !tagId[tag]) continue;
      await query("insert into topic_tags (topic_id, tag_id) values ($1,$2)", [topicId, tagId[tag]]);
    }
    const replyIds: number[] = [];
    for (const reply of topic.replies) {
      const row = await query<{ id: number }>(
        "insert into posts (topic_id, author_id, body, is_first, created_at) values ($1,$2,$3,false, now() - ($4::int * interval '1 hour')) returning id",
        [topicId, memberId[reply.author], reply.body, Math.max(1, hoursAgo - (replyIds.length + 1) * 2)],
      );
      replyIds.push(row[0].id);
    }
    if (topic.solvedReply !== undefined && replyIds[topic.solvedReply]) {
      await query("update topics set solved_post_id = $1 where id = $2", [replyIds[topic.solvedReply], topicId]);
    }
    void first;
  }
}
