import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SECTION_FEEDS } from '../config/feeds.mjs';
import { SECTIONS, getSectionsForWeekday, pickDailySerendipityDomains } from '../config/sections.mjs';
import { rebuildSiteArtifacts } from './build_site.mjs';
import { deduplicateDraftItems, filterSourcePoolByHistory } from './utils/dedupe.mjs';
import { formatSearchDigest, runFreeWebQueries } from './utils/freeSearch.mjs';
import { searchWithGeminiGrounding } from './utils/geminiSearch.mjs';
import {
  callOpenRouter,
  extractJsonObject,
  parseDraftItems,
  parseRadarCandidates,
} from './utils/openrouter.mjs';
import { buildSupplementPrompt, evaluateSectionQuality } from './utils/qualityGate.mjs';
import { fetchSectionRss, formatRssDigest } from './utils/rssFetcher.mjs';
import { getLocalDateInfo, subtractDaysIso } from './utils/time.mjs';
import { joinForXiaoxiao } from './utils/xiaoxiaoSanitizer.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const SECTIONS_BY_ID = new Map(SECTIONS.map((s) => [s.id, s]));
const SITE_DIR = path.join(ROOT_DIR, 'site');
const DATA_DIR = path.join(SITE_DIR, 'data');
const ISSUES_DIR = path.join(DATA_DIR, 'issues');
const HISTORY_PATH = path.join(DATA_DIR, 'history_events.json');
const SETTINGS_PATH = path.join(ROOT_DIR, 'config', 'settings.json');

const IS_DEMO = process.argv.includes('--demo');

async function loadHistory(cutoffIso, todayIso) {
  const byKey = new Map();
  const pushEvent = (e) => {
    const titleKey = String(e?.titleKey || '').trim();
    const date = String(e?.date || '').trim();
    if (!titleKey || !date || date < cutoffIso || date === todayIso) return;
    const dedupeKey = `${date}::${titleKey}`;
    if (!byKey.has(dedupeKey)) {
      byKey.set(dedupeKey, {
        date,
        sectionId: e.sectionId || '',
        titleKey,
        snippet: String(e.snippet || '').slice(0, 80),
      });
    }
  };

  try {
    const raw = await fs.readFile(HISTORY_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    for (const e of Array.isArray(parsed.events) ? parsed.events : []) {
      pushEvent(e);
    }
  } catch {
    // Missing history file is fine; fallback to scanning issue JSONs below
  }

  // Always backfill from actual recent issue JSON files so nothing from yesterday can ever slip through
  try {
    const files = (await fs.readdir(ISSUES_DIR)).filter((f) => f.endsWith('.json')).sort().reverse();
    for (const file of files) {
      const dateStr = file.replace(/\.json$/, '');
      if (dateStr < cutoffIso || dateStr === todayIso) continue;
      const issue = JSON.parse(await fs.readFile(path.join(ISSUES_DIR, file), 'utf8'));
      if (issue?.isDemo) continue;
      for (const sec of issue.sections || []) {
        for (const item of sec.items || []) {
          pushEvent({
            date: issue.date || dateStr,
            sectionId: sec.id || '',
            titleKey: item.titleKey || '',
            snippet: item.text || '',
          });
        }
      }
    }
  } catch {
    // ignore scan errors
  }

  // Sort newest first so yesterday's events always appear at the top of the prompt
  return [...byKey.values()].sort((a, b) => b.date.localeCompare(a.date));
}

async function saveHistory(events) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(
    HISTORY_PATH,
    JSON.stringify({ updatedAt: new Date().toISOString(), events: events.slice(-800) }, null, 2),
    'utf8'
  );
}

function buildSectionSystemPrompt(dateInfo, section) {
  return [
    `你是「朝闻晨报」的资深独立新闻编辑，负责「${section.name}」板块。`,
    `当前基准时间是美西时间${dateInfo.spokenDate}，${dateInfo.weekdayZh}，本地时刻约${dateInfo.displayTime}。检索范围严格限定为${section.timeRangeLabel}。`,
    '',
    '【海外听众视角与客观立场红线（必须严格执行）】',
    '1. 你的听众主要在海外（美西时间基准），请以独立、平视、克制而锐利的海外中文新闻媒体视角进行播报。',
    '2. 严禁使用中国境内本位称呼：禁止说“我国”“国内”“咱们”“我方”“有关部门”“全国人民”“我省”“本市”；提及中国时统一称“中国”或“中国大陆”，提及美国时称“美国”，提及官方机构时称“中国官方”“当地政府”“当地公安”或“监管部门”。',
    '3. 直面事实与矛盾，严禁自我审查或中共宣传口吻：涉及中国大陆的民生疾苦、劳资冲突、集体维权、抗议、医保教育断层、不公执法、审查封禁等真实报道，必须采用「雪花新闻」（李老师不是你老师团队）那样冷峻、克制、平实的白描语气，直接讲清时间、地点、现场视频细节、当事人诉求和官方沉默/敷衍/打压的反差。严禁出现“请大家以官方发布为准”“理性看待网传信息”“基本生活保障持续到位”“正能量”“板房前升起炊烟”这类官媒赞歌或维稳腔；若某条网传消息暂无独立第三方核实，客观表述为“截至目前尚未见到独立核实，官方也未给出完整通报”。',
    '4. 信源中立性红线：严禁引用大纪元、新唐人、希望之声、看中国、阿波罗网等法轮功背景媒体；也严禁引用新华社、人民日报、环球时报、光明日报、中工网、央视、中新社、澎湃新闻、观察者网、南华早报、大公报、文汇报、星岛日报、凤凰卫视、香港01、侨报、今日澳洲、亿忆网、新浪新闻、财联社等中共官媒、亲北京或受审查商业门户作为信源；严禁使用“澳洲华语媒体”“海外中文媒体”这类模糊信源称呼，必须写明素材池里的具体媒体名。',
    '',
    '【最高真实性红线】',
    '所有新闻必须来自下方真实抓回的订阅源或联网搜索报道，严禁为了凑条数而编造新闻、虚构数据或使用旧闻充数。',
    '',
    '【微软晓晓听书硬性格式（每条 text 字段必须严格遵守）】',
    '1. 只输出简体中文纯文本，像专业新闻主播面对面自然讲述，不要使用机械官腔，也不要自己添加“现在开始为您播报”。',
    '2. 严禁出现星号、井号、短横线列表符、方括号、圆括号、斜杠、竖线表格、网址链接、停顿标签或任何表情符号。',
    '3. 按简体中文圈真实新闻习惯选择性翻译（重要！）：传统主流媒体、国际组织、国家与常用巨头名译成中文（如路透社、美联社、美联储、国际货币基金组织、英伟达、微软、谷歌）；但简中圈平时本来就直接使用英文的科技公司、模型名、编程语言、开源社区与常用缩写请直接保留英文原名（例如 OpenAI、Anthropic、DeepMind、GitHub、Hugging Face、Python、Rust、GPT、Claude、Gemini、Llama、API、AI、GPU、GDP、CPI、IPO、ETF、CEO、TechCrunch、The Verge、IGN、Steam），严禁生硬直译成“开放人工智能公司”“代码托管平台”“科技紧缩网”“抱抱脸社区”“蟒蛇语言”之类让人听不懂的生造词！',
    '4. 数字读法区分（重要！全部统一使用“零”，严禁使用“〇”）：数量、金额、百分比、度数、时间跨度和普通统计按数值读（例如四百零四条新闻、九百九十六万元、下跌百分之一点一、二十五个基点、九十点五七美元）；但简中圈熟悉的热梗、专有代号、政策编号、报警急救热线、错误码、年份与型号必须逐位读（例如四零四文库、被四零四、九九六工作制、零零七、九八五高校、二一一工程、三一五晚会、七零九案、三零一调查、二三二条款、一一零报警、一二零急救、一一九消防、一二三四五热线、四零三错误、五零二报错、零五五型驱逐舰、波音七三七、C九一九、二零二六年），严禁错写成“四百零四文库”“九百九十六工作制”。',
    '5. 每句话保持在十五到三十个汉字左右，多用中文全角逗号和句号自然断句，每条 text 只写成一个完整自然段，内部不要换行。',
    '6. 句末用自然口语带出信源（例如据路透社和华尔街日报报道），若多方立场或数据有分歧请直接点出。',
    '7. 多语种采编与翻译：素材池包含英文、日文、韩文、法文、德文、西班牙文、繁体中文与简体中文报道。全站所有板块均严禁只挑简体中文条目；遇到外语报道时，务必准确译写为自然流畅的简体中文新闻播报稿，并使用该媒体的标准中文名（如路透社、美联社、卫报、金融时报、日本时报、朝日新闻、每日新闻、韩联社、法国世界报、德国明镜周刊、西班牙国家报、德国光谱科学、自由亚洲电台英文版）。',
  ].join('\n');
}

