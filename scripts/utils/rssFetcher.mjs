import { isBlockedSource } from '../../config/blocklist.mjs';

const RSS_TIMEOUT_MS = 10000;

function decodeXml(input = '') {
  return String(input)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    })
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pickTag(block, tagNames) {
  for (const tag of tagNames) {
    const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
    const m = block.match(re);
    if (m) return decodeXml(m[1]);
  }
  return '';
}

function pickSourceTag(block) {
  const m = block.match(/<source(?:\s+[^>]*url=["']([^"']+)["'][^>]*)?>([\s\S]*?)<\/source>/i);
  if (!m) return { url: '', name: '' };
  return { url: decodeXml(m[1] || ''), name: decodeXml(m[2] || '') };
}

function parseFeedXml(xmlText, feedName, sectionId = '', isAggregator = false) {
  // Supports RSS 2.0 (<item>), RDF/RSS 1.0 (<item>), and Atom (<entry>)
  const blocks = xmlText.match(/<(?:item|entry)(?:\s[^>]*)?>[\s\S]*?<\/(?:item|entry)>/gi) || [];
  const items = [];

  for (const block of blocks) {
    const title = pickTag(block, ['title']);
    if (!title) continue;

    const sourceTag = pickSourceTag(block);
    const link = pickTag(block, ['link']);
    // Only trust <source> text as outlet name on aggregator feeds (e.g. Google News);
    // direct feeds like RFI sometimes put photo credits inside <source>.
    const resolvedSource = (isAggregator && sourceTag.name) ? sourceTag.name : feedName;
    if (
      isBlockedSource({
        url: sourceTag.url || link,
        sourceName: isAggregator ? (sourceTag.name || '') : feedName,
        title,
        sectionId,
      })
    ) {
      continue;
    }

    const descRaw = pickTag(block, ['description', 'summary', 'content:encoded', 'content']);
    const pubRaw = pickTag(block, ['pubDate', 'dc:date', 'published', 'updated']);
    const pubDate = pubRaw ? new Date(pubRaw) : null;
    const timestamp = pubDate && !Number.isNaN(pubDate.getTime()) ? pubDate.getTime() : 0;

    items.push({
      source: resolvedSource,
      title: title.slice(0, 180),
      summary: descRaw.slice(0, 260),
      publishedAt: timestamp ? new Date(timestamp).toISOString() : '',
      timestamp,
    });
  }

  return items;
}

async function fetchSingleFeed(feed, sectionId = '') {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RSS_TIMEOUT_MS);
  try {
    const res = await fetch(feed.url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; MorningPulseNews/1.0; +https://github.com)',
        Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const xml = await res.text();
    const isAggregator = /news\.google\.com/i.test(String(feed.url || ''));
    return parseFeedXml(xml, feed.name, sectionId, isAggregator);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetches all free RSS/Atom feeds configured for a section concurrently,
 * filters by recency window, deduplicates by normalized headline, and returns
 * a compact, cost-efficient digest ready for LLM curation & narration.
 */
export async function fetchSectionRss(sectionConfig, { sectionId = '' } = {}) {
  if (!sectionConfig || !Array.isArray(sectionConfig.feeds) || sectionConfig.feeds.length === 0) {
    return { items: [], okFeeds: 0, failedFeeds: [] };
  }

  const cutoffMs = Date.now() - (sectionConfig.windowHours || 36) * 3600 * 1000;
  const maxPerFeed = Number(sectionConfig.maxPerFeed || 12);
  const maxTotal = Number(sectionConfig.maxTotal || 60);

  const settled = await Promise.allSettled(
    sectionConfig.feeds.map(async (feed) => ({
      feed,
      items: await fetchSingleFeed(feed, sectionId),
    }))
  );

  const collected = [];
  const buckets = [];
  let okFeeds = 0;
  const failedFeeds = [];

  for (let i = 0; i < settled.length; i += 1) {
    const res = settled[i];
    const feed = sectionConfig.feeds[i];
    if (res.status === 'rejected') {
      failedFeeds.push(`${feed.name}(${res.reason?.message || 'err'})`);
      continue;
    }
    okFeeds += 1;
    const perFeedLimit = Number(feed.max || maxPerFeed);
    const recent = res.value.items
      .filter((item) => !item.timestamp || item.timestamp >= cutoffMs)
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
      .slice(0, perFeedLimit);

    // If strict recency left fewer than 2 items (e.g., slower weekly feed), keep top 3 latest
    const chosen = recent.length >= 2 ? recent : res.value.items.slice(0, Math.min(3, perFeedLimit));
    buckets.push(chosen);
  }

  // Round-robin across feeds so fast high-volume feeds never crowd out other language editions
  let round = 0;
  let addedInRound = true;
  while (addedInRound) {
    addedInRound = false;
    for (const bucket of buckets) {
      if (round < bucket.length) {
        collected.push(bucket[round]);
        addedInRound = true;
      }
    }
    round += 1;
  }

  // Deduplicate by normalized title while preserving round-robin language diversity
  const seen = new Set();
  const unique = [];
  for (const item of collected) {
    const key = item.title.toLowerCase().replace(/[\s\p{P}]+/gu, '').slice(0, 42);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
    if (unique.length >= maxTotal) break;
  }
  unique.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

  return { items: unique, okFeeds, failedFeeds };
}

export function formatRssDigest(items) {
  return items
    .map((item, idx) => {
      const dateStr = item.publishedAt ? item.publishedAt.slice(0, 16).replace('T', ' ') : '近期';
      const summaryPart = item.summary ? `｜摘要：${item.summary}` : '';
      return `${idx + 1}. [${item.source}]（${dateStr}）${item.title}${summaryPart}`;
    })
    .join('\n');
}
