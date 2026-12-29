const TIMEOUT_MS = 180000;

function stripMarkdownFence(rawText) {
  const fenced = rawText.match(/```(?:json|text|markdown)?\s*([\s\S]*?)```/i);
  return fenced ? fenced[1].trim() : rawText.trim();
}

/**
 * Repairs common LLM JSON formatting glitches (trailing commas, raw newlines
 * inside strings, stray smart quotes) before falling back to strict parsing.
 */
function repairJsonCandidate(text) {
  let s = String(text || '').trim();
  // Remove BOM and non-printable control chars except \n \r \t
  s = s.replace(/^\uFEFF/, '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  // Remove trailing commas before } or ]
  s = s.replace(/,\s*([}\]])/g, '$1');
  // Replace unescaped literal newlines/tabs inside double-quoted JSON strings
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
      } else if (ch === '\\') {
        out += ch;
        escaped = true;
      } else if (ch === '"') {
        out += ch;
        inString = false;
      } else if (ch === '\n' || ch === '\r') {
        out += ' ';
      } else if (ch === '\t') {
        out += ' ';
      } else {
        out += ch;
      }
    } else {
      out += ch;
      if (ch === '"') inString = true;
    }
  }
  return out;
}

export function extractJsonObject(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('模型返回内容为空。');
  }
  const text = stripMarkdownFence(rawText);
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error(`无法定位 JSON 对象，开头片段：${text.slice(0, 180)}`);
  }

  const slice = text.slice(start, end + 1);
  try {
    return JSON.parse(slice);
  } catch {
    // Second pass: repair trailing commas and raw newlines inside strings
    const repaired = repairJsonCandidate(slice);
    try {
      return JSON.parse(repaired);
    } catch (err2) {
      // Third pass: escape stray unescaped inner ASCII double quotes heuristically
      const relaxed = repaired.replace(/:\s*"([^"]*)"(?=\s*[,}\]])/g, (full) => full);
      try {
        return JSON.parse(relaxed);
      } catch {
        throw new Error(`JSON 解析与修复均失败：${err2.message}；片段：${slice.slice(0, 220)}`);
      }
    }
  }
}

/**
 * Parses crash-proof plain-text block protocol (`<<<ITEM>>>` separated)
 * for long news drafts where huge JSON arrays frequently break on commas/quotes.
 * Falls back cleanly to JSON parsing if the model answered in JSON anyway.
 */
export function parseDraftItems(rawText) {
  if (!rawText || typeof rawText !== 'string') return [];
  const cleaned = stripMarkdownFence(rawText);

  if (cleaned.includes('<<<ITEM>>>')) {
    const blocks = cleaned.split(/<<<ITEM>>>/g).map((b) => b.trim()).filter(Boolean);
    const items = [];
    for (const block of blocks) {
      const getField = (labelPattern) => {
        const re = new RegExp(`(?:^|\\n)(?:${labelPattern})\\s*[：:]\\s*([\\s\\S]*?)(?=\\n(?:类别|分类|层级|重要度|事件名|标题|信源|来源|正文|内容)\\s*[：:]|<<<END>>>|$)`);
        const m = block.match(re);
        return m ? m[1].replace(/\s*<<<END>>>\s*/g, '').trim() : '';
      };

      const category = getField('类别|分类') || '要闻';
      const tierRaw = getField('层级|重要度');
      const tier = /deep|重点|深讲|头条/.test(tierRaw) ? 'deep' : 'brief';
      const titleKey = getField('事件名|标题');
      const sourcesRaw = getField('信源|来源');
      const text = getField('正文|内容')
        .replace(/<<<END>>>/g, '')
        .replace(/[\r\n]+/g, ' ')
        .trim();

      const sources = sourcesRaw
        ? sourcesRaw.split(/[、,，/；;\s]+/).map((s) => s.trim()).filter(Boolean)
        : [];

      if (text && text.length >= 25) {
        items.push({
          category,
          tier,
          titleKey: titleKey || text.slice(0, 22),
          text,
          sources,
        });
      }
    }
    if (items.length > 0) return items;
  }

  // Fallback: try JSON extraction
  try {
    const parsed = extractJsonObject(rawText);
    if (Array.isArray(parsed.items)) {
      return parsed.items.filter((i) => i && String(i.text || '').trim().length >= 20);
    }
  } catch {
    // Continue to paragraph-level rescue below
  }

  // Last-resort rescue: split plain paragraphs that look like full news items
  const paragraphs = cleaned
    .split(/\n+/)
    .map((p) => p.replace(/^(?:正文|内容|[-*•\d.、]+)\s*[：:]?\s*/, '').trim())
    .filter((p) => p.length >= 60 && !p.startsWith('{') && !p.startsWith('}') && !p.startsWith('```'));

  return paragraphs.map((p) => ({
    category: '综合要闻',
    tier: p.length >= 200 ? 'deep' : 'brief',
    titleKey: p.slice(0, 22),
    text: p,
    sources: [],
  }));
}

/**
 * Parses radar candidate list using robust block format or JSON fallback.
 */