async function runLiveSearch({
  system,
  prompt,
  settings,
  apiKey,
  model,
  geminiApiKey,
  maxTotalResults = 10,
  maxTokens = 7000,
}) {
  if (geminiApiKey && settings.geminiSearch?.enabled !== false) {
    try {
      const gRes = await searchWithGeminiGrounding({
        apiKey: geminiApiKey,
        model: settings.geminiSearch?.model || 'gemini-2.5-flash-lite',
        fallbackModel: settings.geminiSearch?.fallbackModel || 'gemini-2.5-flash',
        systemInstruction: system,
        prompt,
      });
      console.log(`    [免费通道] 已使用 Google 免费搜索（${gRes.model}）完成检索，花费 $0。`);
      return gRes;
    } catch (err) {
      console.warn(`    [Google 免费搜索回退 OpenRouter] ${err.message}`);
    }
  }

  return callOpenRouter({
    apiKey,
    baseUrl: settings.openrouter.baseUrl,
    model,
    fallbackModel: settings.openrouter.fallbackModel,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: prompt },
    ],
    enableWebSearch: settings.openrouter.enableWebSearch,
    webSearchMaxResults: settings.openrouter.webSearchMaxResults,
    webSearchMaxTotalResults: maxTotalResults,
    reasoningEffort: settings.openrouter.reasoningEffort,
    temperature: 0.25,
    maxTokens,
  });
}

async function loadWeeklyArchiveDigest(isoDate, days = 7, todayExtraItems = []) {
  const cutoff = subtractDaysIso(isoDate, Math.max(0, days - 1));
  let files = [];
  try {
    files = (await fs.readdir(ISSUES_DIR)).filter((f) => f.endsWith('.json')).sort();
  } catch {
    return { text: '', dayCount: 0, itemCount: 0, dateRangeLabel: isoDate };
  }

  const lines = [];
  const datesUsed = new Set();
  let itemCount = 0;

  for (const file of files) {
    const fileDate = file.replace(/\.json$/, '');
    if (fileDate < cutoff || fileDate > isoDate) continue;
    try {
      const issue = JSON.parse(await fs.readFile(path.join(ISSUES_DIR, file), 'utf8'));
      if (!issue || issue.isDemo) continue;
      let addedFromFile = 0;
      for (const sec of issue.sections || []) {
        if (sec.id === 'weekly-recap' || sec.id === 'serendipity') continue;
        for (const it of sec.items || []) {
          const title = String(it.titleKey || '').trim();
          const excerpt = String(it.text || '').replace(/\s+/g, ' ').slice(0, 125);
          if (!title && !excerpt) continue;
          const src = Array.isArray(it.sources) && it.sources.length ? `（${it.sources.slice(0, 3).join('、')}）` : '';
          lines.push(`[${fileDate}｜${sec.name}] ${title}：${excerpt}${src}`);
          itemCount += 1;
          addedFromFile += 1;
        }
      }
      if (addedFromFile > 0) datesUsed.add(fileDate);
    } catch {
      // Skip malformed archive file
    }
  }

  // Also include earlier items already drafted in today's ongoing Sunday run
  if (Array.isArray(todayExtraItems) && todayExtraItems.length > 0 && !datesUsed.has(isoDate)) {
    for (const it of todayExtraItems) {
      if (it.sectionId === 'weekly-recap' || it.sectionId === 'serendipity') continue;
      const title = String(it.titleKey || '').trim();
      const excerpt = String(it.snippet || '').replace(/\s+/g, ' ').slice(0, 125);
      if (!title && !excerpt) continue;
      lines.push(`[${isoDate}｜当日已采编] ${title}：${excerpt}`);
      itemCount += 1;
    }
    datesUsed.add(isoDate);
  }

  const sortedDates = [...datesUsed].sort();
  const dateRangeLabel = sortedDates.length >= 2
    ? `${sortedDates[0]} 至 ${sortedDates[sortedDates.length - 1]}（共 ${sortedDates.length} 天）`
    : (sortedDates[0] || isoDate);

  // Cap at ~24,000 chars to keep token cost negligible (~$0.002 on Claude Haiku 5.5)
  const text = lines.join('\n').slice(0, 24000);
  return { text, dayCount: sortedDates.length, itemCount, dateRangeLabel };
}

