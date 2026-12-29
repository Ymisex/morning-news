import { intToChinese } from './time.mjs';

const DIGIT_MAP = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

function decimalToChinese(numStr) {
  const [intPart, fracPart] = String(numStr).split('.');
  const intZh = Number(intPart) < 1000 ? intToChinese(Number(intPart)) : digitsToZh(intPart);
  if (fracPart === undefined) return intZh;
  return `${intZh}点${digitsToZh(fracPart)}`;
}

function digitsToZh(str) {
  return String(str)
    .split('')
    .map((ch) => (ch >= '0' && ch <= '9' ? DIGIT_MAP[Number(ch)] : ch))
    .join('');
}

/**
 * Selective glossary aligned with real Simplified Chinese news conventions:
 * - Only translates outlets, institutions, countries, and giants that Chinese
 *   listeners genuinely refer to by their Chinese names.
 * - Intentionally KEEPS terms normally said in English (OpenAI, Anthropic,
 *   GitHub, Hugging Face, Python, Rust, AI, API, GPT, Claude, Gemini, GDP,
 *   CPI, IPO, ETF, CEO, TechCrunch, The Verge, Steam, IGN, etc.) so listening
 *   feels natural and immediately understandable.
 */
const ENGLISH_GLOSSARY = [
  [/\bGoogle\b/gi, '谷歌'],
  [/\bMicrosoft\b/gi, '微软'],
  [/\bApple\b/gi, '苹果'],
  [/\bAmazon\b/gi, '亚马逊'],
  [/\bTesla\b/gi, '特斯拉'],
  [/\bNvidia\b/gi, '英伟达'],
  [/\bAMD\b/g, '超威半导体'],
  [/\bIntel\b/gi, '英特尔'],
  [/\bTSMC\b/g, '台积电'],
  [/\bASML\b/g, '阿斯麦'],
  [/\bNintendo\b/gi, '任天堂'],
  [/\bSony\b/gi, '索尼'],
  [/\bReuters\b/gi, '路透社'],
  [/\bBloomberg\b/gi, '彭博社'],
  [/\bFinancial Times\b/gi, '金融时报'],
  [/\bWall Street Journal\b/gi, '华尔街日报'],
  [/\bNew York Times\b/gi, '纽约时报'],
  [/\bThe Guardian\b/gi, '卫报'],
  [/\bNikkei Asia\b/gi, '日经亚洲'],
  [/\bBBC\b/g, '英国广播公司'],
  [/\bAP\b/g, '美联社'],
  [/\bWSJ\b/g, '华尔街日报'],
  [/\bFT\b/g, '金融时报'],
  [/\bIMF\b/g, '国际货币基金组织'],
  [/\bBIS\b/g, '国际清算银行'],
  [/\bFed\b/g, '美联储'],
  [/\bECB\b/g, '欧洲央行'],
  [/\bBOJ\b/g, '日本央行'],
  [/\bPBOC\b/g, '中国人民银行'],
  [/\bWTO\b/g, '世界贸易组织'],
  [/\bWHO\b/g, '世界卫生组织'],
  [/\bNATO\b/g, '北约'],
  [/\bUN\b/g, '联合国'],
  [/\bEU\b/g, '欧盟'],
  [/\bUS\b/g, '美国'],
  [/\bUK\b/g, '英国'],
  [/\bNASA\b/g, '美国宇航局'],
  [/\bESA\b/g, '欧洲航天局'],
  [/\bbps\b/gi, '个基点'],
  [/(\d+(?:\.\d+)?)\s*nm\b/gi, '$1纳米'],
  [/(\d+(?:\.\d+)?)\s*km\b/gi, '$1公里'],
  [/(\d+(?:\.\d+)?)\s*TWh\b/gi, '$1太瓦时'],
  [/(\d+(?:\.\d+)?)\s*GWh\b/gi, '$1吉瓦时'],
  [/(\d+(?:\.\d+)?)\s*GW\b/gi, '$1吉瓦'],
  [/(\d+(?:\.\d+)?)\s*MW\b/gi, '$1兆瓦'],
  [/(\d+(?:\.\d+)?)\s*billion\b/gi, '$1十亿'],
  [/(\d+(?:\.\d+)?)\s*million\b/gi, '$1百万'],
];

