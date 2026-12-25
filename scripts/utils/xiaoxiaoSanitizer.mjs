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

const ENGLISH_GLOSSARY = [
  [/\bOpenAI\b/gi, '开放人工智能公司'],
  [/\bAnthropic\b/gi, '安索匹克公司'],
  [/\bDeepMind\b/gi, '深思人工智能实验室'],
  [/\bGoogle\b/gi, '谷歌'],
  [/\bMicrosoft\b/gi, '微软'],
  [/\bMeta\b/gi, '元宇宙公司'],
  [/\bApple\b/gi, '苹果'],
  [/\bAmazon\b/gi, '亚马逊'],
  [/\bTesla\b/gi, '特斯拉'],
  [/\bNvidia\b/gi, '英伟达'],
  [/\bAMD\b/g, '超威半导体'],
  [/\bIntel\b/gi, '英特尔'],
  [/\bTSMC\b/g, '台积电'],
  [/\bASML\b/g, '阿斯麦'],
  [/\bHugging\s*Face\b/gi, '抱抱脸社区'],
  [/\bGitHub\b/gi, '代码托管平台'],
  [/\bTechCrunch\b/gi, '科技紧缩网'],
  [/\bThe Verge\b/gi, '边缘科技网'],
  [/\bMIT Technology Review\b/gi, '麻省理工科技评论'],
  [/\bLatent Space\b/gi, '潜空间周刊'],
  [/\bImport AI\b/gi, '导入人工智能通讯'],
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
  [/\bAI\b/g, '人工智能'],
  [/\bAGI\b/g, '通用人工智能'],
  [/\bLLM\b/g, '大语言模型'],
  [/\bGPU\b/g, '图形处理器'],
  [/\bCPU\b/g, '中央处理器'],
  [/\bAPI\b/g, '应用程序接口'],
  [/\bSDK\b/g, '软件开发工具包'],
  [/\bGDP\b/g, '国内生产总值'],
  [/\bCPI\b/g, '消费者价格指数'],
  [/\bPPI\b/g, '生产者价格指数'],
  [/\bPMI\b/g, '采购经理指数'],
  [/\bIPO\b/g, '首次公开募股'],
  [/\bETF\b/g, '交易型开放式指数基金'],
  [/\bEV\b/g, '电动车'],
  [/\bSteam\b/gi, '蒸汽平台'],
  [/\bNintendo\b/gi, '任天堂'],
  [/\bSony\b/gi, '索尼'],
  [/\bIGN\b/g, '爱吉恩游戏网'],
  [/\bNASA\b/g, '美国国家航空航天局'],
  [/\bESA\b/g, '欧洲航天局'],
  [/\bCEO\b/g, '首席执行官'],
  [/\bCFO\b/g, '首席财务官'],
  [/\bCTO\b/g, '首席技术官'],
  [/\bMIT\b/g, '麻省理工学院'],
  [/\bbps\b/gi, '个基点'],
  [/(\d+(?:\.\d+)?)\s*nm\b/gi, '$1纳米'],
  [/(\d+(?:\.\d+)?)\s*km\b/gi, '$1公里'],
  [/(\d+(?:\.\d+)?)\s*TWh\b/gi, '$1太瓦时'],
  [/(\d+(?:\.\d+)?)\s*GWh\b/gi, '$1吉瓦时'],
  [/(\d+(?:\.\d+)?)\s*GW\b/gi, '$1吉瓦'],
  [/(\d+(?:\.\d+)?)\s*MW\b/gi, '$1兆瓦'],
  [/(\d+(?:\.\d+)?)\s*GB\b/gi, '$1吉字节'],
  [/(\d+(?:\.\d+)?)\s*TB\b/gi, '$1太字节'],
  [/(\d+(?:\.\d+)?)\s*billion\b/gi, '$1十亿'],
  [/(\d+(?:\.\d+)?)\s*million\b/gi, '$1百万'],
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

  // Translate lingering English terms, abbreviations, and scientific units
  for (const [regex, replacement] of ENGLISH_GLOSSARY) {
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

  // Collapse whitespace into a single paragraph plain text
  track(text.replace(/[\r\n]+/g, ' ').replace(/\s+/g, '').trim());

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
  const residualAsciiLetters = (fullText.match(/[A-Za-z]{2,}/g) || []).length;
  const residualDigits = (fullText.match(/\d+/g) || []).length;
  const blankLineCount = (fullText.match(/\n\s*\n/g) || []).length;

  return {
    paragraphs: cleaned,
    fullText,
    stats: {
      fixes: totalFixes,
      paragraphCount: cleaned.length,
      charCount: fullText.replace(/\n/g, '').length,
      residualAsciiLetters,
      residualDigits,
      blankLineCount,
    },
  };
}