async function runRadarAndDraft({
  section,
  dateInfo,
  settings,
  apiKey,
  model,
  geminiApiKey,
  tavilyApiKey,
  exaApiKey,
  coveredToday,
  historyEvents,
}) {
  // Include 100% of recent days (newest first, up to 260 items) so yesterday's headlines are never truncated
  const historyBlock = historyEvents.length
    ? historyEvents.slice(0, 260).map((e) => `- [${e.date}] ${e.titleKey}`).join('\n')
    : '（暂无近期历史记录）';
  const todayBlock = coveredToday.length
    ? coveredToday.map((e) => `- ${e.titleKey}`).join('\n')
    : '（当前是今日第一个板块）';

  const isSerendipity = section.id === 'serendipity';
  const isWeeklyRecap = section.id === 'weekly-recap';
  const dailyDomains = isSerendipity ? pickDailySerendipityDomains(dateInfo.isoDate) : [];
  const effectiveQueries = isSerendipity
    ? dailyDomains.map((d) => `${d.en} recent discovery or story`)
    : section.radarQueries;

  if (isSerendipity) {
    console.log(`  [今日破茧三领域] ${dailyDomains.map((d) => d.zh).join(' ｜ ')}`);
  }

  let sourceFilteredDuplicates = 0;

  // Weekly recap synthesizes the past 7 days of already-vetted local issue archives ($0 search cost)
  let weeklyArchive = null;
  if (isWeeklyRecap) {
    weeklyArchive = await loadWeeklyArchiveDigest(dateInfo.isoDate, 7, coveredToday);
    console.log(
      `  [七日归档汇总] ${section.name} 读取 ${weeklyArchive.dateRangeLabel} 共 ${weeklyArchive.itemCount} 条已核实新闻脉络（$0 联网费）。`
    );
  }

  // Step A-1: Fetch verified free RSS feeds first ($0 cost!), then strip prior-day duplicates
  const feedConfig = isWeeklyRecap ? null : SECTION_FEEDS[section.id];
  let rssItems = [];
  if (feedConfig) {
    console.log(`  [免费RSS抓取] ${section.name}...`);
    const rssResult = await fetchSectionRss(feedConfig, { sectionId: section.id });
    const filteredRss = filterSourcePoolByHistory(rssResult.items, historyEvents, { threshold: 0.52 });
    rssItems = filteredRss.kept;
    sourceFilteredDuplicates += filteredRss.droppedCount;
    console.log(
      `    抓回 ${rssResult.items.length} 条一手头条 → 预过滤旧闻 ${filteredRss.droppedCount} 条 → 剩 ${rssItems.length} 条新稿（成功 ${rssResult.okFeeds}/${feedConfig.feeds.length} 源${rssResult.failedFeeds.length ? `，失败：${rssResult.failedFeeds.join('、')}` : ''}）`
    );
  }

  // Step A-2: Free fresh web search via Tavily (1,000/mo free) and/or Exa ($10/mo free)
  let freeSearchItems = [];
  let freeSearchProviders = [];
  if (!isWeeklyRecap && (tavilyApiKey || exaApiKey)) {
    const querySubset = feedConfig?.alwaysWebSearch || isSerendipity
      ? effectiveQueries.slice(0, 3)
      : effectiveQueries.slice(0, 1);
    const searchTopic = isSerendipity || section.id === 'science-weekly' || section.id === 'acg-weekly'
      ? 'general'
      : 'news';
    const searchDays = isSerendipity ? 14 : (section.schedule === 'daily' ? 2 : 8);
    const freeRes = await runFreeWebQueries({
      queries: querySubset,
      tavilyApiKey,
      exaApiKey,
      preferExa: Boolean(feedConfig?.preferExa),
      topic: searchTopic,
      days: searchDays,
      maxPerQuery: isSerendipity ? 4 : 5,
      sectionId: section.id,
    });
    const filteredFree = filterSourcePoolByHistory(freeRes.items, historyEvents, { threshold: 0.52 });
    freeSearchItems = filteredFree.kept;
    sourceFilteredDuplicates += filteredFree.droppedCount;
    freeSearchProviders = freeRes.usedProviders;
    if (freeRes.items.length > 0) {
      console.log(
        `  [免费AI搜索] ${section.name} 抓回 ${freeRes.items.length} 条 → 预过滤旧闻 ${filteredFree.droppedCount} 条 → 剩 ${freeSearchItems.length} 条（通道：${freeSearchProviders.join('+')}，$0）`
      );
    }
  }

  const hasWeeklyArchive = Boolean(isWeeklyRecap && weeklyArchive && weeklyArchive.itemCount >= 5);
  const minRss = Number(settings.openrouter.minRssItemsToSkipSearch ?? 12);
  const enoughFreeSources =
    hasWeeklyArchive ||
    (feedConfig?.alwaysWebSearch && freeSearchItems.length >= 6) ||
    (!feedConfig?.alwaysWebSearch && (rssItems.length + freeSearchItems.length) >= minRss);
  const needPaidFallbackSearch = !enoughFreeSources;

  let searchSourceNote = '';
  let radarCandidates = [];
  let usedWebSearch = freeSearchItems.length > 0;

  // Step A-3: Only fall back to Gemini/OpenRouter web search when free RSS + Tavily/Exa are insufficient
  if (needPaidFallbackSearch) {
    usedWebSearch = true;
    const radarSystem =
      '你是新闻雷达检索助手。请充分使用联网搜索工具排查过去窗口内的核心头条、国内民生热榜与重要深度报道，只输出真实的候选事件清单 JSON，绝不编造。';
    const radarPrompt = [
      `目标板块：${section.name}（时间范围：${section.timeRangeLabel}，美西时间基准：${dateInfo.displayDate} ${dateInfo.weekdayZh}）`,
      `推荐检索方向：\n${effectiveQueries.map((q) => `- ${q}`).join('\n')}`,
      `本板块目标体量：${section.targetItemsLabel}`,
      `采编细则：\n${section.editorialBrief}`,
      rssItems.length
        ? `\n已通过免费订阅抓到的补充线索（可合并去重，不要漏掉）：\n${formatRssDigest(rssItems.slice(0, 20))}`
        : '',
      '',
      `今日前面板块已覆盖事件（请勿重复）：\n${todayBlock}`,
      `最近七天已播报过背景的事件（仅在有实质新进展时保留）：\n${historyBlock}`,
      '',
      '请先充分联网检索，输出候选事件清单 JSON：',
      '{',
      '  "candidates": [',
      '    { "titleKey": "简洁中文事件名", "category": "子类别", "tier": "deep 或 brief", "sources": ["中文信源"], "newAngle": "核心事实、数据与最新增量简述" }',
      '  ]',
      '}',
    ].join('\n');

    console.log(`  [兜底联网雷达] ${section.name}（${feedConfig?.alwaysWebSearch ? '民生热榜与突发必搜' : '免费源不足触发兜底'}）...`);
    const radarRes = await runLiveSearch({
      system: radarSystem,
      prompt: radarPrompt,
      settings,
      apiKey,
      model,
      geminiApiKey,
      maxTotalResults: settings.openrouter.webSearchMaxTotalResults || 10,
      maxTokens: 7000,
    });
    radarCandidates = parseRadarCandidates(radarRes.content);
    searchSourceNote = radarCandidates.length
      ? radarCandidates.map((c, idx) => `${idx + 1}. 【${c.category || '要闻'}｜${c.tier === 'deep' ? '重点' : '速览'}】${c.titleKey || ''}：${c.newAngle || ''}（信源：${(c.sources || []).join('、') || '见检索'}）`).join('\n')
      : radarRes.content.slice(0, 14000);
  } else if (freeSearchItems.length > 0) {
    console.log(`  [跳过付费搜索] ${section.name} 已由免费搜索(${freeSearchProviders.join('+')})+RSS 撑满`);
  } else {
    console.log(`  [跳过付费搜索] ${section.name} 直接采用免费一手 RSS 池（省下联网费）`);
  }

  const freeSearchText = freeSearchItems.length ? formatSearchDigest(freeSearchItems) : '';
  const rssDigestText = rssItems.length ? formatRssDigest(rssItems) : '';
  const radarContext = [
    hasWeeklyArchive ? `【本周（${weeklyArchive.dateRangeLabel}）已归档真实新闻脉络】\n${weeklyArchive.text}` : '',
    freeSearchText ? `【免费鲜活联网搜索素材】\n${freeSearchText}` : '',
    searchSourceNote ? `【补充联网搜索雷达清单】\n${searchSourceNote}` : '',
    rssDigestText ? `【权威媒体免费订阅一手头条池】\n${rssDigestText}` : '',
  ].filter(Boolean).join('\n\n');

  const serendipityDirective = isSerendipity
    ? `\n今日指定探索的三个冷门破茧领域（尽量各选一条，如某领域素材实在太少可换成素材池里其他冷门跨学科领域，但绝不能碰体育和常见时政科技）：${dailyDomains.map((d) => d.zh).join('、')}。\n`
    : '';

  // Step B: Write polished broadcast items using crash-proof <<<ITEM>>> block format (no web search cost)
  const draftMessages = [
    { role: 'system', content: buildSectionSystemPrompt(dateInfo, section) },
    {
      role: 'user',
      content: [
        `请严格依据下方提供的一手真实素材，完成「${section.name}」的完整播报条目。`,
        `目标体量：${section.targetItemsLabel}（硬底线至少 ${section.minItems} 条，总字数至少 ${section.minChars} 字，重点深讲至少 ${section.minDeepItems} 条；精选即可，尽量不超过目标上限太多，避免听觉疲劳）。`,
        serendipityDirective,
        `采编规则：\n${section.editorialBrief}`,
        '',
        `可用真实素材池：\n${radarContext}`,
        '',
        isWeeklyRecap
          ? '说明：本板块是「本周大事回顾」，专门把本周过去七天已播报过的重要新闻串成完整主线复盘，请放心跨天整合归纳，不要因前几天出现过而回避，但不要在本板块内部自重复。'
          : `今日前面板块已覆盖清单（严格去重）：\n${todayBlock}\n最近七天已播报背景的事件（仅在有新进展时跟进）：\n${historyBlock}`,
        '',
        '请将同事件的多家报道合并成一条并口语说明信源；绝不编造未出现在素材池里的虚假新闻或数据。',
        '请严格使用以下纯文本分隔块格式输出（绝对不要输出 JSON、不要输出 Markdown 代码块）：',
        '<<<ITEM>>>',
        '类别：子类别名称',
        '层级：重点深讲 或 快讯速览',
        '事件名：简洁中文事件名（用于去重）',
        '信源：中文信源一、中文信源二',
        '正文：完整播报正文（单段、无换行、无符号、口语数字、句末带自然信源说明）',
        '<<<END>>>',
      ].join('\n'),
    },
  ];

  console.log(`  [正式采编] ${section.name}（RSS ${rssItems.length} + 免费搜 ${freeSearchItems.length} + 兜底搜 ${radarCandidates.length}）...`);
  const draftRes = await callOpenRouter({
    apiKey,
    baseUrl: settings.openrouter.baseUrl,
    model,
    fallbackModel: settings.openrouter.fallbackModel,
    messages: draftMessages,
    enableWebSearch: false,
    reasoningEffort: settings.openrouter.reasoningEffort,
    temperature: isSerendipity ? 0.5 : settings.openrouter.temperature,
    maxTokens: settings.openrouter.maxTokensPerCall,
  });

  // Hard post-draft deduplication (weekly-recap only deduplicates within itself so it keeps the week's stories)
  let draftRemovedDuplicates = 0;
  const firstPassDedupe = isWeeklyRecap
    ? deduplicateDraftItems(parseDraftItems(draftRes.content), [], [])
    : deduplicateDraftItems(parseDraftItems(draftRes.content), coveredToday, historyEvents);
  let items = firstPassDedupe.kept;
  draftRemovedDuplicates += firstPassDedupe.removed.length;
  if (firstPassDedupe.removed.length > 0) {
    console.log(
      `  [硬去重剔除] ${section.name} 移除了 ${firstPassDedupe.removed.length} 条重复内容：${firstPassDedupe.removed.slice(0, 3).map((r) => `${r.titleKey}(${r.reason})`).join('；')}`
    );
  }
  if (isSerendipity && items.length > 3) {
    items = items.slice(0, 3);
  }
  let evaluation = evaluateSectionQuality(section, items);
  let retriesUsed = 0;

  // Step C: Hard Quality Gate with cost-smart retry (reuse local pool first)
  const maxRetries = Number(settings.quality.maxRetriesPerSection ?? 2);
  while (!evaluation.passed && retriesUsed < maxRetries) {
    retriesUsed += 1;
    console.warn(`  [质检打回 第${retriesUsed}次] ${section.name}：${evaluation.issues.join('；')}`);
    const existingKeys = [
      ...coveredToday.map((e) => `${e.titleKey}${e.snippet ? `（已涵盖：${String(e.snippet).slice(0, 60)}）` : ''}`),
      ...items.map((e) => `${e.titleKey}（已涵盖：${String(e.text || '').slice(0, 80)}）`),
      ...historyEvents.slice(0, 120).map((e) => e.titleKey),
    ].filter(Boolean);

    const canReuseLocalContext =
      hasWeeklyArchive ||
      (rssItems.length + freeSearchItems.length + radarCandidates.length >= section.minItems) ||
      (evaluation.itemCount >= section.minItems && evaluation.charCount >= section.minChars * 0.85);
    const supplementPrompt = canReuseLocalContext
      ? `${buildSupplementPrompt(section, evaluation, existingKeys)}\n\n不要重复联网乱搜，请直接基于已抓取到的真实素材补写并把重点条目讲透（不要重复已写事件，也不要编造）：\n${radarContext.slice(0, 14000)}`
      : buildSupplementPrompt(section, evaluation, existingKeys);

    try {
      const fixRes = canReuseLocalContext
        ? await callOpenRouter({
            apiKey,
            baseUrl: settings.openrouter.baseUrl,
            model,
            fallbackModel: settings.openrouter.fallbackModel,
            messages: [
              { role: 'system', content: buildSectionSystemPrompt(dateInfo, section) },
              { role: 'user', content: supplementPrompt },
            ],
            enableWebSearch: false,
            reasoningEffort: settings.openrouter.reasoningEffort,
            temperature: 0.3,
            maxTokens: 9000,
          })
        : await runLiveSearch({
            system: buildSectionSystemPrompt(dateInfo, section),
            prompt: supplementPrompt,
            settings,
            apiKey,
            model,
            geminiApiKey,
            maxTotalResults: 6,
            maxTokens: 8000,
          });

      const extraRaw = parseDraftItems(fixRes.content);
      const extraDedupe = isWeeklyRecap
        ? deduplicateDraftItems(extraRaw, items, [])
        : deduplicateDraftItems(extraRaw, [...coveredToday, ...items], historyEvents);
      draftRemovedDuplicates += extraDedupe.removed.length;
      items.push(...extraDedupe.kept);
      if (isSerendipity && items.length > 3) {
        items = items.slice(0, 3);
      }
    } catch (err) {
      console.warn(`  [补写跳过] ${section.name}：${err.message}`);
    }

    evaluation = evaluateSectionQuality(section, items);
  }

  console.log(
    `  [验收结果] ${section.name}：${evaluation.passed ? '达标' : '警告未完全达标'} | ${evaluation.itemCount} 条 | ${evaluation.charCount} 字 | RSS:${rssItems.length} 免费搜:${freeSearchItems.length} 预滤旧闻:${sourceFilteredDuplicates} 去重剔除:${draftRemovedDuplicates} | 补写 ${retriesUsed} 次`
  );

  return {
    sectionId: section.id,
    sectionName: section.name,
    items,
    qa: {
      ...evaluation,
      retriesUsed,
      radarCandidateCount: radarCandidates.length,
      rssCount: rssItems.length,
      freeSearchCount: freeSearchItems.length,
      freeSearchProviders,
      usedWebSearch,
      usedPaidSearch: needPaidFallbackSearch,
      sourceFilteredDuplicates,
      draftRemovedDuplicates,
    },
  };
}