const MEASURE_UNIT_LOOKAHEAD = '(?![元美港欧日英镑韩新台人名条起件个家座辆艘架台本篇部所间位户只头棵枚张支份款笔项组批队米公千吨克斤升毫微纳度岁天小分秒周倍百基票股页次轮届%点万亿多余额])';

/**
 * Repairs both Arabic and already-misconverted Chinese spoken forms of
 * well-known codes, hot memes, hotlines, error codes, and model numbers
 * into natural digit-by-digit Simplified Chinese using `零` uniformly.
 * Strictly guards against touching real quantities/amounts/measurements.
 */
const DIGIT_BY_DIGIT_FIXES = [
  // Already-misconverted Chinese forms (anchored to unmistakable contexts)
  [/四百零四(?=文库|档案|页面|网页|错误|报错|屏蔽|封禁|删除|失踪|消失|词条)/g, '四零四'],
  [/被四百零四/g, '被四零四'],
  [/九百九十六(?=工作制|加班|福报|文化|模式|icu|ICU|节奏|强度)/g, '九九六'],
  [/加班九百九十六|实行九百九十六/g, (m) => m.replace('九百九十六', '九九六')],
  [/八百五十五(?=工作制|模式)/g, '八五五'],
  [/九百五十五(?=工作制|模式)/g, '九五五'],
  [/九百六十五(?=工作制|模式)/g, '九六五'],
  [/九百八十五(?=高校|大学|院校|工程|毕业|学历|名校|硕|博)/g, '九八五'],
  [/二百一十一(?=高校|大学|院校|工程|毕业|学历|名校)/g, '二一一'],
  [/三百一十五(?=晚会|打假|曝光|维权|消费者)/g, '三一五'],
  [/七百零九(?=案|律师|事件|抓捕|大抓捕|家属)/g, '七零九'],
  [/三百零一(?=调查|关税|条款|医院|跳转)/g, '三零一'],
  [/二百三十二(?=调查|关税|条款)/g, '二三二'],
  [/二百五十一(?=事件|事件中|天牢|案件|赔偿|离职)/g, '二五一'],
  [/一千四百五十(?=网军|水军|势力|账号)/g, '一四五零'],
  [/六百一十八(?=大促|购物|活动|期间|销量|电商)/g, '六一八'],
  [/八千九百六十四(?=事件|纪念|周年|话题|词条)?/g, '八九六四'],
  [/一百一十(?=报警|电话|指挥|接警)/g, '一一零'],
  [/拨打一百一十/g, '拨打一一零'],
  [/一百二十(?=急救|救护|电话|热线)/g, '一二零'],
  [/拨打一百二十/g, '拨打一二零'],
  [/一百一十九(?=消防|火警|电话|热线)/g, '一一九'],
  [/拨打一百一十九/g, '拨打一一九'],
  [/一百二十二(?=交警|交通事故|电话|热线)/g, '一二二'],
  [/四百零三(?=错误|报错|状态码|禁止)/g, '四零三'],
  [/五百零二(?=错误|报错|状态码|网关)/g, '五零二'],
  [/五百零三(?=错误|报错|状态码|服务)/g, '五零三'],
  [/五百零四(?=错误|报错|状态码|超时)/g, '五零四'],
  [/(波音)七百三十七/g, '$1七三七'],
  [/(波音)七百八十七/g, '$1七八七'],
  [/(空客[A]?)三百二十/g, '$1三二零'],
  [/(空客[A]?)三百五十/g, '$1三五零'],
  [/(C|TC)九百一十九/g, '$1九一九'],
  [/(TC)九十/g, '$1九零'],
];

