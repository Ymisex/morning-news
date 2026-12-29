import { isBlockedSource } from '../../config/blocklist.mjs';

const SEARCH_TIMEOUT_MS = 15000;

let tavilyExhausted = false;
let exaExhausted = false;

/**
 * Free-tier AI search via Tavily (1,000 credits/mo, no credit card).
 * Returns clean extracted snippets ideal for news briefings.
 */
export async function searchTavily({
  apiKey,
  query,
  topic = 'news',
  maxResults = 6,
  days = 2,
  sectionId = '',
}) {
  if (!apiKey || tavilyExhausted) return [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SEARCH_TIMEOUT_MS);
  try {
    const res = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        api_key: apiKey,
        query,
        topic,
        search_depth: 'basic',
        max_results: maxResults,
        days,
        include_answer: false,
        include_raw_content: false,
      }),
    });

    if (!res.ok) {
      if (res.status === 401 || res.status === 403 || res.status === 429 || res.status === 432) {
        tavilyExhausted = true;
      }
      throw new Error(`Tavily HTTP ${res.status}`);
    }

    const data = await res.json();
    return (data.results || [])
      .filter((item) => item.title && !isBlockedSource({ url: item.url, sourceName: extractDomainLabel(item.url), title: item.title, sectionId }))
      .map((item) => ({
        provider: 'Tavily搜索',
        source: extractDomainLabel(item.url),
        title: String(item.title || '').trim(),
        summary: String(item.content || '').replace(/\s+/g, ' ').trim().slice(0, 360),
        publishedAt: item.published_date || '',
      }));
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Free-tier neural search via Exa ($10/mo free credits, ~2,500 lite searches, no card).
 * Great for discovering cross-disciplinary serendipity stories and deep reporting.
 */
export async function searchExa({
  apiKey,
  query,
  numResults = 5,
  daysBack = 14,
  sectionId = '',
}) {
  if (!apiKey || exaExhausted) return [];

  const startPublishedDate = new Date(Date.now() - daysBack * 24 * 3600 * 1000).toISOString();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SEARCH_TIMEOUT_MS);
  try {
    const res = await fetch('https://api.exa.ai/search', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        query,
        type: 'auto',
        numResults,
        startPublishedDate,
        contents: {
          highlights: { numSentences: 3 },
        },
      }),
    });

    if (!res.ok) {
      if (res.status === 401 || res.status === 402 || res.status === 403 || res.status === 429) {
        exaExhausted = true;
      }
      throw new Error(`Exa HTTP ${res.status}`);
    }

    const data = await res.json();
    return (data.results || [])
      .filter((item) => item.title && !isBlockedSource({ url: item.url, sourceName: extractDomainLabel(item.url), title: item.title, sectionId }))
      .map((item) => ({
        provider: 'Exa语义搜索',
        source: extractDomainLabel(item.url),
        title: String(item.title || '').trim(),
        summary: Array.isArray(item.highlights)
          ? item.highlights.join(' ').replace(/\s+/g, ' ').trim().slice(0, 380)
          : String(item.text || '').replace(/\s+/g, ' ').trim().slice(0, 380),
        publishedAt: item.publishedDate || '',
      }));
  } finally {
    clearTimeout(timer);
  }
}