export function parseRadarCandidates(rawText) {
  if (!rawText || typeof rawText !== 'string') return [];
  try {
    const parsed = extractJsonObject(rawText);
    if (Array.isArray(parsed.candidates)) {
      return parsed.candidates.filter((c) => c && (c.titleKey || c.newAngle));
    }
  } catch {
    // Fall back to line-based parsing
  }

  const lines = stripMarkdownFence(rawText)
    .split(/\n+/)
    .map((l) => l.replace(/^[-*•\d.、\s]+/, '').trim())
    .filter((l) => l.length >= 12 && !l.startsWith('{') && !l.startsWith('}'));

  return lines.slice(0, 35).map((line) => ({
    titleKey: line.slice(0, 26),
    category: '热点',
    tier: 'brief',
    sources: [],
    newAngle: line,
  }));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Calls OpenRouter Chat Completions API with optional server-side
 * `openrouter:web_search` tool and resilient fallbacks.
 */
export async function callOpenRouter({
  apiKey,
  baseUrl = 'https://openrouter.ai/api/v1',
  model,
  fallbackModel = '',
  messages,
  enableWebSearch = false,
  webSearchMode = 'server-tool', // 'server-tool' | 'plugin'
  webSearchMaxResults = 5,
  webSearchMaxTotalResults = 15,
  reasoningEffort = 'low',
  temperature = 0.35,
  maxTokens = 12000,
  retries = 2,
}) {
  if (!apiKey) {
    throw new Error('缺少 OPENROUTER_API_KEY 环境变量。');
  }
  if (!model) {
    throw new Error('未指定 OpenRouter 模型名称。');
  }

  const endpoint = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const body = {
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
  };

  if (reasoningEffort) {
    body.reasoning = { effort: reasoningEffort };
  }

  if (enableWebSearch) {
    if (webSearchMode === 'plugin') {
      body.plugins = [{ id: 'web', max_results: webSearchMaxResults }];
    } else {
      body.tools = [
        {
          type: 'openrouter:web_search',
          parameters: {
            engine: 'auto',
            max_results: webSearchMaxResults,
            max_total_results: webSearchMaxTotalResults,
          },
        },
      ];
    }
  }

  let lastError = null;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          'HTTP-Referer': process.env.SITE_BASE_URL || 'https://github.com',
          'X-Title': 'MorningPulse Legado News',
        },
        signal: controller.signal,
        body: JSON.stringify(body),
      });

      const text = await res.text();
      if (!res.ok) {
        const retryable = res.status === 429 || res.status >= 500;
        let detail = text.slice(0, 260);
        try {
          const parsed = JSON.parse(text);
          detail = parsed.error?.message || parsed.message || detail;
        } catch {
          // keep snippet
        }
        const err = new Error(`OpenRouter HTTP ${res.status}：${detail}`);
        err.status = res.status;

        if (res.status === 400 && body.reasoning && /reasoning/i.test(detail)) {
          console.warn(`[参数兼容] 模型 ${model} 不支持 reasoning 参数，移除后重试...`);
          delete body.reasoning;
          continue;
        }

        if (retryable && attempt < retries) {
          console.warn(`[OpenRouter 临时错误，准备第 ${attempt + 2} 次尝试] ${err.message}`);
          await sleep(2500 * (attempt + 1));
          lastError = err;
          continue;
        }
        throw err;
      }

      const data = JSON.parse(text);
      const choice = data?.choices?.[0] || {};
      const message = choice.message || {};
      const rawContent = message.content;
      const contentStr = Array.isArray(rawContent)
        ? rawContent.map((part) => (typeof part === 'string' ? part : part.text || '')).join('\n').trim()
        : String(rawContent || '').trim();

      if (!contentStr) {
        const diag = {
          model: data.model || model,
          webSearchMode,
          finishReason: choice.finish_reason ?? null,
          hasToolCalls: Boolean(message.tool_calls?.length),
          hasReasoning: Boolean(message.reasoning || message.reasoning_content),
          completionTokens: data.usage?.completion_tokens ?? 0,
          reasoningTokens: data.usage?.completion_tokens_details?.reasoning_tokens ?? 0,
        };
        const err = new Error(`OpenRouter 返回成功，但内容为空（诊断：${JSON.stringify(diag)}）。`);
        err.isEmptyContent = true;
        err.diag = diag;
        throw err;
      }

      return {
        content: contentStr,
        usage: data.usage || null,
        model: data.model || model,
      };
    } catch (err) {
      lastError = err;
      if (err?.status === 404 && fallbackModel && fallbackModel !== model) {
        console.warn(`[模型不可用，自动切换备选模型 ${fallbackModel}] ${err.message}`);
        return callOpenRouter({
          apiKey,
          baseUrl,
          model: fallbackModel,
          fallbackModel: '',
          messages,
          enableWebSearch,
          webSearchMode,
          webSearchMaxResults,
          webSearchMaxTotalResults,
          reasoningEffort,
          temperature,
          maxTokens,
          retries,
        });
      }
      if (err?.isEmptyContent && enableWebSearch && webSearchMode === 'server-tool') {
        console.warn(`[联网工具空响应，自动切换 web 插件兼容模式] ${err.message}`);
        return callOpenRouter({
          apiKey,
          baseUrl,
          model,
          fallbackModel,
          messages,
          enableWebSearch: true,
          webSearchMode: 'plugin',
          webSearchMaxResults,
          webSearchMaxTotalResults,
          reasoningEffort,
          temperature,
          maxTokens,
          retries: 1,
        });
      }
      if (err?.isEmptyContent && fallbackModel && fallbackModel !== model) {
        console.warn(`[当前模型仍为空响应，自动切换备选欧美模型 ${fallbackModel}] ${err.message}`);
        return callOpenRouter({
          apiKey,
          baseUrl,
          model: fallbackModel,
          fallbackModel: '',
          messages,
          enableWebSearch,
          webSearchMode: 'plugin',
          webSearchMaxResults,
          webSearchMaxTotalResults,
          reasoningEffort: '',
          temperature,
          maxTokens,
          retries: 1,
        });
      }
      if (err && err.status && err.status < 500 && err.status !== 429) {
        throw err;
      }
      if (attempt < retries) {
        console.warn(`[OpenRouter 调用异常，准备第 ${attempt + 2} 次尝试] ${err.message}`);
        await sleep(2500 * (attempt + 1));
        continue;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError || new Error('OpenRouter 调用失败。');
}
