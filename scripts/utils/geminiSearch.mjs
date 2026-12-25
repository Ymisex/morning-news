const GEMINI_TIMEOUT_MS = 90000;
let geminiUnavailableForRun = false;

/**
 * Calls Google AI Studio Gemini API with native Google Search Grounding.
 * If quota/429 hits once in a run, short-circuits subsequent calls in the
 * same run to avoid wasted latency and noisy errors.
 */
export async function searchWithGeminiGrounding({
  apiKey,
  model = 'gemini-2.5-flash-lite',
  fallbackModel = 'gemini-2.5-flash',
  systemInstruction = '',
  prompt,
}) {
  if (!apiKey) {
    throw new Error('未配置 GEMINI_API_KEY');
  }
  if (geminiUnavailableForRun) {
    throw new Error('本轮已跳过 Google 免费搜索（配额或模型限制）');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    tools: [{ google_search: {} }],
    generationConfig: {
      temperature: 0.25,
      maxOutputTokens: 6000,
    },
  };

  if (systemInstruction) {
    body.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify(body),
    });

    const text = await res.text();
    if (!res.ok) {
      let detail = text.slice(0, 260);
      try {
        const parsed = JSON.parse(text);
        detail = parsed.error?.message || detail;
      } catch {
        // keep snippet
      }
      if ((res.status === 404 || res.status === 429) && fallbackModel && fallbackModel !== model) {
        console.warn(`[Gemini 免费搜 ${model} 不可用(${res.status})，尝试 ${fallbackModel}]`);
        return searchWithGeminiGrounding({
          apiKey,
          model: fallbackModel,
          fallbackModel: '',
          systemInstruction,
          prompt,
        });
      }
      if (res.status === 403 || res.status === 404 || res.status === 429) {
        geminiUnavailableForRun = true;
      }
      throw new Error(`Gemini Search HTTP ${res.status}：${detail}`);
    }

    const data = JSON.parse(text);
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const content = parts.map((p) => p.text || '').join('\n').trim();
    if (!content) {
      throw new Error('Gemini Search 返回成功，但内容为空。');
    }
    return { content, model, provider: 'google-free-search' };
  } finally {
    clearTimeout(timer);
  }
}
