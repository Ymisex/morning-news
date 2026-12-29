/**
 * Unified editorial blocklist shared by RSS fetching and free web search.
 * Excludes:
 * 1) Falun Gong affiliated networks
 * 2) CCP party/state propaganda agencies & official government portals
 * 3) Hong Kong Liaison Office / Beijing-aligned / Alibaba-owned outlets (incl. SCMP)
 * 4) Overseas WeChat-bound / united-front Chinese diaspora portals
 * 5) Mainland commercial news portals that routinely syndicate official press releases
 *    (blocked strictly in editorial/china/asia-pacific/weekly sections, allowed only as
 *    raw market-close fallback in global-finance if ever needed)
 */

export const ALWAYS_BLOCKED_DOMAINS = [
  // Falun Gong affiliated outlets
  'secretchina.com',
  'kanzhongguo.com',
  'kanzhongguo.eu',
  'epochtimes.com',
  'dajiyuan.com',
  'ntdtv.com',
  'soundofhope.org',
  'sohcradio.com',
  'aboluowang.com',
  'bannedbook.org',
  'renminbao.com',
  'zhengjian.org',
  'minghui.org',

  // CCP party/state agencies & official media
  'xinhuanet.com',
  'news.cn',
  'people.com.cn',
  'people.cn',
  'globaltimes.cn',
  'huanqiu.com',
  'gmw.cn',
  'workercn.cn',
  'chinadaily.com.cn',
  'chinadaily.com',
  'cctv.com',
  'cctv.cn',
  'cgtn.com',
  'cri.cn',
  'china.com.cn',
  'chinanews.com',
  'chinanews.com.cn',
  'ecns.cn',
  'haiwainet.cn',
  'cankaoxiaoxi.com',
  'ce.cn',
  'cnr.cn',
  'cyol.com',
  'youth.cn',
  'bjd.com.cn',
  'jfdaily.com',
  'stdaily.com',
  'rmzxb.com.cn',
  'thepaper.cn',
  'guancha.cn',
  'fjsen.com',
  'xinmin.cn',

  // HK Liaison Office / pro-Beijing / Alibaba-owned outlets
  'scmp.com',
  'takungpao.com',
  'wenweipo.com',
  'tkww.hk',
  'dotdotnews.com',
  'hkcna.hk',
  'orangenews.hk',
  'bastillepost.com',
  'singtao.ca',
  'singtao.com',
  'singtaousa.com',
  'singtaodaily.com',
  'stheadline.com',
  'ifeng.com',
  'dwnews.com',
  'hk01.com',
  'master-insight.com',

  // Overseas united-front / WeChat-bound diaspora portals
  'chinapress.com',
  'uschinapress.com',
  'sydneytoday.com',
  'yeeyi.com',
  'meltoday.com',
  'brisbanetoday.com',
  '51.ca',
  'vanpeople.com',
  'yorkbbs.ca',
];

export const MAINLAND_PORTAL_DOMAINS = [
  'gov.cn',
  'sina.com.cn',
  'sina.cn',
  'sohu.com',
  '163.com',
  'qq.com',
  'toutiao.com',
  'cls.cn',
  'yicai.com',
  'stcn.com',
  '21jingji.com',
  'jiemian.com',
  'eastmoney.com',
  'wallstreetcn.com',
];

export const STRICT_PORTAL_SECTIONS = new Set([
  'asia-pacific',
  'china-mainland',
  'chinese-deep-weekly',
  'global-politics',
]);

