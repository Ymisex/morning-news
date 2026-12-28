import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const SITE_DIR = path.join(ROOT_DIR, 'site');
const DATA_DIR = path.join(SITE_DIR, 'data');
const ISSUES_DIR = path.join(DATA_DIR, 'issues');
const CHAPTERS_DIR = path.join(SITE_DIR, 'chapters');
const SETTINGS_PATH = path.join(ROOT_DIR, 'config', 'settings.json');

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildLegadoSource(settings, baseUrl) {
  const cleanBase = (baseUrl || '').replace(/\/+$/, '');
  const sourceUrl = cleanBase || 'https://你的用户名.github.io/仓库名';
  const escapedOrigin = sourceUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const catalogUrl = `${sourceUrl}/data/catalog.json`;
  return [
    {
      bookSourceName: `${settings.showName}（每日AI播报）`,
      bookSourceGroup: '每日新闻,微软晓晓',
      bookSourceUrl: sourceUrl,
      bookSourceType: 0,
      bookUrlPattern: `${escapedOrigin}/data/catalog\\.json.*`,
      bookSourceComment:
        '专为开源阅读 Legado 3.x + 微软晓晓朗读设计的纯文字每日新闻书源。零音频存储、单换行无空行、段段顺滑。',
      enabled: true,
      enabledExplore: true,
      weight: 100,
      customOrder: 0,
      exploreUrl: `${settings.showName}::${catalogUrl}`,
      searchUrl: catalogUrl,
      ruleSearch: {
        bookList: '$.books',
        name: '$.name',
        author: '$.author',
        kind: '$.kind',
        intro: '$.intro',
        coverUrl: '$.coverUrl',
        lastChapter: '$.latestChapterTitle',
        wordCount: '$.wordCount',
        bookUrl: '$.bookUrl',
      },
      ruleExplore: {
        bookList: '$.books',
        name: '$.name',
        author: '$.author',
        kind: '$.kind',
        intro: '$.intro',
        coverUrl: '$.coverUrl',
        lastChapter: '$.latestChapterTitle',
        wordCount: '$.wordCount',
        bookUrl: '$.bookUrl',
      },
      ruleBookInfo: {
        name: '$.books[0].name',
        author: '$.books[0].author',
        kind: '$.books[0].kind',
        intro: '$.books[0].intro',
        coverUrl: '$.books[0].coverUrl',
        lastChapter: '$.books[0].latestChapterTitle',
        wordCount: '$.books[0].wordCount',
        tocUrl: '$.books[0].tocUrl',
      },
      ruleToc: {
        chapterList: '$.chapters',
        chapterName: '$.title',
        chapterUrl: '$.url',
        updateTime: '$.date',
      },
      ruleContent: {
        content: '$.content',
      },
    },
  ];
}

function buildChapterHtml(issue, settings) {
  const paragraphs = String(issue.content || '')
    .split('\n')
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join('\n');

  return `<!doctype html>
<html lang="zh-CN" data-theme="dark">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(issue.chapterTitle)} - ${escapeHtml(settings.showName)}</title>
  <link rel="stylesheet" href="../style.css" />
</head>
<body>
  <main class="chapter-page">
    <a class="back-link" href="../index.html?date=${encodeURIComponent(issue.date)}">← 返回 ${escapeHtml(settings.showName)} 首页与体检卡</a>
    <h1>${escapeHtml(issue.chapterTitle)}</h1>
    <p class="chapter-meta">${escapeHtml(issue.weekdayZh)} · 共 ${issue.qa?.totalItems ?? 0} 条 · 约 ${issue.qa?.totalChars ?? 0} 字 · 预计晓晓朗读 ${issue.qa?.estimatedMinutes ?? 0} 分钟${issue.isDemo ? ' · 演示样刊' : ''}</p>
    <article class="narration-text">
      ${paragraphs}
    </article>
  </main>
</body>
</html>
`;
}