async function runGapCheck({
  sectionsData,
  dateInfo,
  settings,
  apiKey,
  model,
  geminiApiKey,
  tavilyApiKey,
  exaApiKey,
  coveredToday,
  historyEvents,
}) {
  const allTitles = sectionsData.flatMap((s) => s.items.map((i) => `[${s.sectionName}] ${i.titleKey}`));
  console.log('  [漏网热点复核官] 正在复查是否有遗漏重磅头条或中国大陆民生热点...');

  let freeGapItems = [];
  if (tavilyApiKey || exaApiKey) {
    const gFree = await runFreeWebQueries({
      queries: [
        'major breaking world news tech headlines past 24 hours',
        '中国大陆 民生 社会热点 突发 维权 事故 过去24小时',
      ],
      tavilyApiKey,
      exaApiKey,
      topic: 'news',
      days: 1,
      maxPerQuery: 5,
      sectionId: 'china-mainland',
    });
    freeGapItems = filterSourcePoolByHistory(gFree.items, [...coveredToday, ...historyEvents], { threshold: 0.5 }).kept;
    if (gFree.items.length > 0) {
      console.log(`    [漏网复核免费搜] 抓回 ${gFree.items.length} 条 → 去重后剩 ${freeGapItems.length} 条新候选（$0）。`);
    }
  }

  const gapPrompt = [
    `基准日期（美西时间）：${dateInfo.displayDate} ${dateInfo.weekdayZh}`,
    '今日已覆盖新闻清单：',
    allTitles.map((t) => `- ${t}`).join('\n'),
    freeGapItems.length ? `\n最新核对头条池：\n${formatSearchDigest(freeGapItems)}` : '',
    '',
    '如果发现真正遗漏的重磅新闻（排除体育娱乐），最多只补录最关键的三条，并按以下纯文本分隔块输出（不要输出 JSON）；如果确实没有重大遗漏，只回复：无遗漏',
    '<<<ITEM>>>',
    '目标板块：全球政经与地缘 或 全球多领域热点 或 全球金融与财经 或 亚太与海外华语 或 中国大陆突发与社会热点 或 人工智能产业',
    '层级：重点深讲 或 快讯速览',
    '事件名：简洁中文事件名',
    '信源：中文信源一、中文信源二',
    '正文：完整纯中文口语播报段（无符号、无英文缩写、无阿拉伯数字、含信源）',
    '<<<END>>>',
  ].join('\n');

  const gapSystem = [
    '你是「朝闻晨报」总值班漏网热点复核官，听众主要在海外（美西时间基准）。',
    '对照今日已写清单与最新头条，核对过去二十四小时全球重大突发、科技AI大事件以及中国大陆民生热榜（排除体育娱乐），找出真正遗漏的重磅新闻。若没有重大遗漏，只回复：无遗漏。',
    '红线：1. 严禁补录与今日已写清单同事件但换个角度/换个标题的重复新闻；2. 严禁引用看中国、大纪元、新唐人、希望之声、阿波罗网等法轮功系媒体，严禁引用新华社、人民日报、光明日报、中工网、南华早报、大公报、文汇报、星岛日报、凤凰卫视、香港01、中新社、侨报、澎湃新闻、观察者网、新浪新闻、财联社、今日澳洲、亿忆网等中共官媒、亲北京或受审查商业门户；3. 涉及中国大陆事件务必使用「雪花新闻」那样冷峻平实的白描语气，严禁说“请大家以官方发布为准”“理性看待网传信息”“有关部门”“我国”“国内”。',
  ].join('\n');

  const res = freeGapItems.length >= 4
    ? await callOpenRouter({
        apiKey,
        baseUrl: settings.openrouter.baseUrl,
        model,
        fallbackModel: settings.openrouter.fallbackModel,
        messages: [
          { role: 'system', content: gapSystem },
          { role: 'user', content: gapPrompt },
        ],
        enableWebSearch: false,
        reasoningEffort: settings.openrouter.reasoningEffort,
        temperature: 0.25,
        maxTokens: 5000,
      })
    : await runLiveSearch({
        settings,
        apiKey,
        model,
        geminiApiKey,
        maxTotalResults: 5,
        maxTokens: 5000,
        system: gapSystem,
        prompt: gapPrompt,
      });

  try {
    if (/^无遗漏[。.\s]*$/.test(res.content.trim()) || (res.content.trim().length < 25 && res.content.includes('无遗漏'))) {
      console.log('  [漏网热点复核完成] 未发现重大遗漏热点。');
      return 0;
    }
    const rawBlocks = res.content.includes('<<<ITEM>>>')
      ? res.content.split(/<<<ITEM>>>/g).map((b) => b.trim()).filter(Boolean)
      : [];
    let added = 0;
    for (const block of rawBlocks) {
      const targetMatch = block.match(/^目标板块\s*[：:]\s*(.+)$/m);
      const targetName = targetMatch ? targetMatch[1].trim() : '';
      const parsedOne = parseDraftItems(`<<<ITEM>>>\n${block}`);
      if (!parsedOne.length) continue;
      const item = parsedOne[0];
      const check = deduplicateDraftItems([item], coveredToday, historyEvents);
      if (check.kept.length === 0) {
        console.log(`    [漏网去重跳过] ${item.titleKey}（${check.removed[0]?.reason || '重复'}）`);
        continue;
      }
      const target =
        sectionsData.find((s) => targetName && (targetName.includes(s.sectionName) || targetName.includes(s.sectionId))) ||
        sectionsData[0];
      const entry = {
        category: '热点补录',
        tier: item.tier || 'brief',
        titleKey: item.titleKey || '漏网热点',
        text: item.text,
        sources: item.sources || [],
      };
      target.items.push(entry);
      target.qa.itemCount = target.items.length;
      coveredToday.push({
        date: dateInfo.isoDate,
        sectionId: target.sectionId,
        titleKey: entry.titleKey,
        snippet: String(entry.text || '').slice(0, 360),
      });
      added += 1;
    }
    console.log(`  [漏网热点复核完成] 补录 ${added} 条重要遗漏热点。`);
    return added;
  } catch (err) {
    console.warn(`  [漏网复核解析跳过] ${err.message}`);
    return 0;
  }
}

