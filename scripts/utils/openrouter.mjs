const TIMEOUT_MS = 180000;

export function extractJsonObject(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('模型返回内容为空。');
  }
  const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const text = fenced ? fenced[1].trim() : rawText.trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error(`无法解析模型返回的 JSON 对象，开头片段：${text.slice(0, 180)}`);
  }
  return JSON.parse(text.slice(start, end + 1));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Calls OpenRouter Chat Completions API with optional server-side
 * `openrouter:web_search` tool and automatic retry on transient errors.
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

        // If a provider rejects optional `reasoning` field, strip it and retry once immediately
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
      // If model was retired (404), switch to fallback immediately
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
      // If server-tool web search returned empty content on this model, automatically retry via web plugin mode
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
      // If plugin mode also returned empty content and fallback model exists, try fallback model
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
      // Do not waste retries on deterministic client errors like 400/401/403/404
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