function buildRssXml(issues, settings, baseUrl) {
  const linkBase = (baseUrl || 'https://news.fumi.qzz.io').replace(/\/+$/, '');
  const itemsXml = issues
    .slice()
    .reverse()
    .slice(0, 30)
    .map((issue) => {
      const link = `${linkBase}/chapters/${issue.date}.html`;
      const pubDate = new Date(issue.generatedAt || `${issue.date}T13:30:00Z`).toUTCString();
      const bodyHtml = String(issue.content || '')
        .split('\n')
        .filter(Boolean)
        .map((p) => `<p>${escapeHtml(p)}</p>`)
        .join('');
      return `    <item>
      <title>${escapeHtml(issue.chapterTitle)}</title>
      <link>${escapeHtml(link)}</link>
      <guid isPermaLink="true">${escapeHtml(link)}</guid>
      <pubDate>${escapeHtml(pubDate)}</pubDate>
      <description><![CDATA[${bodyHtml}]]></description>
    </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeHtml(settings.showName)}</title>
    <link>${escapeHtml(linkBase)}</link>
    <description>${escapeHtml(settings.bookDescription)}</description>
    <language>zh-CN</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${itemsXml}
  </channel>
</rss>
`;
}

export async function rebuildSiteArtifacts(explicitBaseUrl) {
  const settings = JSON.parse(await fs.readFile(SETTINGS_PATH, 'utf8'));
  const baseUrl = (explicitBaseUrl || process.env.SITE_BASE_URL || settings.siteBaseUrl || '').replace(/\/+$/, '');
  const linkBase = baseUrl || '.';

  await fs.mkdir(ISSUES_DIR, { recursive: true });
  await fs.mkdir(CHAPTERS_DIR, { recursive: true });
  await fs.writeFile(path.join(SITE_DIR, '.nojekyll'), '', 'utf8');

  const files = (await fs.readdir(ISSUES_DIR)).filter((f) => f.endsWith('.json')).sort();
  const maxIssues = Number(settings.display?.maxIssuesInCatalog || 90);
  const issues = [];

  for (const file of files.slice(-maxIssues)) {
    const raw = await fs.readFile(path.join(ISSUES_DIR, file), 'utf8');
    const issue = JSON.parse(raw);
    issues.push(issue);
    await fs.writeFile(path.join(CHAPTERS_DIR, `${issue.date}.html`), buildChapterHtml(issue, settings), 'utf8');
  }

  const latest = issues[issues.length - 1] || null;
  const catalogUrl = `${linkBase}/data/catalog.json`;
  const totalWords = issues.reduce((sum, item) => sum + (item.qa?.totalChars || 0), 0);

  // Positive chronological order so Legado appends each day as a new chapter
  const chapters = issues.map((issue) => ({
    date: issue.date,
    weekdayZh: issue.weekdayZh,
    title: issue.chapterTitle,
    url: `${linkBase}/data/issues/${issue.date}.json`,
    htmlUrl: `${linkBase}/chapters/${issue.date}.html`,
    isDemo: Boolean(issue.isDemo),
    totalItems: issue.qa?.totalItems ?? 0,
    totalChars: issue.qa?.totalChars ?? 0,
    estimatedMinutes: issue.qa?.estimatedMinutes ?? 0,
    allPassed: Boolean(issue.qa?.allPassed),
  }));

  const catalog = {
    updatedAt: new Date().toISOString(),
    timezone: settings.timezone,
    siteBaseUrl: baseUrl,
    showName: settings.showName,
    books: [
      {
        name: settings.showName,
        author: settings.bookAuthor,
        kind: '每日新闻,AI简报,晓晓听书',
        intro: settings.bookDescription,
        coverUrl: `${linkBase}/cover.jpg`,
        latestChapterTitle: latest ? latest.chapterTitle : '暂无章节',
        wordCount: `${Math.round(totalWords / 100) / 100}万字`,
        bookUrl: catalogUrl,
        tocUrl: catalogUrl,
      },
    ],
    chapters,
  };

  await fs.writeFile(path.join(DATA_DIR, 'catalog.json'), JSON.stringify(catalog, null, 2), 'utf8');
  await fs.writeFile(path.join(SITE_DIR, 'rss.xml'), buildRssXml(issues, settings, baseUrl), 'utf8');
  await fs.writeFile(
    path.join(SITE_DIR, 'legado-source.json'),
    JSON.stringify(buildLegadoSource(settings, baseUrl), null, 2),
    'utf8'
  );

  return { catalog, issueCount: issues.length, latest };
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  const result = await rebuildSiteArtifacts();
  console.log(`静态目录与「阅读」书源已更新：共 ${result.issueCount} 期章节。`);
}