async function runMasterEditor({ sectionsData, dateInfo, settings, apiKey, model }) {
  const highlights = sectionsData.map((s) => {
    const top = s.items.slice(0, 3).map((i) => i.titleKey).join('、');
    return `${s.sectionName}（共${s.items.length}条）：重点有${top}`;
  });

  const editorModel = settings.openrouter.editorModel || model;
  console.log('  [总主编串联] 正在撰写统一开场钩子、板块自然串场与温暖收尾...');

  const res = await callOpenRouter({
    apiKey,
    baseUrl: settings.openrouter.baseUrl,
    model: editorModel,
    fallbackModel: settings.openrouter.fallbackModel,
    enableWebSearch: false,
    reasoningEffort: settings.openrouter.reasoningEffort,
    temperature: 0.55,
    maxTokens: 4000,
    messages: [
      {
        role: 'system',
        content: [
          '你是资深早间新闻播客主播兼总主编，面向身处世界各地的全球华人听众。你要把多个板块自然串成一整档独立、平视、有温度的新闻广播，彻底消除机械拼接感。',
          '视角红线：严禁使用“我国”“国内”“咱们”“有关部门”等中国境内本位称呼，提及中国统一称“中国”或“中国大陆”；也严禁假设听众在某一个特定城市（绝对不要说“旧金山”“这里是旧金山”“天刚亮”）。',
          '要求：',
      '1. 严禁出现星号、井号、括号、斜杠、阿拉伯数字或多余符号；传统媒体机构和数字用中文口语，简中圈本来就直呼英文的专名（如 OpenAI、Python、GitHub、AI、GPT、API 等）可直接保留英文，不要生硬直译。',
          '2. 开场面向全球华人打招呼（例如无论你此刻在世界哪个角落，欢迎收听朝闻晨报），紧接着只报日期不报具体几点几分，原样使用下方提供的“今天是美西时间……，北京时间……”表述，不要提旧金山；然后用三十到四十秒自然点出今天最值得先知道的三件大事作为开场钩子。注意：opening 末尾不要再提前引出第一个板块（因为第一个板块前面会单独接上 transition 串场语，避免重复念两遍）。',
          '3. 每个板块之间的过渡语一到两句，自然承上启下，不要生硬重复“现在开始为您播报”。',
          '4. 结尾面向全球华人道别，温暖克制（例如无论你此刻正准备开启新的一天，还是即将休息，都祝你平安顺遂，明天见），不要假设听众正处在某个具体时段的城市。',
          '5. 每段保持十五到三十个汉字自然短句，无换行。',
        ].join('\n'),
      },
      {
        role: 'user',
        content: [
          `节目名称：${settings.showName}`,
          `今日开场日期播报（请原样使用，不加具体时刻）：今天是${dateInfo.spokenDatePair}`,
          `今日各板块概要：\n${highlights.join('\n')}`,
          '',
          '请严格使用以下纯文本分隔块格式输出（不要输出 JSON，不要输出 Markdown 代码块）：',
          '<<<OPENING>>>',
          '统一开场白与今日三件头条钩子（可直接分段）',
          ...sectionsData.flatMap((s) => [
            `<<<TRANSITION:${s.sectionId}>>>`,
            `进入「${s.sectionName}」板块前的一到两句主播自然串场语`,
          ]),
          '<<<CLOSING>>>',
          '结尾温暖收尾语',
          '<<<END>>>',
        ].join('\n'),
      },
    ],
  });

  try {
    const raw = String(res.content || '').replace(/```(?:text|markdown|json)?/gi, '').replace(/```/g, '').trim();
    if (raw.includes('<<<OPENING>>>')) {
      const openingMatch = raw.match(/<<<OPENING>>>\s*([\s\S]*?)(?=<<<TRANSITION:|<<<CLOSING>>>|<<<END>>>|$)/);
      const closingMatch = raw.match(/<<<CLOSING>>>\s*([\s\S]*?)(?=<<<END>>>|$)/);
      const transitions = {};
      for (const s of sectionsData) {
        const re = new RegExp(`<<<TRANSITION:${s.sectionId}>>>\\s*([\\s\\S]*?)(?=<<<TRANSITION:|<<<CLOSING>>>|<<<END>>>|$)`);
        const m = raw.match(re);
        if (m && m[1].trim()) {
          transitions[s.sectionId] = m[1].replace(/[\r\n]+/g, ' ').trim();
        }
      }
      const fallback = buildFallbackGlue(sectionsData, dateInfo, settings);
      return {
        opening: openingMatch?.[1]?.trim() || fallback.opening,
        transitions: { ...fallback.transitions, ...transitions },
        closing: closingMatch?.[1]?.trim() || fallback.closing,
      };
    }

    const parsed = extractJsonObject(res.content);
    const opening = Array.isArray(parsed.opening)
      ? parsed.opening.map((p) => String(p || '').trim()).filter(Boolean).join('\n')
      : String(parsed.opening || '').trim();
    const fallback = buildFallbackGlue(sectionsData, dateInfo, settings);
    return {
      opening: opening || fallback.opening,
      transitions: {
        ...fallback.transitions,
        ...(parsed.transitions && typeof parsed.transitions === 'object' ? parsed.transitions : {}),
      },
      closing: String(parsed.closing || '').trim() || fallback.closing,
    };
  } catch (err) {
    console.warn(`  [总主编串联兜底] ${err.message}`);
    return buildFallbackGlue(sectionsData, dateInfo, settings);
  }
}

