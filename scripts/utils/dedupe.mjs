const STOP_CHARS = new Set(['的', '了', '在', '与', '和', '及', '或', '被', '将', '已', '为', '于', '对', '等', '把', '从', '向', '并', '而', '就', '再', '更', '称', '说', '表示', '报道', '消息', '最新', '今日', '昨天', '中国', '美国', '大陆', '政府', '事件', '相关', '官方', '人员', '当地', '目前', '尚未', '作出', '回应', '引发', '关注']);

// Only truly explicit new-event progression phrases justify keeping a story that matched yesterday.
// NEVER include generic words like "回应"/"通报"/"突破" because "尚未作出回应" appears in almost every article!
const PROGRESS_WORDS = [
  '最新进展',
  '后续进展',
  '今日再次',
  '再度爆发',
  '二审改判',
  '一审宣判',
  '正式宣判',
  '刑满出狱',
  '宣布辞职',
  '撤销指控',
  '达成停火',
  '签署协议',
  'new development',
  'follow-up',
];

export function normalizeText(raw = '') {
  return String(raw || '')
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/（示例）|\(示例\)/g, '')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractTokens(raw = '') {
  const norm = normalizeText(raw);
  const tokens = new Set();

  for (const w of norm.split(' ')) {
    if (/^[a-z0-9]{2,}$/.test(w)) tokens.add(w);
  }

  const cjk = norm.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]+/gu) || [];
  for (const seg of cjk) {
    const clean = [...seg].filter((ch) => !STOP_CHARS.has(ch)).join('');
    if (clean.length === 1) {
      tokens.add(clean);
      continue;
    }
    for (let i = 0; i < clean.length - 1; i += 1) {
      tokens.add(clean.slice(i, i + 2));
    }
  }
  return tokens;
}

export function similarityScore(textA, textB) {
  const a = textA instanceof Set ? textA : extractTokens(textA);
  const b = textB instanceof Set ? textB : extractTokens(textB);
  if (!a.size || !b.size) return 0;

  let inter = 0;
  let sharedExact = 0;
  for (const tok of a) {
    if (b.has(tok)) {
      inter += 1;
      if (/^[a-z0-9]{2,}$/.test(tok)) sharedExact += 1;
    }
  }
  if (inter === 0) return 0;
  const union = a.size + b.size - inter;
  const jaccard = union > 0 ? inter / union : 0;
  const overlap = inter / Math.min(a.size, b.size);
  const boost = Math.min(0.1, sharedExact * 0.05);
  return jaccard * 0.45 + overlap * 0.55 + boost;
}

export function hasProgressSignal(text = '') {
  const lower = String(text || '').toLowerCase();
  return PROGRESS_WORDS.some((w) => lower.includes(w));
}

function buildEntryIndex(entries) {
  return (entries || [])
    .map((e) => {
      const label = String(e.titleKey || e.title || '').trim();
      const extra = String(e.fullText || e.text || e.snippet || '').trim();
      if (!label) return null;
      return {
        date: e.date || '',
        sectionId: e.sectionId || '',
        label,
        titleTokens: extractTokens(label),
        bodyTokens: extractTokens(`${label} ${extra.slice(0, 360)}`),
      };
    })
    .filter(Boolean);
}

/**
 * Checks whether a candidate matches any previously broadcast event,
 * comparing both headline and full-paragraph token sets so split sub-stories
 * extracted during retries (e.g. Beijing Daxing wages, Tan Binglin, Falun Gong
 * sentencing, GFW ranking) are caught reliably.
 */
