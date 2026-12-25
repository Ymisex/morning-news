/**
 * Hard programmatic quality gate ("iron-clad editor") preventing output
 * shrinkage, missing sub-topics, or skipped headline coverage over time.
 */
export function evaluateSectionQuality(section, items) {
  const safeItems = Array.isArray(items) ? items : [];
  const itemCount = safeItems.length;
  const charCount = safeItems.reduce((sum, item) => sum + String(item.text || '').replace(/\s+/g, '').length, 0);
  const deepCount = safeItems.filter((item) => item.tier === 'deep' || String(item.text || '').length >= 200).length;
  const combinedText = safeItems.map((item) => `${item.category || ''} ${item.titleKey || ''} ${item.text || ''}`).join(' ');

  const issues = [];
  const missingKeywords = [];

  if (itemCount < section.minItems) {
    issues.push(`条数不足：当前 ${itemCount} 条，硬红线至少 ${section.minItems} 条（缺 ${section.minItems - itemCount} 条）`);
  }
  if (charCount < section.minChars) {
    issues.push(`字数偏短：当前约 ${charCount} 字，硬红线至少 ${section.minChars} 字`);
  }
  if (section.minDeepItems && deepCount < section.minDeepItems) {
    issues.push(`重点深讲不足：当前约 ${deepCount} 条，建议至少 ${section.minDeepItems} 条（每条220到300字）`);
  }

  for (const rule of section.requiredKeywords || []) {
    const hit = rule.anyOf.some((kw) => combinedText.includes(kw));
    if (!hit) {
      missingKeywords.push(rule.label);
      issues.push(`缺少必含内容：「${rule.label}」`);
    }
  }

  const forbiddenHits = (section.forbiddenKeywords || []).filter((kw) => combinedText.includes(kw));
  if (forbiddenHits.length > 0) {
    issues.push(`出现禁止内容关键词：${forbiddenHits.join('、')}`);
  }

  const passed = issues.length === 0;
  return {
    sectionId: section.id,
    sectionName: section.name,
    passed,
    itemCount,
    minItems: section.minItems,
    charCount,
    minChars: section.minChars,
    deepCount,
    missingKeywords,
    issues,
  };
}

export function buildSupplementPrompt(section, evaluation, existingTitleKeys) {
  const needCount = Math.max(2, section.minItems - evaluation.itemCount);
  return [
    `质检未通过！你刚才撰写的「${section.name}」板块存在以下问题：`,
    ...evaluation.issues.map((line, i) => `${i + 1}. ${line}`),
    '',
    `请你立刻再次使用联网搜索工具，**只补充缺失的真实新事件**（至少补充 ${needCount} 条不重复的新内容），并重点补齐：${evaluation.missingKeywords.length ? evaluation.missingKeywords.join('、') : '更多二线重要真实增量细节'}。`,
    '',
    '已经写过的事件清单（绝不要重复）：',
    existingTitleKeys.length ? existingTitleKeys.map((k) => `- ${k}`).join('\n') : '（无）',
    '',
    '严格要求：不要编造新闻，所有补写条目必须符合纯简体中文口语化播报格式（无英文缩写、无阿拉伯数字、无符号、每句15到30字）。',
    '请严格按纯文本分隔块输出（不要输出 JSON，避免引号和逗号错误），每条格式如下：',
    '<<<ITEM>>>',
    '类别：子类别名称',
    '层级：重点深讲 或 快讯速览',
    '事件名：简洁中文事件名',
    '信源：中文信源一、中文信源二',
    '正文：完整播报正文（单段，无换行，无符号，口语数字，含信源说明）',
    '<<<END>>>',
  ].join('\n');
}