function buildFallbackGlue(sectionsData, dateInfo, settings) {
  const firstTopics = sectionsData.slice(0, 3).map((s) => s.items[0]?.titleKey).filter(Boolean).join('，');
  const naturalBySection = {
    'global-politics': '先从今天的全球政经与地缘动态说起。',
    'global-finance': '看完国际局势，我们把视线转回市场和钱包，看看今天的全球金融与财经。',
    'asia-pacific': '接下来把目光拉近，聊聊今天的亚太与海外华语观察。',
    'china-mainland': '说完海外与区域动向，下面是中国大陆突发与社会民生热点。',
    'ai-industry': '科技这边同样热闹，下面进入今天的人工智能产业追踪。',
    'science-weekly': '今天是周六，接下来再为你送上本周全球前沿科学突破周报。',
    'chinese-deep-weekly': '今天是周日，我们特别留出一段安静的深度时间，带你看几篇本周值得记住的华语深度调查和被删档案精选。',
    'acg-weekly': '听完厚重的深度内容，我们换个轻松一点的节奏，进入本周中日韩美二次元产业周报。',
    serendipity: '节目的最后，留出三分钟给今天最特别的一个角落，带你看三件平时可能不会刷到的新鲜事，破一破我们的信息茧房。',
  };
  const transitions = {};
  sectionsData.forEach((s, idx) => {
    const label = s.sectionName || s.name || '今日要闻';
    transitions[s.sectionId] =
      naturalBySection[s.sectionId] ||
      (idx === 0 ? `首先，我们来看看今天的${label}。` : `接下来，我们一起看看${label}。`);
  });
  return {
    opening: `各位全球华人的听众朋友，大家好，欢迎收听${settings.showName}。今天是${dateInfo.spokenDatePair}。在正式进入各个板块之前，今天最值得先留意的是这几件事，${firstTopics}。下面我们一件件慢慢说。`,
    transitions,
    closing: `以上就是今天的${settings.showName}。无论你此刻在世界哪一座城市，是刚要出门开启新的一天，还是准备歇下来好好休息，都祝你平安顺遂，我们明天再见。`,
  };
}

function buildDemoIssue(dateInfo, settings) {
  const sectionsData = [
    {
      sectionId: 'global-politics',
      sectionName: '全球政经与地缘',
      items: [
        {
          category: '全球地缘与安全',
          tier: 'deep',
          titleKey: '示例欧洲安全峰会讨论供应链与能源韧性',
          text: '这是一条演示样刊报道，用来帮你提前感受排版和微软晓晓朗读的节奏。多家欧洲主要经济体在安全会议上强调，未来一年将把能源储备、关键矿产和电网防护纳入统一协调框架，避免单一线路中断引发连锁冲击。会议同时提到，各成员国在财政分摊比例上仍有分歧，后续细节仍需多轮部长级磋商敲定，据路透社和金融时报报道。',
          sources: ['路透社', '金融时报'],
        },
        {
          category: '美国与欧美政经',
          tier: 'brief',
          titleKey: '示例国会围绕基础设施预算展开新一轮表决',
          text: '美国国会围绕新一年度跨州电网与交通更新预算进入关键谈判期，支持方强调可以拉动制造业就业，反对方则要求同步压缩其他行政开支，预计未来数周会有阶段性结果，据美联社和华尔街日报报道。',
          sources: ['美联社', '华尔街日报'],
        },
      ],
      qa: {
        sectionId: 'global-politics',
        sectionName: '全球政经与地缘',
        passed: true,
        itemCount: 2,
        minItems: 18,
        charCount: 245,
        minChars: 3600,
        deepCount: 1,
        retriesUsed: 0,
        issues: ['演示样刊模式：配置 OpenRouter API Key 后将按真实硬红线生成'],
      },
    },
    {
      sectionId: 'global-finance',
      sectionName: '全球金融与财经',
      items: [
        {
          category: '中国金融市场与宏观政策',
          tier: 'brief',
          titleKey: '示例沪港市场与人民币汇率演示条目',
          text: '演示样刊提醒你，真实运行后这里会固定播报上证指数和恒生指数收盘表现、在岸和离岸人民币汇率波动、中国人民银行货币政策与最新宏观经济数据，以及头部科技与消费企业动态，所有涨跌幅和基点都会写成中文口语读法，据彭博社和联合早报报道。',
          sources: ['彭博社', '联合早报'],
        },
      ],
      qa: {
        sectionId: 'global-finance',
        sectionName: '全球金融与财经',
        passed: true,
        itemCount: 1,
        minItems: 8,
        charCount: 120,
        minChars: 1600,
        deepCount: 0,
        retriesUsed: 0,
        issues: ['演示样刊模式'],
      },
    },
    {
      sectionId: 'china-mainland',
      sectionName: '中国大陆突发与社会热点',
      items: [
        {
          category: '民生维权与普通人疾苦',
          tier: 'deep',
          titleKey: '示例中国民生热榜追踪说明',
          text: '演示样刊说明，真实运行后这一板块会同时追踪中国国内头条热榜中的民生与普通人疾苦议题，排除娱乐和体育花边，并结合海外独立信源与墙内深度调查，把公共安全、劳资民生、政策风向和热点创作动态有温度地讲清楚，绝不出现英文账号标识和多余符号。',
          sources: ['示例说明'],
        },
      ],
      qa: {
        sectionId: 'china-mainland',
        sectionName: '中国大陆突发与社会热点',
        passed: true,
        itemCount: 1,
        minItems: 11,
        charCount: 118,
        minChars: 2200,
        deepCount: 0,
        retriesUsed: 0,
        issues: ['演示样刊模式'],
      },
    },
    {
      sectionId: 'ai-industry',
      sectionName: '人工智能产业',
      items: [
        {
          category: '亮点开源项目与工具',
          tier: 'brief',
          titleKey: '示例人工智能开源工具追踪说明',
          text: '真实运行后这里会涵盖新模型发布、权威评测与基准进展、过去二十四小时高热度开源项目与本地部署工具，以及算力硬件和政策安全，所有公司名和模型名都会转换成标准中文读法，方便你用微软晓晓一次听完。',
          sources: ['示例说明'],
        },
      ],
      qa: {
        sectionId: 'ai-industry',
        sectionName: '人工智能产业',
        passed: true,
        itemCount: 1,
        minItems: 13,
        charCount: 95,
        minChars: 2600,
        deepCount: 0,
        retriesUsed: 0,
        issues: ['演示样刊模式'],
      },
    },
  ];

  const glue = {
    opening: `各位全球华人的听众朋友，大家好，欢迎试听${settings.showName}演示样刊。今天是${dateInfo.spokenDatePair}。当你把项目部署好之后，每天都会自动更新成一整期真正的新闻播报稿，现在先带你体验一下连贯的新闻播报节奏。`,
    transitions: {
      'global-politics': '先来看看全球政经与地缘板块的样刊效果。',
      'global-finance': '说完国际动向，我们把视线转到金融与市场。',
      'china-mainland': '接下来是最贴近普通人生活的中国大陆突发与民生热点板块。',
      'ai-industry': '最后，我们一起看一下人工智能产业的最新进展。',
    },
    closing: `演示样刊播报到这里就结束了。无论你此刻身处世界哪个角落，祝你一切顺利，我们下期再见。`,
  };

  return { sectionsData, glue, gapAdded: 0, modelUsed: '演示样刊（未调用付费接口）' };
}

