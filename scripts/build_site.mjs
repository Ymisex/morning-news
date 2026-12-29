import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SECTIONS } from '../config/sections.mjs';
import { joinForXiaoxiao } from './utils/xiaoxiaoSanitizer.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const SITE_DIR = path.join(ROOT_DIR, 'site');
const DATA_DIR = path.join(SITE_DIR, 'data');
const ISSUES_DIR = path.join(DATA_DIR, 'issues');
const SOURCES_DIR = path.join(SITE_DIR, 'sources');
const RSS_DIR = path.join(SITE_DIR, 'rss');
const SECTION_DATA_DIR = path.join(DATA_DIR, 'sections');
const CHAPTERS_DIR = path.join(SITE_DIR, 'chapters');
const ARCHIVE_ISSUES_DIR = path.join(ROOT_DIR, 'archive', 'issues');
const SETTINGS_PATH = path.join(ROOT_DIR, 'config', 'settings.json');

const SCHEDULE_LABELS = {
  daily: '每日',
  saturday: '每周六',
  sunday: '每周日',
};

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeRegExp(str = '') {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildLegadoSource({ bookName, group, sourceUrl, catalogUrl, comment }) {
  const cleanBase = (sourceUrl || '').replace(/\/+$/, '') || 'https://news.fumi.qzz.io';
  const pattern = `${escapeRegExp(catalogUrl)}.*`;
  return [
    {
      bookSourceName: bookName,
      bookSourceGroup: group,
      bookSourceUrl: cleanBase,
      bookSourceType: 0,
      bookUrlPattern: pattern,
      bookSourceComment: comment,
      enabled: true,
      enabledExplore: true,
      weight: 100,
      customOrder: 0,
      exploreUrl: `${bookName}::${catalogUrl}`,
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

function extractIssueHighlights(issue, limit = 4) {
  const picks = [];
  const seen = new Set();
  const sections = issue.sections || [];
  // Pass 1: one top deep/first item per section for broad overview
  for (const sec of sections) {
    const items = sec.items || [];
    const chosen = items.find((it) => it.tier === 'deep' && it.titleKey) || items.find((it) => it.titleKey);
    if (!chosen) continue;
    const key = String(chosen.titleKey).trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    picks.push(key);
    if (picks.length >= limit) return picks;
  }
  // Pass 2: fill remaining slots
  for (const sec of sections) {
    for (const it of sec.items || []) {
      const key = String(it.titleKey || '').trim();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      picks.push(key);
      if (picks.length >= limit) return picks;
    }
  }
  return picks;
}

function buildChapterHtml(issue, settings, linkBase, ogImageUrl) {
  const paragraphs = String(issue.content || '')
    .split('\n')
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join('\n');

  const highlights = extractIssueHighlights(issue, 4);
  const pageUrl = `${linkBase}/chapters/${issue.date}.html`;
  const metaSummary = `${issue.weekdayZh} · 共 ${issue.qa?.totalItems ?? 0} 条 · 预计收听 ${issue.qa?.estimatedMinutes ?? 0} 分钟`;
  const ogDesc = highlights.length
    ? `${metaSummary}｜重点：${highlights.join('；')}`
    : `${metaSummary}｜不站队、不洗地、不灌水。每天一份给全球华人的清醒新闻简报。`;
  const highlightListHtml = highlights.length
    ? `<section class="chapter-highlights" aria-label="今日重点"><h2>今日重点速览</h2><ul>${highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul></section>`
    : '';

  return `<!doctype html>
<html lang="zh-CN" data-theme="dark">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(issue.chapterTitle)} - ${escapeHtml(settings.showName)}</title>
  <meta name="description" content="${escapeHtml(ogDesc)}" />
  <link rel="icon" type="image/png" href="../favicon.png" />
  <link rel="apple-touch-icon" href="../apple-touch-icon.png" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="${escapeHtml(settings.showName)}" />
  <meta property="og:url" content="${escapeHtml(pageUrl)}" />
  <meta property="og:title" content="${escapeHtml(issue.chapterTitle)}" />
  <meta property="og:description" content="${escapeHtml(ogDesc)}" />
  <meta property="og:image" content="${escapeHtml(ogImageUrl)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(issue.chapterTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(ogDesc)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />
  <link rel="stylesheet" href="../style.css" />
</head>
<body>
  <main class="chapter-page">
    <a class="back-link" href="../index.html?date=${encodeURIComponent(issue.date)}">← 返回 ${escapeHtml(settings.showName)} 首页</a>
    <h1>${escapeHtml(issue.chapterTitle)}</h1>
    <p class="chapter-meta">${escapeHtml(issue.weekdayZh)} · 共 ${issue.qa?.totalItems ?? 0} 条 · 约 ${issue.qa?.totalChars ?? 0} 字 · 预计收听 ${issue.qa?.estimatedMinutes ?? 0} 分钟${issue.isDemo ? ' · 演示样刊' : ''}</p>
    ${highlightListHtml}
    <article class="narration-text">
      ${paragraphs}
    </article>
  </main>
</body>
</html>
`;
}

function buildRssXml({ title, link, description, imageUrl = '', items }) {
  const itemsXml = items
    .slice()
    .reverse()
    .slice(0, 30)
    .map((entry) => {
      const bodyHtml = String(entry.content || '')
        .split('\n')
        .filter(Boolean)
        .map((p) => `<p>${escapeHtml(p)}</p>`)
        .join('');
      return `    <item>
      <title>${escapeHtml(entry.title)}</title>
      <link>${escapeHtml(entry.link)}</link>
      <guid isPermaLink="true">${escapeHtml(entry.guid || entry.link)}</guid>
      <pubDate>${escapeHtml(entry.pubDate)}</pubDate>
      <description><![CDATA[${bodyHtml}]]></description>
    </item>`;
    })
    .join('\n');

  const imageXml = imageUrl
    ? `    <image>\n      <url>${escapeHtml(imageUrl)}</url>\n      <title>${escapeHtml(title)}</title>\n      <link>${escapeHtml(link)}</link>\n    </image>\n`
    : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeHtml(title)}</title>
    <link>${escapeHtml(link)}</link>
    <description>${escapeHtml(description)}</description>
    <language>zh-CN</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${imageXml}${itemsXml}
  </channel>
</rss>
`;
}

function buildSectionNarration(issue, sec, sectionMeta) {
  const rawParagraphs = [];
  rawParagraphs.push(
    `${issue.displayDate}，${issue.weekdayZh}。欢迎收听${sectionMeta.name}专栏，今天共为你整理了${sec.items.length}条内容。`
  );
  if (sec.transition) rawParagraphs.push(sec.transition);
  for (const item of sec.items) {
    if (item.text) rawParagraphs.push(item.text);
  }
  rawParagraphs.push(`以上就是本期${sectionMeta.name}的全部内容，感谢收听。`);
  return joinForXiaoxiao(rawParagraphs).fullText;
}

export async function rebuildSiteArtifacts(explicitBaseUrl) {
  const settings = JSON.parse(await fs.readFile(SETTINGS_PATH, 'utf8'));
  const baseUrl = (explicitBaseUrl || process.env.SITE_BASE_URL || settings.siteBaseUrl || '').replace(/\/+$/, '');
  const linkBase = baseUrl || '.';
  const coverUrl = `${linkBase}/cover.jpg`;
  const ogShareUrl = `${linkBase}/og-share.jpg`;

  await fs.mkdir(ISSUES_DIR, { recursive: true });
  await fs.mkdir(CHAPTERS_DIR, { recursive: true });
  await fs.mkdir(SOURCES_DIR, { recursive: true });
  await fs.mkdir(RSS_DIR, { recursive: true });
  await fs.mkdir(SECTION_DATA_DIR, { recursive: true });
  await fs.mkdir(ARCHIVE_ISSUES_DIR, { recursive: true });
  await fs.writeFile(path.join(SITE_DIR, '.nojekyll'), '', 'utf8');

  // Step 0: Permanently back up every real issue JSON into ./archive/issues/ (outside ./site)
  // before rotating anything older than maxDaysOnSite from ./site/.
  const allIssueFiles = (await fs.readdir(ISSUES_DIR)).filter((f) => f.endsWith('.json')).sort();
  for (const file of allIssueFiles) {
    const srcPath = path.join(ISSUES_DIR, file);
    const dstPath = path.join(ARCHIVE_ISSUES_DIR, file);
    try {
      const parsed = JSON.parse(await fs.readFile(srcPath, 'utf8'));
      if (!parsed || parsed.isDemo) continue;
      await fs.copyFile(srcPath, dstPath);
    } catch {
      // Skip malformed JSON during backup
    }
  }

  // Safely prune files older than maxDaysOnSite ONLY after verifying permanent backup exists
  const maxDaysOnSite = Number(settings.display?.maxDaysOnSite || 180);
  const cutoffDate = new Date(Date.now() - maxDaysOnSite * 86400 * 1000).toISOString().slice(0, 10);
  let prunedCount = 0;
  for (const file of allIssueFiles) {
    const fileDate = file.replace(/\.json$/, '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fileDate) || fileDate >= cutoffDate) continue;
    const backupPath = path.join(ARCHIVE_ISSUES_DIR, file);
    try {
      await fs.access(backupPath);
      await fs.rm(path.join(ISSUES_DIR, file), { force: true });
      await fs.rm(path.join(CHAPTERS_DIR, `${fileDate}.html`), { force: true });
      for (const sectionMeta of SECTIONS) {
        await fs.rm(path.join(SECTION_DATA_DIR, sectionMeta.id, 'issues', file), { force: true });
      }
      prunedCount += 1;
    } catch {
      // Never delete if permanent backup cannot be confirmed
    }
  }
  if (prunedCount > 0) {
    console.log(`[存档轮换] 已将 ${prunedCount} 期早于 ${cutoffDate} 的网页文件从 ./site 移出，完整备份保留在 ./archive/issues/`);
  }

  const files = (await fs.readdir(ISSUES_DIR)).filter((f) => f.endsWith('.json')).sort();
  const maxIssues = Number(settings.display?.maxIssuesInCatalog || 90);
  const issues = [];

  for (const file of files.slice(-maxIssues)) {
    const raw = await fs.readFile(path.join(ISSUES_DIR, file), 'utf8');
    const issue = JSON.parse(raw);
    issues.push(issue);
    await fs.writeFile(path.join(CHAPTERS_DIR, `${issue.date}.html`), buildChapterHtml(issue, settings, linkBase, ogShareUrl), 'utf8');
  }

  // 1) Full-edition catalog, Legado source & RSS
  const latest = issues[issues.length - 1] || null;
  const catalogUrl = `${linkBase}/data/catalog.json`;
  const totalWords = issues.reduce((sum, item) => sum + (item.qa?.totalChars || 0), 0);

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
        kind: '每日新闻,全球简报,独立媒体',
        intro: settings.bookDescription,
        coverUrl,
        latestChapterTitle: latest ? latest.chapterTitle : '暂无章节',
        wordCount: `${Math.round(totalWords / 100) / 100}万字`,
        bookUrl: catalogUrl,
        tocUrl: catalogUrl,
      },
    ],
    chapters,
  };

  await fs.writeFile(path.join(DATA_DIR, 'catalog.json'), JSON.stringify(catalog, null, 2), 'utf8');
  await fs.writeFile(
    path.join(SITE_DIR, 'legado-source.json'),
    JSON.stringify(
      buildLegadoSource({
        bookName: `${settings.showName}（全集每日播报）`,
        group: '每日新闻',
        sourceUrl: baseUrl,
        catalogUrl,
        comment: '面向全球华人的每日新闻全集订阅源。',
      }),
      null,
      2
    ),
    'utf8'
  );
  await fs.writeFile(
    path.join(SITE_DIR, 'rss.xml'),
    buildRssXml({
      title: settings.showName,
      link: linkBase,
      description: settings.bookDescription,
      imageUrl: coverUrl,
      items: issues.map((issue) => ({
        title: issue.chapterTitle,
        link: `${linkBase}/chapters/${issue.date}.html`,
        pubDate: new Date(issue.generatedAt || `${issue.date}T13:30:00Z`).toUTCString(),
        content: issue.content,
      })),
    }),
    'utf8'
  );

  // 2) Per-section standalone catalogs, chapters, Legado sources & RSS feeds ($0 extra AI cost)
  const sectionsIndex = [];
  for (const sectionMeta of SECTIONS) {
    const secDir = path.join(SECTION_DATA_DIR, sectionMeta.id);
    const secIssuesDir = path.join(secDir, 'issues');
    await fs.mkdir(secIssuesDir, { recursive: true });

    const secChapters = [];
    const secRssItems = [];
    let secTotalChars = 0;

    for (const issue of issues) {
      const found = (issue.sections || []).find((s) => s.id === sectionMeta.id);
      if (!found || !Array.isArray(found.items) || found.items.length === 0) continue;

      const narration = buildSectionNarration(issue, found, sectionMeta);
      const secChars = narration.replace(/\n/g, '').length;
      secTotalChars += secChars;
      const chapterTitle = `${issue.displayDate} ${sectionMeta.name}`;
      const issueUrl = `${linkBase}/data/sections/${sectionMeta.id}/issues/${issue.date}.json`;

      await fs.writeFile(
        path.join(secIssuesDir, `${issue.date}.json`),
        JSON.stringify(
          {
            date: issue.date,
            sectionId: sectionMeta.id,
            sectionName: sectionMeta.name,
            chapterTitle,
            itemCount: found.items.length,
            charCount: secChars,
            content: narration,
          },
          null,
          2
        ),
        'utf8'
      );

      secChapters.push({
        date: issue.date,
        weekdayZh: issue.weekdayZh,
        title: chapterTitle,
        url: issueUrl,
        itemCount: found.items.length,
        totalChars: secChars,
      });

      secRssItems.push({
        title: chapterTitle,
        link: `${linkBase}/chapters/${issue.date}.html`,
        guid: issueUrl,
        pubDate: new Date(issue.generatedAt || `${issue.date}T13:30:00Z`).toUTCString(),
        content: narration,
      });
    }

    const secCatalogUrl = `${linkBase}/data/sections/${sectionMeta.id}/catalog.json`;
    const secSourceUrl = `${linkBase}/sources/${sectionMeta.id}.json`;
    const secRssUrl = `${linkBase}/rss/${sectionMeta.id}.xml`;
    const secBookName = `${settings.showName}·${sectionMeta.name}`;
    const secLatest = secChapters[secChapters.length - 1] || null;
    const scheduleLabel = SCHEDULE_LABELS[sectionMeta.schedule] || '每日';

    await fs.writeFile(
      path.join(secDir, 'catalog.json'),
      JSON.stringify(
        {
          updatedAt: new Date().toISOString(),
          sectionId: sectionMeta.id,
          sectionName: sectionMeta.name,
          schedule: sectionMeta.schedule,
          scheduleLabel,
          books: [
            {
              name: secBookName,
              author: settings.bookAuthor,
              kind: `单板块订阅,${scheduleLabel},${sectionMeta.name}`,
              intro: `${settings.showName}「${sectionMeta.name}」独立专栏（${scheduleLabel}更新）。信源：${sectionMeta.sources}`,
              coverUrl,
              latestChapterTitle: secLatest ? secLatest.title : `等待下一个${scheduleLabel}更新`,
              wordCount: `${Math.round(secTotalChars / 100) / 100}万字`,
              bookUrl: secCatalogUrl,
              tocUrl: secCatalogUrl,
            },
          ],
          chapters: secChapters,
        },
        null,
        2
      ),
      'utf8'
    );

    await fs.writeFile(
      path.join(SOURCES_DIR, `${sectionMeta.id}.json`),
      JSON.stringify(
        buildLegadoSource({
          bookName: secBookName,
          group: '朝闻晨报-单板块',
          sourceUrl: baseUrl,
          catalogUrl: secCatalogUrl,
          comment: `「${sectionMeta.name}」独立订阅书源（${scheduleLabel}更新）。`,
        }),
        null,
        2
      ),
      'utf8'
    );

    await fs.writeFile(
      path.join(RSS_DIR, `${sectionMeta.id}.xml`),
      buildRssXml({
        title: secBookName,
        link: `${linkBase}/index.html`,
        description: `${settings.showName}「${sectionMeta.name}」独立专栏（${scheduleLabel}更新）`,
        imageUrl: coverUrl,
        items: secRssItems,
      }),
      'utf8'
    );

    sectionsIndex.push({
      id: sectionMeta.id,
      name: sectionMeta.name,
      schedule: sectionMeta.schedule,
      scheduleLabel,
      chapterCount: secChapters.length,
      sourcePath: `./sources/${sectionMeta.id}.json`,
      catalogPath: `./data/sections/${sectionMeta.id}/catalog.json`,
      rssPath: `./rss/${sectionMeta.id}.xml`,
      sourceUrl: secSourceUrl,
      catalogUrl: secCatalogUrl,
      rssUrl: secRssUrl,
    });
  }

  await fs.writeFile(
    path.join(DATA_DIR, 'sections-index.json'),
    JSON.stringify({ updatedAt: new Date().toISOString(), sections: sectionsIndex }, null, 2),
    'utf8'
  );

  // 3) Lightweight client-side keyword search index across cataloged issues
  const searchItems = [];
  for (const issue of issues.slice().reverse()) {
    for (const sec of issue.sections || []) {
      for (const it of sec.items || []) {
        searchItems.push({
          date: issue.date,
          displayDate: issue.displayDate,
          sectionId: sec.id,
          sectionName: sec.name,
          titleKey: String(it.titleKey || '').trim(),
          excerpt: String(it.text || '').slice(0, 120),
        });
      }
    }
  }
  await fs.writeFile(
    path.join(DATA_DIR, 'search-index.json'),
    JSON.stringify({ updatedAt: new Date().toISOString(), items: searchItems }),
    'utf8'
  );

  return { catalog, issueCount: issues.length, sectionCount: sectionsIndex.length, latest };
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  const result = await rebuildSiteArtifacts();
  console.log(`静态目录、全集与 ${result.sectionCount} 个独立板块书源/RSS 已更新：共 ${result.issueCount} 期。`);
}