function extractDomainLabel(rawUrl = '') {
  try {
    const host = new URL(rawUrl).hostname.replace(/^www\./, '');
    const map = {
      'reuters.com': '路透社',
      'apnews.com': '美联社',
      'bbc.com': '英国广播公司',
      'bbc.co.uk': '英国广播公司',
      'nytimes.com': '纽约时报',
      'wsj.com': '华尔街日报',
      'ft.com': '金融时报',
      'bloomberg.com': '彭博社',
      'theguardian.com': '卫报',
      'asia.nikkei.com': '日经亚洲',
      'channelnewsasia.com': '亚洲新闻台',
      'zaobao.com.sg': '联合早报',
      'cna.com.tw': '中央社',
      'dw.com': '德国之声',
      'rfi.fr': '法广中文网',
      'rfa.org': '自由亚洲电台',
      'voachinese.com': '美国之音中文网',
      'theinitium.com': '端传媒',
      'twreporter.org': '报道者',
      'thenewslens.com': '关键评论网',
      'hongkongfp.com': '香港自由新闻',
      'chinadigitaltimes.net': '中国数字时代',
      'hrichina.org': '中国人权',
      'teacherli.org': '雪花新闻',
      'wqw2010.blogspot.com': '维权网',
      'msguancha.com': '民生观察',
      'abc.net.au': '澳大利亚广播公司',
      'sbs.com.au': '澳大利亚特别广播服务',
      'lemonde.fr': '法国世界报',
      'japantimes.co.jp': '日本时报',
      'yna.co.kr': '韩联社',
      'en.yna.co.kr': '韩联社',
      'asahi.com': '朝日新闻',
      'mainichi.jp': '每日新闻',
      'nikkei.com': '日本经济新闻',
      'elpais.com': '西班牙国家报',
      'spiegel.de': '德国明镜周刊',
      'wired.com': '连线杂志',
      'economist.com': '经济学人',
      'bis.org': '国际清算银行',
      'restofworld.org': 'Rest of World',
      'sifted.eu': 'Sifted',
      'itmedia.co.jp': 'ITmedia',
      'spektrum.de': '德国光谱科学',
      '4gamer.net': '4Gamer',
      'gnn.gamer.com.tw': '巴哈姆特',
      'science.org': '科学杂志',
      'techcrunch.com': 'TechCrunch',
      'theverge.com': 'The Verge',
      'technologyreview.com': '麻省理工科技评论',
      'nature.com': '自然杂志',
      'science.org': '科学杂志',
      'quantamagazine.org': '量子杂志',
      'animenewsnetwork.com': '动画新闻网',
      'caixin.com': '财新网',
      'infzm.com': '南方周末',
    };
    return map[host] || host;
  } catch {
    return '公开报道';
  }
}

/**
 * Runs a batch of free searches using Tavily and/or Exa, deduplicates results,
 * and formats them into compact context snippets for LLM curation.
 */
export async function runFreeWebQueries({
  queries = [],
  tavilyApiKey = '',
  exaApiKey = '',
  preferExa = false,
  topic = 'news',
  days = 2,
  maxPerQuery = 5,
  sectionId = '',
}) {
  if ((!tavilyApiKey || tavilyExhausted) && (!exaApiKey || exaExhausted)) {
    return { items: [], usedProviders: [] };
  }

  const usedProviders = new Set();
  const collected = [];

  for (const query of queries) {
    let got = [];
    const order = preferExa ? ['exa', 'tavily'] : ['tavily', 'exa'];

    for (const engine of order) {
      if (got.length > 0) break;
      try {
        if (engine === 'tavily' && tavilyApiKey && !tavilyExhausted) {
          got = await searchTavily({ apiKey: tavilyApiKey, query, topic, maxResults: maxPerQuery, days, sectionId });
          if (got.length > 0) usedProviders.add('Tavily');
        } else if (engine === 'exa' && exaApiKey && !exaExhausted) {
          got = await searchExa({ apiKey: exaApiKey, query, numResults: maxPerQuery, daysBack: Math.max(days, 7), sectionId });
          if (got.length > 0) usedProviders.add('Exa');
        }
      } catch (err) {
        console.warn(`    [免费搜索 ${engine} 提示] ${err.message}`);
      }
    }
    collected.push(...got);
  }

  const seen = new Set();
  const unique = [];
  for (const item of collected) {
    const key = item.title.toLowerCase().replace(/[\s\p{P}]+/gu, '').slice(0, 42);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }

  return { items: unique, usedProviders: [...usedProviders] };
}

export function formatSearchDigest(items) {
  return items
    .map((item, idx) => {
      const dateStr = item.publishedAt ? String(item.publishedAt).slice(0, 10) : '近期';
      return `${idx + 1}. [${item.source}｜${item.provider}]（${dateStr}）${item.title}｜${item.summary}`;
    })
    .join('\n');
}