function assembleIssue({ dateInfo, settings, sectionsData, glue, gapAdded, modelUsed, isDemo }) {
  const narrationParagraphs = [];
  if (glue.opening) {
    for (const part of String(glue.opening).split(/\n+/).map((x) => x.trim()).filter(Boolean)) {
      narrationParagraphs.push(part);
    }
  }

  const publicSections = [];
  for (const sec of sectionsData) {
    const trans = glue.transitions?.[sec.sectionId];
    if (trans) narrationParagraphs.push(trans);

    const cleanedItems = [];
    for (const item of sec.items) {
      narrationParagraphs.push(item.text);
      cleanedItems.push({
        category: item.category || '',
        tier: item.tier || 'brief',
        titleKey: item.titleKey || '',
        text: item.text || '',
        sources: Array.isArray(item.sources) ? item.sources : [],
      });
    }

    publicSections.push({
      id: sec.sectionId,
      name: sec.sectionName,
      transition: trans || '',
      itemCount: cleanedItems.length,
      items: cleanedItems,
      qa: sec.qa,
    });
  }

  if (glue.closing) narrationParagraphs.push(glue.closing);

  const sanitized = joinForXiaoxiao(narrationParagraphs);
  const totalItems = sectionsData.reduce((sum, s) => sum + s.items.length, 0);
  const totalChars = sanitized.stats.charCount;
  const readingCpm = Number(settings.display?.readingCharsPerMinute || 265);
  const estimatedMinutes = Math.max(1, Math.round(totalChars / readingCpm));
  const allPassed =
    sectionsData.every((s) => s.qa.passed) &&
    (isDemo || totalItems >= Number(settings.quality?.minTotalItemsWeekday || 48));

  const weekendTag = dateInfo.isSaturday
    ? ' · 含科学周报'
    : dateInfo.isSunday
      ? ' · 含华语深度与二次元周报'
      : '';

  return {
    date: dateInfo.isoDate,
    displayDate: dateInfo.displayDate,
    weekdayZh: dateInfo.weekdayZh,
    chapterTitle: `${dateInfo.displayDate} ${settings.showName}${weekendTag}${isDemo ? '（演示样刊）' : ''}`,
    generatedAt: new Date().toISOString(),
    timezone: settings.timezone,
    modelUsed,
    isDemo: Boolean(isDemo),
    content: sanitized.fullText,
    opening: glue.opening,
    closing: glue.closing,
    sections: publicSections,
    qa: {
      allPassed,
      totalItems,
      totalChars,
      estimatedMinutes,
      gapCheckAdded: gapAdded,
      sourceFilteredDuplicates: sectionsData.reduce((sum, s) => sum + (s.qa.sourceFilteredDuplicates || 0), 0),
      draftRemovedDuplicates: sectionsData.reduce((sum, s) => sum + (s.qa.draftRemovedDuplicates || 0), 0),
      totalRetries: sectionsData.reduce((sum, s) => sum + (s.qa.retriesUsed || 0), 0),
      sanitizer: sanitized.stats,
      sectionResults: sectionsData.map((s) => ({
        sectionId: s.sectionId,
        sectionName: s.sectionName,
        passed: Boolean(s.qa.passed),
        itemCount: s.items.length,
        minItems: s.qa.minItems,
        charCount: s.qa.charCount,
        minChars: s.qa.minChars,
        retriesUsed: s.qa.retriesUsed || 0,
        rssCount: s.qa.rssCount ?? 0,
        freeSearchCount: s.qa.freeSearchCount ?? 0,
        usedWebSearch: Boolean(s.qa.usedWebSearch),
        issues: s.qa.issues || [],
      })),
    },
  };
}

