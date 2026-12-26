# 朝闻晨报 — 新窗口无缝交接总档案（HANDOFF）

> 本文档供新聊天窗口的 AI 快速完整理解本项目现状。**严禁在此文档或仓库中写入任何真实 API Key**。

---

## 1. 项目基础信息
- **本地目录**：`F:\GoogleAntigravity工作区\custom-news-app\`
- **GitHub 仓库**：`https://github.com/Ymisex/morning-news`（建议设为 Private 私有）
- **线上正式域名**：`https://news.fumi.qzz.io`（Cloudflare Workers 静态资源直连部署 `wrangler.jsonc` → `./site`）
- **旧地址状态**：原 `ymisex.github.io/morning-news` 已停用，workflow 中已移除 GitHub Pages 部署步骤。
- **用户所在位置与时区**：美国旧金山（`America/Los_Angeles`），**所有日期、星期、周报判断与发布截止时间均按旧金山时间计算**。
- **用户背景**：非技术背景小白，沟通务必使用**简体中文**，英文报错与术语要顺便用大白话解释，需要用户操作时**一步一步指导**（尽量用中文版界面按钮名）。

## 2. 技术栈与运行机制
- **零第三方依赖纯 Node.js ESM**（GitHub Actions 用 Node 22，不需要 `npm install`）。
- **零音频存储**：网站仅存放纯文本 JSON / HTML + 一张压缩后的书源封面 `site/cover.jpg`（480×679，~71 KB）。
- **收听端**：开源 **「阅读」Legado 3.x**，导入 `https://news.fumi.qzz.io/legado-source.json`；**每天合成一整章**，使用用户本机的 **微软晓晓（`zh-CN-XiaoxiaoNeural`）** 朗读引擎实现从头听、暂停继续、点任意位置续听。
- **定时调度**：[.github/workflows/daily-news.yml](file:///F:/GoogleAntigravity工作区/custom-news-app/.github/workflows/daily-news.yml)
  - `cron: '30 13 * * *'`（UTC 13:30 = 旧金山夏令时 06:30 / 冬令时 05:30，全年稳稳赶在 08:00 前出稿）。
  - 手动触发支持 `force_weekday`（测试周六/周日）和 `rebuild_site_only`（**零费用**只刷新 `catalog.json` / `legado-source.json` / 章节 HTML）。
  - **重要**：自动提交 commit message 不可加 `[skip ci]`，否则 Cloudflare Workers 不会触发自动部署。

## 3. GitHub Secrets（只列变量名）
- `OPENROUTER_API_KEY`：必填，用于调用非中国厂商模型精写播报稿与总主编串联。
- `TAVILY_API_KEY`：已配置，免费 1,000 次/月（免绑卡），用于实时新闻鲜活搜索。
- `EXA_API_KEY`：已配置，免费 \$10/月（免绑卡），用于语义发现（深度与未知领域）。
- `GEMINI_API_KEY`：已配置（免费档 `google_search` 配额目前易触发 429，脚本遇 429/403/404 会在本轮自动短路跳过，不影响运行）。

## 4. 模型与信源硬性红线
1. **模型中立性**：默认主采编与总主编模型均为 **`anthropic/claude-haiku-5.5`**（备选 **`google/gemini-2.5-flash-lite`**）。**严禁**使用 DeepSeek、Qwen、GLM、Kimi、MiniMax 等受中国审查影响的模型。
2. **信源背景红线**：已排除阿里系 `南华早报 SCMP`、停更的 `歪脑`、假冒赌博号 `whyyoutouzhele_rss` 以及停更旧电报频道；提示词中严禁引用中共官媒作为唯一结论，也严禁引用大纪元、新唐人、希望之声、看中国、阿波罗网等法轮功系媒体。
3. **旧金山海外视角**：严禁在文稿中使用「我国」「国内」「咱们」「我方」「有关部门」「全国人民」「我省」「本市」等中国境内本位称呼；提及中国统一称「中国」或「中国大陆」。
4. **直面尖锐事实**：涉及中国大陆民生疾苦、讨薪罢工、强征强拆、司法不公、医保教育断层、审查封禁等真实报道，必须据实呈现尖锐细节与各方反差，严禁粉饰太平。
5. **微软晓晓硬格式**：简体纯文本、单段内无换行、段间**严格仅用单个 `\n`（零空行）**、严禁 `* # - [] () / |`、网址、停顿标签、表情、英文缩写、`undefined`/`null`/`NaN`；数字/小数/百分比/基点/美元/日期全转中文口语读法；单句 15~30 汉字。
6. **防缩水与防漏热点**：免费 RSS 优先 → Tavily/Exa 免费鲜活搜索 → 必要时兜底 OpenRouter 联网搜 → **`<<<ITEM>>>` 抗崩纯文本分隔块协议写稿**（避免长 JSON 漏逗号崩溃）→ 代码硬红线验收 + 最多 2 轮定向补写（优先复用已有素材不重复花搜索费）→ 独立漏网热点复核官 → 总主编 `<<<OPENING>>>`/`<<<TRANSITION:...>>>`/`<<<CLOSING>>>` 统一串联 → `xiaoxiaoSanitizer.mjs` 清洗 → 7 天跨天去重记忆 `site/data/history_events.json` → 网页端出稿体检卡（不污染「阅读」正文）。

## 5. 全部 8 个板块与排期
- **每日固定 6 个板块**：
  1. `global-politics`：全球政经与地缘（目标 20~25 条，底线 ≥18 条）
  2. `global-finance`：全球金融与财经（精简 8~12 条，底线 ≥8 条，必含上证/恒生/人民币/央行宏观/头部企业）
  3. `asia-pacific`：亚太与海外华语（目标 12~18 条，底线 ≥11 条，**固定留出 2 个位置给海外华人生活与离散议题**）
  4. `china-mainland`：中国大陆突发与社会热点（目标 12~15 条，底线 ≥11 条；直连**雪花新闻两条实时 RSS** + RFA 普通话 + 维权网 + HKFP + CDT/404 文库 + 中国人权 + 联合早报 + 国内热榜民生疾苦；**同类零碎事件合并总结成一条**）
  5. `ai-industry`：人工智能产业（目标 15~20 条，底线 ≥13 条；覆盖新闻/评测基准/开源工具/算力政策）
  6. `serendipity`（压轴）：未知领域与破茧视野（**严格 3 条**，24 个冷门跨学科领域按旧金山日期每日轮换，**硬性禁止体育**）
- **周末特别单元**：
  - **周六**：`science-weekly`（全球前沿科学突破周报，底线 ≥10 项）
  - **周日**：`acg-weekly`（中日韩美二次元产业周报，底线 ≥12 条，4 大板块 × 中日韩美全覆盖）+ `chinese-deep-weekly`（本周华语深度与被删档案精选，4~6 篇）

## 6. 核心文件索引
- `config/settings.json`：节目名、域名 `https://news.fumi.qzz.io`、模型、时区、质检阈值。
- `config/sections.mjs`：全部 8 个板块采编规则、硬红线、禁用词与 24 个破茧轮换领域。
- `config/feeds.mjs`：实测 `HTTP 200` 活源清单（均已核验无中共/无法轮功背景）。
- `scripts/generate_daily.mjs`：采编主流水线与 `--demo` 样刊模式。
- `scripts/build_site.mjs`：生成 `site/data/catalog.json`、`site/legado-source.json`（含 `coverUrl`）与独立章节页 HTML。
- `scripts/utils/`：`time.mjs`、`rssFetcher.mjs`、`freeSearch.mjs`、`geminiSearch.mjs`、`openrouter.mjs`、`qualityGate.mjs`、`xiaoxiaoSanitizer.mjs`。
- `site/`：`index.html`（默认深色护眼，可选浅色纸感）、`style.css`、`app.js`、`cover.jpg`（480×679）。
- `wrangler.jsonc`：Cloudflare Workers 静态资源部署配置。

## 7. 已知待观察点（供后续微调）
- `site/data/issues/2026-12-25.json` 线上版本曾跑出 101 条 / 16104 字，后续已通过限制上限与优化补写规则收紧至更耐听的 60~70 条。
- 周日播放顺序目前为 `... → acg-weekly → chinese-deep-weekly → serendipity`，如需把深度放二次元前面，调整 `config/sections.mjs` 中两者先后即可。
- X（推特）上的「昨天 `@YesterdayBigcat`」因官方关闭免费抓取、归档站 `yesterdayprotests.com` 带盾未绕过，当前以雪花新闻实时 RSS 与联网检索词补充。

## 8. 基于本项目开「新项目」的推荐做法
在新窗口直接说清需求，并让 AI：
1. 先读取 `F:\GoogleAntigravity工作区\custom-news-app\HANDOFF.md`；
2. 把需要复用的骨架复制到**新独立文件夹**（例如 `F:\GoogleAntigravity工作区\<新项目名>\`），**绝不修改 `custom-news-app\` 里的任何文件**；
3. 为新项目建独立 GitHub 仓库、独立二级域名和独立 Secrets，彻底物理隔离。