const ARABIC_CODE_PATTERNS = [
  // Years followed by 年
  [/(\d{4})年/g, (_, y) => `${digitsToZh(y)}年`],
  // Leading-zero codes (non-decimal), e.g., 007, 055, 003
  [/(?<![.\d])(0\d+)(?!\.\d)/g, (_, code) => digitsToZh(code)],
  // Room / port / hotline suffixes
  [/(\d{2,6})(室|号楼|端口|病房|专线|热线)/g, (_, code, suf) => `${digitsToZh(code)}${suf}`],
  // Double 11 / Double 12 shopping festivals
  [/双11/g, '双十一'],
  [/双12/g, '双十二'],
  // Aircraft / military / rail model prefixes
  [/(波音|空客|TC|C)(919|90|737|787|777|747|320|350|380|055|003)/g, (_, p, code) => `${p}${digitsToZh(code)}`],
  // Error codes with explicit label
  [/(HTTP|错误|报错|状态码)\s*(400|401|403|404|429|500|502|503|504)/gi, (_, p, code) => `${p}${digitsToZh(code)}`],
  // Unmistakable hot memes, social/policy codes & hotlines (guarded against measure words)
  [new RegExp(`(?<!\\d)(404|996|985|211|709|8964|1450|251|855|955|965|618|12345|12315|12306)(?!\\d)${MEASURE_UNIT_LOOKAHEAD}`, 'g'), (_, code) => digitsToZh(code)],
  // Context-anchored codes that could otherwise be normal quantities
  [/(?<!\d)(315)(?=晚会|打假|曝光|维权|消费者)/g, '三一五'],
  [/(?<!\d)(301)(?=调查|关税|条款|医院|跳转)/g, '三零一'],
  [/(?<!\d)(232)(?=调查|关税|条款)/g, '二三二'],
  [/(?<!\d)(110)(?=报警|电话|指挥|接警)/g, '一一零'],
  [/(?<!\d)(120)(?=急救|救护|电话|热线)/g, '一二零'],
  [/(?<!\d)(119)(?=消防|火警|电话|热线)/g, '一一九'],
  [/(?<!\d)(122)(?=交警|交通事故|电话|热线)/g, '一二二'],
  [/(?<!\d)(520|1314|666|233|1024)(?=节|表白|梗|热梗|程序员|论坛|社区)/g, (_, code) => digitsToZh(code)],
];

/**
 * Hard post-processor guaranteeing clean single-line-break Simplified Chinese
 * narration optimized for Microsoft Xiaoxiao TTS inside Legado 3.x.
 */