export const ALWAYS_BLOCKED_SOURCE_MARKERS = [
  // Falun Gong
  '看中国',
  '大纪元',
  '新唐人',
  '希望之声',
  '阿波罗网',
  '禁闻网',
  '明慧网',
  '正见网',
  '人民报',
  // CCP state / HK pro-Beijing
  '新华社',
  '新华网',
  '人民日报',
  '人民网',
  '环球时报',
  '环球网',
  '光明日报',
  '光明网',
  '中工网',
  '中国日报',
  '央视新闻',
  '央视网',
  '中央电视台',
  '中国国际电视台',
  '国际在线',
  '中国网',
  '中国新闻网',
  '中国新闻社',
  '中新社',
  '海外网',
  '参考消息',
  '经济日报',
  '央广网',
  '中青在线',
  '中国青年报',
  '北京日报',
  '上观新闻',
  '解放日报',
  '科技日报',
  '人民政协报',
  '澎湃新闻',
  '观察者网',
  '新民晚报',
  '东南网',
  '南华早报',
  'South China Morning Post',
  'SCMP',
  '大公报',
  '文汇报',
  '大公文汇',
  '点新闻',
  '香港中通社',
  '橙新闻',
  '巴士的报',
  '星岛日报',
  '星岛头条',
  'Sing Tao',
  '凤凰网',
  '凤凰卫视',
  '多维新闻',
  '香港01',
  'HK01',
  '思考香港',
  // Overseas united-front / WeChat-bound diaspora portals
  '侨报',
  '今日澳洲',
  '今日悉尼',
  '亿忆网',
  '今日墨尔本',
  '加国无忧',
  '人在温哥华',
  '约克论坛',
];

export const MAINLAND_PORTAL_MARKERS = [
  '新浪新闻',
  '新浪财经',
  '新浪网',
  '搜狐新闻',
  '搜狐网',
  '网易新闻',
  '腾讯新闻',
  '今日头条',
  '财联社',
  '第一财经',
  '证券时报',
  '21世纪经济报道',
  '界面新闻',
  '东方财富',
  '华尔街见闻',
  '人力资源和社会保障部',
  '外交部官网',
  '政府网',
];

function extractHostname(rawUrl = '') {
  try {
    return new URL(String(rawUrl)).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

function matchesDomain(host, list) {
  if (!host) return false;
  return list.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

function includesAny(text, markers) {
  const s = String(text || '').toLowerCase();
  if (!s) return false;
  return markers.some((m) => s.includes(String(m).toLowerCase()));
}

/**
 * Checks whether a candidate RSS or search item should be dropped.
 * Strictly inspects URL hostname, explicit outlet `<source>` label, and
 * Google News title suffix (` - OutletName`) so legitimate independent articles
 * that merely quote or mention a blocked outlet in prose aren't wrongly dropped.
 */
export function isBlockedSource({ url = '', sourceName = '', title = '', sectionId = '' } = {}) {
  const host = extractHostname(url);
  const strictPortals = !sectionId || STRICT_PORTAL_SECTIONS.has(sectionId);

  if (matchesDomain(host, ALWAYS_BLOCKED_DOMAINS)) return true;
  if (strictPortals && matchesDomain(host, MAINLAND_PORTAL_DOMAINS)) return true;

  if (includesAny(sourceName, ALWAYS_BLOCKED_SOURCE_MARKERS)) return true;
  if (strictPortals && includesAny(sourceName, MAINLAND_PORTAL_MARKERS)) return true;

  const titleStr = String(title || '');
  // Google News appends " - Outlet Name" at the end of headlines
  const suffixMatch = titleStr.match(/\s+[-–—|｜]\s*([^|｜–—-]{2,40})$/);
  const titleSuffix = suffixMatch ? suffixMatch[1].trim() : '';
  if (titleSuffix) {
    if (includesAny(titleSuffix, ALWAYS_BLOCKED_SOURCE_MARKERS)) return true;
    if (strictPortals && includesAny(titleSuffix, MAINLAND_PORTAL_MARKERS)) return true;
  }

  // Fallback check for unmistakable brand prefixes/tags in titles
  if (/^[【\[（(]?(?:看中国|大纪元|新唐人|希望之声|阿波罗网|光明日报|中工网|环球时报|人民日报|新华社通稿|大公报|文汇报|南华早报)/.test(titleStr)) {
    return true;
  }

  return false;
}