export function findDuplicateMatch(candidateTitle, candidateBody, indexedEntries, { titleThreshold = 0.42, bodyThreshold = 0.22, minSharedBodyTokens = 8 } = {}) {
  const titleTokens = extractTokens(candidateTitle);
  const bodyTokens = extractTokens(`${candidateTitle} ${String(candidateBody || '').slice(0, 360)}`);
  if (titleTokens.size < 2 && bodyTokens.size < 4) return null;

  let best = null;
  let bestScore = 0;
  for (const entry of indexedEntries) {
    const tScore = similarityScore(titleTokens, entry.titleTokens);
    const bScore = similarityScore(bodyTokens, entry.bodyTokens);
    const crossScore = similarityScore(titleTokens, entry.bodyTokens);

    let sharedBody = 0;
    for (const tok of bodyTokens) {
      if (entry.bodyTokens.has(tok)) sharedBody += 1;
    }

    const hitTitle = tScore >= titleThreshold;
    const hitBody = bScore >= bodyThreshold && sharedBody >= minSharedBodyTokens;
    const hitCross = crossScore >= 0.4 && titleTokens.size >= 4 && sharedBody >= 5;

    if (hitTitle || hitBody || hitCross) {
      const score = Math.max(tScore, bScore, crossScore * 0.9);
      if (score > bestScore) {
        bestScore = score;
        best = { ...entry, score: Math.round(score * 100) / 100 };
      }
    }
  }
  return best;
}

/**
 * Filters raw RSS / free-search candidates against prior days' broadcast history
 * before they even reach the LLM prompt.
 */
export function filterSourcePoolByHistory(rawItems, historyEvents, { threshold = 0.5 } = {}) {
  if (!Array.isArray(rawItems) || rawItems.length === 0 || !Array.isArray(historyEvents) || historyEvents.length === 0) {
    return { kept: rawItems || [], droppedCount: 0, droppedSamples: [] };
  }

  const index = buildEntryIndex(historyEvents);
  const kept = [];
  const droppedSamples = [];

  for (const item of rawItems) {
    const title = String(item.title || '');
    const match = findDuplicateMatch(title, item.summary || '', index, {
      titleThreshold: threshold,
      bodyThreshold: 0.44,
    });
    if (match && !hasProgressSignal(title)) {
      droppedSamples.push(`${title.slice(0, 28)} ≈ [${match.date}] ${match.label.slice(0, 20)} (${match.score})`);
      continue;
    }
    kept.push(item);
  }

  return { kept, droppedCount: droppedSamples.length, droppedSamples };
}

/**
 * Hard post-draft deduplication against both today's earlier sections/items
 * (including within the same section across retries!) and prior days' history.
 */
export function deduplicateDraftItems(
  items,
  coveredToday,
  historyEvents,
  { todayTitleThreshold = 0.36, todayBodyThreshold = 0.21, historyTitleThreshold = 0.48, historyBodyThreshold = 0.3 } = {}
) {
  const todayIndex = buildEntryIndex(coveredToday);
  const historyIndex = buildEntryIndex(historyEvents);
  const kept = [];
  const removed = [];

  for (const item of items || []) {
    const key = String(item.titleKey || '').trim() || String(item.text || '').slice(0, 32);
    const body = String(item.text || '').trim();

    if (body.length < 30) {
      removed.push({ reason: '内容残缺过短', titleKey: key, matched: '', score: 0 });
      continue;
    }

    // Same-day check: STRICT, never exempted by progress words!
    const dupToday = findDuplicateMatch(key, body, todayIndex, {
      titleThreshold: todayTitleThreshold,
      bodyThreshold: todayBodyThreshold,
    });
    if (dupToday) {
      removed.push({ reason: '当日重复', titleKey: key, matched: dupToday.label, score: dupToday.score });
      continue;
    }

    // Cross-day check: exempt ONLY when headline/text explicitly signals genuine new progression
    const dupHistory = findDuplicateMatch(key, body, historyIndex, {
      titleThreshold: historyTitleThreshold,
      bodyThreshold: historyBodyThreshold,
    });
    if (dupHistory && !hasProgressSignal(key)) {
      removed.push({ reason: `与${dupHistory.date}重复`, titleKey: key, matched: dupHistory.label, score: dupHistory.score });
      continue;
    }

    kept.push(item);
    todayIndex.push({
      date: 'today',
      sectionId: '',
      label: key,
      titleTokens: extractTokens(key),
      bodyTokens: extractTokens(`${key} ${body.slice(0, 360)}`),
    });
  }

  return { kept, removed };
}