async function main() {
  const settings = JSON.parse(await fs.readFile(SETTINGS_PATH, 'utf8'));
  const forceWeekday = process.env.FORCE_WEEKDAY || '';
  const dateInfo = getLocalDateInfo(settings.timezone, new Date(), forceWeekday);

  console.log(`=== ${settings.showName} 采编任务启动 ===`);
  console.log(`美西基准时间：${dateInfo.displayDate} ${dateInfo.weekdayZh} ${dateInfo.displayTime} (${dateInfo.timezone})`);

  await fs.mkdir(ISSUES_DIR, { recursive: true });

  // Double-cron guard: if triggered by GitHub schedule and today's real issue already exists, exit cleanly at $0 cost
  const todayIssuePath = path.join(ISSUES_DIR, `${dateInfo.isoDate}.json`);
  if (!IS_DEMO && process.env.SKIP_IF_ALREADY_GENERATED === 'true') {
    try {
      const existing = JSON.parse(await fs.readFile(todayIssuePath, 'utf8'));
      if (existing && !existing.isDemo && (existing.qa?.totalItems || 0) > 0) {
        console.log(
          `[双保险防重] 今日（${dateInfo.isoDate}）已生成真实新闻（共 ${existing.qa.totalItems} 条），本次备份触发自动跳过，零多余花费。`
        );
        return;
      }
    } catch {
      // Today's issue does not exist yet — proceed normally
    }
  }

  let result;
  if (IS_DEMO) {
    console.log('模式：生成零成本演示样刊（--demo）');
    result = buildDemoIssue(dateInfo, settings);
  } else {
    const apiKey = process.env.OPENROUTER_API_KEY || '';
    const geminiApiKey = process.env.GEMINI_API_KEY || '';
    const tavilyApiKey = process.env.TAVILY_API_KEY || '';
    const exaApiKey = process.env.EXA_API_KEY || '';
    const model = process.env.OPENROUTER_MODEL || settings.openrouter.model;
    if (!apiKey) {
      throw new Error('缺少 OPENROUTER_API_KEY。如仅想本地预览页面效果，请运行 npm run generate:demo。');
    }

    const activeSections = getSectionsForWeekday(dateInfo.weekdayEn);
    const onlySectionId = String(process.env.ONLY_SECTION || '').trim();
    const historyCutoff = subtractDaysIso(dateInfo.isoDate, Number(settings.quality.historyDays || 7));
    const historyEvents = await loadHistory(historyCutoff, dateInfo.isoDate);
    console.log(`已加载过去 ${settings.quality.historyDays || 7} 天去重历史：共 ${historyEvents.length} 条已播事件（已自动核对近期成稿文件）`);

    if (onlySectionId) {
      const targetMeta = SECTIONS_BY_ID.get(onlySectionId);
      if (!targetMeta) {
        throw new Error(`未知板块 ID：${onlySectionId}`);
      }
      let existingIssue;
      try {
        existingIssue = JSON.parse(await fs.readFile(todayIssuePath, 'utf8'));
      } catch {
        throw new Error(`未找到今日成稿文件（${dateInfo.isoDate}.json），无法单独刷新板块；请先留空 only_section 跑一次完整版。`);
      }
      const coveredToday = [];
      const sectionsData = [];
      for (const sec of existingIssue.sections || []) {
        if (sec.id === onlySectionId) continue;
        for (const item of sec.items || []) {
          if (item.titleKey || item.text) {
            coveredToday.push({
              date: dateInfo.isoDate,
              sectionId: sec.id,
              titleKey: item.titleKey || String(item.text || '').slice(0, 28),
              snippet: String(item.text || '').slice(0, 360),
            });
          }
        }
        sectionsData.push({
          sectionId: sec.id,
          sectionName: sec.name,
          items: sec.items || [],
          qa: sec.qa || {
            sectionId: sec.id,
            sectionName: sec.name,
            passed: true,
            itemCount: (sec.items || []).length,
            minItems: 1,
            charCount: 0,
            minChars: 0,
            retriesUsed: 0,
            issues: [],
          },
        });
      }

      console.log(`单板块刷新模式：仅重跑「${targetMeta.name}」，其余 ${sectionsData.length} 个板块原样保留。`);
      const refreshed = await runRadarAndDraft({
        section: targetMeta,
        dateInfo,
        settings,
        apiKey,
        model,
        geminiApiKey,
        tavilyApiKey,
        exaApiKey,
        coveredToday,
        historyEvents,
      });

      const oldIdx = (existingIssue.sections || []).findIndex((s) => s.id === onlySectionId);
      if (oldIdx >= 0 && oldIdx <= sectionsData.length) {
        sectionsData.splice(oldIdx, 0, refreshed);
      } else {
        sectionsData.push(refreshed);
      }

      const transitions = {};
      for (const sec of existingIssue.sections || []) {
        if (sec.transition) transitions[sec.id] = sec.transition;
      }
      const glue = {
        opening: existingIssue.opening || '',
        transitions,
        closing: existingIssue.closing || '',
      };

      const refreshedCovered = [];
      for (const s of sectionsData) {
        if (s.sectionId === 'weekly-recap') continue;
        for (const item of s.items || []) {
          if (item.titleKey || item.text) {
            refreshedCovered.push({
              date: dateInfo.isoDate,
              sectionId: s.sectionId,
              titleKey: item.titleKey || String(item.text || '').slice(0, 28),
              snippet: String(item.text || '').slice(0, 360),
            });
          }
        }
      }
      await saveHistory([...historyEvents.filter((e) => e.date !== dateInfo.isoDate), ...refreshedCovered]);

      const issue = assembleIssue({
        dateInfo,
        settings,
        sectionsData,
        glue,
        gapAdded: existingIssue.qa?.gapCheckAdded || 0,
        modelUsed: existingIssue.modelUsed || model,
        isDemo: false,
      });
      await fs.writeFile(todayIssuePath, JSON.stringify(issue, null, 2), 'utf8');
      const rebuilt = await rebuildSiteArtifacts();
      console.log(`=== 单板块刷新完成！${targetMeta.name} 现有 ${refreshed.items.length} 条 | 全期共 ${issue.qa.totalItems} 条 | 书源共 ${rebuilt.issueCount} 期 ===`);
      return;
    }

    console.log(`今日按顺序执行 ${activeSections.length} 个板块：${activeSections.map((s) => s.name).join(' → ')}`);
    const freeEngines = [
      tavilyApiKey ? 'Tavily' : '',
      exaApiKey ? 'Exa' : '',
      geminiApiKey ? 'Gemini搜索' : '',
    ].filter(Boolean);
    console.log(
      `免费搜索通道：${freeEngines.length ? freeEngines.join(' + ') : '未配置（可免费申请 Tavily/Exa 密钥零元增强鲜活度）'} ｜ 免费RSS：已开启`
    );

    const coveredToday = [];
    const sectionsData = [];

    for (const section of activeSections) {
      try {
        const secResult = await runRadarAndDraft({
          section,
          dateInfo,
          settings,
          apiKey,
          model,
          geminiApiKey,
          tavilyApiKey,
          exaApiKey,
          coveredToday,
          historyEvents,
        });
        sectionsData.push(secResult);
        if (section.id !== 'weekly-recap') {
          for (const item of secResult.items) {
            if (item.titleKey || item.text) {
              coveredToday.push({
                date: dateInfo.isoDate,
                sectionId: section.id,
                titleKey: item.titleKey || String(item.text || '').slice(0, 28),
                snippet: String(item.text || '').slice(0, 360),
              });
            }
          }
        }
      } catch (err) {
        console.error(`  [板块异常隔离] ${section.name} 失败：${err.message}`);
        sectionsData.push({
          sectionId: section.id,
          sectionName: section.name,
          items: [],
          qa: {
            sectionId: section.id,
            sectionName: section.name,
            passed: false,
            itemCount: 0,
            minItems: section.minItems,
            charCount: 0,
            minChars: section.minChars,
            deepCount: 0,
            retriesUsed: 0,
            issues: [`本板块采编异常：${err.message}`],
          },
        });
      }
    }

    const totalDraftItems = sectionsData.reduce((sum, s) => sum + s.items.length, 0);
    if (totalDraftItems === 0) {
      throw new Error('所有板块均未获取到新闻，已中止发布以免覆盖已有内容。');
    }

    let gapAdded = 0;
    if (settings.quality.enableGapCheck) {
      try {
        gapAdded = await runGapCheck({
          sectionsData,
          dateInfo,
          settings,
          apiKey,
          model,
          geminiApiKey,
          tavilyApiKey,
          exaApiKey,
          coveredToday,
          historyEvents,
        });
      } catch (err) {
        console.warn(`  [漏网复核异常跳过] ${err.message}`);
      }
    }

    let glue;
    try {
      glue = await runMasterEditor({ sectionsData, dateInfo, settings, apiKey, model });
    } catch (err) {
      console.warn(`  [总主编串联异常，启用自然兜底模板] ${err.message}`);
      glue = buildFallbackGlue(sectionsData, dateInfo, settings);
    }

    // Save 7-day rolling cross-day deduplication memory
    const nextHistory = [
      ...historyEvents.filter((e) => e.date !== dateInfo.isoDate),
      ...coveredToday,
    ];
    await saveHistory(nextHistory);

    result = { sectionsData, glue, gapAdded, modelUsed: model };
  }

  const issue = assembleIssue({
    dateInfo,
    settings,
    ...result,
    isDemo: IS_DEMO,
  });

  const issuePath = path.join(ISSUES_DIR, `${issue.date}.json`);
  await fs.writeFile(issuePath, JSON.stringify(issue, null, 2), 'utf8');

  const rebuilt = await rebuildSiteArtifacts();
  console.log(`=== 完成！已写入 ${issuePath} ===`);
  console.log(
    `体检汇总：${issue.qa.totalItems} 条 | ${issue.qa.totalChars} 字 | 预计朗读 ${issue.qa.estimatedMinutes} 分钟 | 晓晓清洗修正 ${issue.qa.sanitizer.fixes} 处 | 残留空行 ${issue.qa.sanitizer.blankLineCount} 处 | 书源目录共 ${rebuilt.issueCount} 期`
  );
}

main().catch((err) => {
  console.error('[采编流水线失败]', err);
  process.exit(1);
});
