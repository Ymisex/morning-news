/**
 * Verified live free RSS/Atom feeds (tested HTTP 200 on 2026-12-25).
 * Only `china-mainland` and the daily gap-check call OpenRouter web search
 * by default, slashing daily cost from ~$1.00 to ~$0.15-$0.25.
 */
export const SECTION_FEEDS = {
  'global-politics': {
    windowHours: 36,
    maxPerFeed: 15,
    maxTotal: 65,
    alwaysWebSearch: false,
    feeds: [
      { name: '英国广播公司国际版', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
      { name: '纽约时报国际版', url: 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml' },
      { name: '美国全国公共广播电台', url: 'https://feeds.npr.org/1004/rss.xml' },
      { name: '德国之声国际版', url: 'https://rss.dw.com/xml/rss-en-world' },
      { name: '半岛电视台', url: 'https://www.aljazeera.com/xml/rss/all.xml' },
      { name: '路透社国际聚合', url: 'https://news.google.com/rss/search?q=site:reuters.com+world+when:1d&hl=en-US&gl=US&ceid=US:en' },
    ],
  },
  'global-finance': {
    windowHours: 36,
    maxPerFeed: 12,
    maxTotal: 55,
    alwaysWebSearch: false,
    feeds: [
      { name: '英国广播公司财经版', url: 'https://feeds.bbci.co.uk/news/business/rss.xml' },
      { name: '纽约时报财经版', url: 'https://rss.nytimes.com/services/xml/rss/nyt/Business.xml' },
      { name: '消费者新闻与商业频道', url: 'https://www.cnbc.com/id/100003114/device/rss/rss.html' },
      { name: '市场观察', url: 'https://feeds.content.dowjones.io/public/rss/mw_topstories' },
      { name: '金融时报', url: 'https://www.ft.com/rss/home' },
      { name: '华尔街日报市场版', url: 'https://feeds.a.dj.com/rss/RSSMarketsMain.xml' },
      { name: '上证恒生人民币中文聚合', url: 'https://news.google.com/rss/search?q=%E4%B8%8A%E8%AF%81+%E6%81%92%E7%94%9F+%E4%BA%BA%E6%B0%91%E5%B8%81&hl=zh-CN&gl=CN&ceid=CN:zh-Hans' },
    ],
  },
  'asia-pacific': {
    windowHours: 36,
    maxPerFeed: 12,
    maxTotal: 60,
    alwaysWebSearch: false,
    feeds: [
      { name: '日经亚洲', url: 'https://asia.nikkei.com/rss/feed/nar' },
      { name: '英国广播公司亚洲版', url: 'https://feeds.bbci.co.uk/news/world/asia/rss.xml' },
      { name: '新加坡亚洲新闻台', url: 'https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml&category=6511' },
      { name: '德国之声中文网', url: 'https://rss.dw.com/rdf/rss-chi-all' },
      { name: '法广中文网', url: 'https://www.rfi.fr/cn/rss' },
      { name: '英国广播公司中文网', url: 'https://feeds.bbci.co.uk/zhongwen/simp/rss.xml' },
      { name: '纽约时报中文网', url: 'https://cn.nytimes.com/rss/' },
      { name: '中央社聚合', url: 'https://news.google.com/rss/search?q=site:cna.com.tw&hl=zh-TW&gl=TW&ceid=TW:zh-Hant' },
      { name: '南华早报亚太版', url: 'https://www.scmp.com/rss/3/feed' },
    ],
  },
  'china-mainland': {
    windowHours: 36,
    maxPerFeed: 20,
    maxTotal: 55,
    // Keep live search ON alongside direct TeacherLi/Snowflake RSS feeds
    alwaysWebSearch: true,
    feeds: [
      { name: '雪花新闻深度整理', url: 'https://teacherli.org/rss.xml' },
      { name: '雪花新闻实时快讯', url: 'https://teacherli.org/flash.xml' },
      { name: '中国大陆民生与维权聚合', url: 'https://news.google.com/rss/search?q=%E4%B8%AD%E5%9B%BD+%E6%B0%91%E7%94%9F+%E7%BB%B4%E6%9D%83+OR+%E6%AC%A0%E8%96%AA+OR+%E4%BA%8B%E6%95%85+when:1d&hl=zh-CN&gl=CN&ceid=CN:zh-Hans' },
      { name: '联合早报中国报道', url: 'https://news.google.com/rss/search?q=site:zaobao.com.sg+%E4%B8%AD%E5%9B%BD+when:1d&hl=zh-CN&gl=CN&ceid=CN:zh-Hans' },
      { name: '南华早报中国版', url: 'https://www.scmp.com/rss/4/feed' },
    ],
  },
  'ai-industry': {
    windowHours: 48,
    maxPerFeed: 10,
    maxTotal: 55,
    alwaysWebSearch: false,
    feeds: [
      { name: '科技紧缩网人工智能', url: 'https://techcrunch.com/category/artificial-intelligence/feed/' },
      { name: '边缘科技网人工智能', url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml' },
      { name: '麻省理工科技评论', url: 'https://www.technologyreview.com/feed/' },
      { name: '开放人工智能公司官网', url: 'https://openai.com/news/rss.xml' },
      { name: '抱抱脸社区博客', url: 'https://huggingface.co/blog/feed.xml' },
      { name: '技术艺术网实验室', url: 'https://feeds.arstechnica.com/arstechnica/technology-lab' },
      { name: '人工智能开源与评测聚合', url: 'https://news.google.com/rss/search?q=AI+open+source+OR+benchmark+OR+GitHub+OR+%22Hugging+Face%22+when:2d&hl=en-US&gl=US&ceid=US:en' },
    ],
  },
  'science-weekly': {
    windowHours: 24 * 8,
    maxPerFeed: 15,
    maxTotal: 60,
    alwaysWebSearch: false,
    feeds: [
      { name: '科学日报', url: 'https://www.sciencedaily.com/rss/top/science.xml' },
      { name: '量子杂志', url: 'https://api.quantamagazine.org/feed/' },
      { name: '美国国家航空航天局', url: 'https://www.nasa.gov/rss/dyn/breaking_news.rss' },
      { name: '物理资讯网', url: 'https://phys.org/rss-feed/' },
      { name: '奇点枢纽', url: 'https://singularityhub.com/feed/' },
      { name: '自然杂志聚合', url: 'https://news.google.com/rss/search?q=site:nature.com+breakthrough+OR+study+when:7d&hl=en-US&gl=US&ceid=US:en' },
    ],
  },
  'acg-weekly': {
    windowHours: 24 * 8,
    maxPerFeed: 15,
    maxTotal: 60,
    alwaysWebSearch: false,
    feeds: [
      { name: '动画新闻网', url: 'https://www.animenewsnetwork.com/all/rss.xml' },
      { name: '爱吉恩游戏网', url: 'https://feeds.feedburner.com/ign/all' },
      { name: '游戏开发者', url: 'https://www.gamedeveloper.com/rss.xml' },
      { name: '漫画节拍网', url: 'https://www.comicsbeat.com/feed/' },
      { name: '西里康游戏网', url: 'https://www.siliconera.com/feed/' },
      { name: '中日韩美漫画动画聚合', url: 'https://news.google.com/rss/search?q=manga+OR+webtoon+OR+anime+China+Japan+Korea+when:7d&hl=en-US&gl=US&ceid=US:en' },
    ],
  },
  serendipity: {
    windowHours: 24 * 14,
    maxPerFeed: 8,
    maxTotal: 35,
    alwaysWebSearch: false,
    preferExa: true,
    feeds: [
      { name: '史密森尼杂志', url: 'https://www.smithsonianmag.com/rss/latest_articles/' },
      { name: '永旺思想杂志', url: 'https://aeon.co/feed.rss' },
      { name: '冷门地图奇观', url: 'https://www.atlasobscura.com/feeds/latest' },
      { name: '鹦鹉螺跨学科杂志', url: 'https://nautil.us/feed/' },
      { name: '生命科学网', url: 'https://www.livescience.com/feeds/all' },
    ],
  },
};
