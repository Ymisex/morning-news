const STOP_CHARS = new Set(['的', '了', '在', '与', '和', '及', '或', '被', '将', '已', '为', '于', '对', '等', '把', '从', '向', '并', '而', '就', '再', '更', '称', '说', '表示', '报道', '消息', '最新', '今日', '昨天', '中国', '美国', '大陆', '政府', '事件', '相关']);
const PROGRESS_WORDS = ['最新进展', '后续进展', '回应', '升级', '再发', '今日再次', '二审', '宣判', '通报', '突破', '签署', '撤销', '辞职', '爆发', 'update', 'latest', 'follow-up', 'new development', 'responds'];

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
      const extra = String(e.snippet || '').trim();
      if (!label) return null;
      return {
        date: e.date || '',
        sectionId: e.sectionId || '',
        label,
        tokens: extractTokens(`${label} ${extra.slice(0, 60)}`),
        titleTokens: extractTokens(label),
      };
    })
    .filter(Boolean);
}

/**
 * Checks whether a candidate matches any previously broadcast event.
 */
export function findDuplicateMatch(candidateText, indexedEntries, threshold = 0.52) {
  const candTokens = extractTokens(candidateText);
  if (candTokens.size < 3) return null;

  let best = null;
  let bestScore = 0;
  for (const entry of indexedEntries) {
    const s1 = similarityScore(candTokens, entry.titleTokens);
    const s2 = similarityScore(candTokens, entry.tokens);
    const score = Math.max(s1, s2 * 0.94);
    if (score >= threshold && score > bestScore) {
      bestScore = score;
      best = { ...entry, score: Math.round(score * 100) / 100 };
    }
  }
  return best;
}

/**
 * Filters raw RSS / free-search candidates against prior days' broadcast history
 * before they even reach the LLM prompt.
 */
export function filterSourcePoolByHistory(rawItems, historyEvents, { threshold = 0.52 } = {}) {
  if (!Array.isArray(rawItems) || rawItems.length === 0 || !Array.isArray(historyEvents) || historyEvents.length === 0) {
    return { kept: rawItems || [], droppedCount: 0, droppedSamples: [] };
  }

  const index = buildEntryIndex(historyEvents);
  const kept = [];
  const droppedSamples = [];

  for (const item of rawItems) {
    const title = String(item.title || '');
    const match = findDuplicateMatch(title, index, threshold);
    // Drop clear repeats from prior days unless it explicitly signals fresh progression
    if (match && !hasProgressSignal(title)) {
      droppedSamples.push(`${title.slice(0, 28)} ≈ [${match.date}] ${match.label.slice(0, 20)} (${match.score})`);
      continue;
    }
    kept.push(item);
  }

  return { kept, droppedCount: droppedSamples.length, droppedSamples };
}

/**
 * Hard post-draft deduplication against both today's earlier sections and
 * prior days' broadcast history (keeping items only if genuinely new or
 * carrying explicit progression on major stories).
 */
export function deduplicateDraftItems(items, coveredToday, historyEvents, { todayThreshold = 0.5, historyThreshold = 0.56 } = {}) {
  const todayIndex = buildEntryIndex(coveredToday);
  const historyIndex = buildEntryIndex(historyEvents);
  const kept = [];
  const removed = [];

  for (const item of items || []) {
    const key = String(item.titleKey || '').trim() || String(item.text || '').slice(0, 32);
    const fullCheck = `${key} ${String(item.text || '').slice(0, 80)}`;

    const dupToday = findDuplicateMatch(fullCheck, todayIndex, todayThreshold);
    if (dupToday) {
      removed.push({ reason: '当日跨板块重复', titleKey: key, matched: dupToday.label, score: dupToday.score });
      continue;
    }

    const dupHistory = findDuplicateMatch(key, historyIndex, historyThreshold);
    const hasNewUpdate = hasProgressSignal(item.text || '');
    if (dupHistory && !hasNewUpdate) {
      removed.push({ reason: `与${dupHistory.date}重复`, titleKey: key, matched: dupHistory.label, score: dupHistory.score });
      continue;
    }

    kept.push(item);
    // Also deduplicate within the same section
    todayIndex.push({
      date: 'today',
      sectionId: '',
      label: key,
      tokens: extractTokens(fullCheck),
      titleTokens: extractTokens(key),
    });
  }

  return { kept, removed };
}