export function sanitizeParagraphForXiaoxiao(rawText) {
  let text = String(rawText || '');
  let fixes = 0;

  const track = (next) => {
    if (next !== text) {
      fixes += 1;
      text = next;
    }
  };

  // Strip URLs, trailing dangling "详见/详情/原文链接" left right before URLs, HTML/SSML tags, emojis
  track(text.replace(/(?:详情请?(?:见|查看)?|详见|参见|见|原文链接|链接|查看)?\s*https?:\/\/\S+/gi, ''));
  track(text.replace(/(?:详情请?(?:见|查看)?|详见|参见|见|原文链接|链接|查看)?\s*www\.\S+/gi, ''));
  track(text.replace(/<[^>]+>/g, ''));
  track(text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ''));

  // Remove prohibited formatting symbols, accidental JS literals & brackets
  track(text.replace(/\b(?:undefined|null|NaN)\b/g, ''));
  track(text.replace(/[*#_~`|\\^]/g, ''));
  track(text.replace(/^[•·・\-–—]+\s*/gm, ''));
  track(text.replace(/[()（）[\]【】{}<>]/g, ''));

  // Convert full numeric dates (hyphen or slash) BEFORE replacing standalone slashes
  track(
    text.replace(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/g, (_, y, m, d) => {
      return `${digitsToZh(y)}年${intToChinese(Number(m))}月${intToChinese(Number(d))}日`;
    })
  );

  track(text.replace(/\//g, '和'));

  // Selective translation of outlets / traditional institutions / scientific units
  for (const [regex, replacement] of ENGLISH_GLOSSARY) {
    track(text.replace(regex, replacement));
  }

  // Unify hollow circle zero `〇` to `零` so Xiaoxiao TTS never skips or misreads it
  track(text.replace(/〇/g, '零'));

  // Repair already-misconverted Chinese codes/memes (e.g. 四百零四文库 -> 四零四文库)
  for (const [regex, replacement] of DIGIT_BY_DIGIT_FIXES) {
    track(text.replace(regex, replacement));
  }

  // Convert unambiguous Arabic hot memes, codes, hotlines, years & model numbers digit-by-digit
  for (const [regex, replacement] of ARABIC_CODE_PATTERNS) {
    track(text.replace(regex, replacement));
  }

  // Convert lingering Arabic numeric patterns to spoken Chinese
  track(
    text.replace(/\$(\d+(?:\.\d+)?)\s*十亿/g, (_, num) => {
      const val = Number(num) * 10;
      const formatted = Number.isInteger(val) ? String(val) : val.toFixed(1).replace(/\.0$/, '');
      return `${decimalToChinese(formatted)}亿美元`;
    })
  );
  track(
    text.replace(/\$(\d+(?:\.\d+)?)\s*(百万|亿|万)?/g, (_, num, unit) => {
      return `${decimalToChinese(num)}${unit || ''}美元`;
    })
  );
  track(
    text.replace(/(\d+(?:\.\d+)?)\s*[-–—~～至到]\s*(\d+(?:\.\d+)?)/g, (_, a, b) => {
      return `${decimalToChinese(a)}到${decimalToChinese(b)}`;
    })
  );
  track(
    text.replace(/(\d+(?:\.\d+)?)\s*%/g, (_, num) => `百分之${decimalToChinese(num)}`)
  );
  track(
    text.replace(/(\d+)\.(\d+)/g, (_, a, b) => decimalToChinese(`${a}.${b}`))
  );
  track(
    text.replace(/\d+/g, (digits) => {
      if (digits.length >= 5) return digitsToZh(digits);
      return intToChinese(Number(digits));
    })
  );

  // Convert stray ASCII punctuation / hyphens / colons to natural Chinese pauses
  track(text.replace(/[-–—]+/g, ''));
  track(text.replace(/,/g, '，'));
  track(text.replace(/\./g, '。'));
  track(text.replace(/[:：]/g, '，'));
  track(text.replace(/;/g, '；'));
  track(text.replace(/\?/g, '？'));
  track(text.replace(/!/g, '！'));
  track(text.replace(/["'“”‘’]/g, ''));

  // Collapse line breaks while keeping a single space between two consecutive English words
  track(
    text
      .replace(/[\r\n]+/g, ' ')
      .replace(/([A-Za-z])\s+([A-Za-z])/g, '$1 $2')
      .replace(/([\u4e00-\u9fff，。；：？！、])\s+/g, '$1')
      .replace(/\s+([\u4e00-\u9fff，。；：？！、])/g, '$1')
      .replace(/\s{2,}/g, ' ')
      .trim()
  );

  // Remove lingering CCP state-media pacifier boilerplate phrases if the model slipped
  track(text.replace(/[,，。；]*\s*请大家以官方发布为准[，、。；]*\s*(?:理性看待网传信息[，、。；]*)?/g, '。'));
  track(text.replace(/[,，。；]*\s*理性看待网传信息[，、。；]*/g, '。'));
  track(text.replace(/[,，。；]*\s*具体(?:情况|伤亡数字和肇事原因)?仍有待权威部门证实[，、。；]*/g, '。'));
  track(text.replace(/不过相关细节应以官方发布为准[，、。；]*/g, ''));

  // Clean doubled punctuation and dangling lead-in words
  track(text.replace(/，{2,}/g, '，').replace(/。{2,}/g, '。').replace(/，。/g, '。').replace(/。，/g, '。'));
  track(text.replace(/^(?:[,，。；：、]+)/, ''));
  track(text.replace(/[，、；]$/, ''));

  if (text && !/[。？！]$/.test(text)) {
    text = `${text}。`;
    fixes += 1;
  }

  return { text, fixes };
}

/**
 * Joins all cleaned narration paragraphs using strictly ONE newline (`\n`).
 * Zero blank lines prevents local TTS engines from stopping mid-broadcast.
 */
export function joinForXiaoxiao(paragraphs) {
  let totalFixes = 0;
  const cleaned = [];
  for (const raw of paragraphs) {
    const { text, fixes } = sanitizeParagraphForXiaoxiao(raw);
    totalFixes += fixes;
    if (text && text.length >= 4) {
      cleaned.push(text);
    }
  }
  const fullText = cleaned.join('\n');
  const keptEnglishTerms = (fullText.match(/[A-Za-z]{2,}/g) || []).length;
  const residualDigits = (fullText.match(/\d+/g) || []).length;
  const blankLineCount = (fullText.match(/\n\s*\n/g) || []).length;

  return {
    paragraphs: cleaned,
    fullText,
    stats: {
      fixes: totalFixes,
      paragraphCount: cleaned.length,
      charCount: fullText.replace(/\n/g, '').length,
      residualAsciiLetters: keptEnglishTerms,
      residualDigits,
      blankLineCount,
    },
  };
}
