/**
 * Authoritative editorial specs & hard quality gates for all 7 sections.
 * Sections 1-5 run daily in sequence; section 6 runs on Saturdays (SF time);
 * section 7 runs on Sundays (SF time).
 */
export const SECTIONS = [
  {
    id: 'global-politics',
    name: '全球政经与地缘',
    schedule: 'daily',
    timeRangeLabel: '过去二十四小时',
    minItems: 18,
    targetItemsLabel: '二十到二十五条',
    minChars: 3600,
    minDeepItems: 3,
    requiredKeywords: [
      { label: '全球地缘或安全动态', anyOf: ['安全', '军事', '冲突', '外交', '谈判', '制裁', '联盟', '战争', '和平', '防务', '核', '停火'] },
      { label: '美国或欧美政经', anyOf: ['美国', '白宫', '国会', '欧洲', '欧盟', '英国', '法国', '德国', '总统', '政府', '法案', '大选'] },
      { label: '商业金融或前沿科技', anyOf: ['贸易', '关税', '科技', '芯片', '能源', '企业', '投资', '商业', '供应链'] },
    ],
    sources: '路透社、美联社、英国广播公司、纽约时报、美国全国公共广播电台、德国之声（英/德文）、半岛电视台、法国世界报（法文）、法广（法文）、西班牙国家报（西文）、朝日新闻（日文）',
    radarQueries: [
      'Reuters AP BBC NYT top world geopolitics news past 24 hours',
      'Le Monde El Pais Der Spiegel DW Asahi major international politics past 24 hours',
      'major regional diplomacy secondary international politics news past 24 hours',
    ],
    editorialBrief: [
      '综合英语、法语、德语、西班牙语与日语的主流国际信源（路透社、美联社、英国广播公司、纽约时报、美国全国公共广播电台、德国之声、半岛电视台、法国世界报、法广、西班牙国家报、朝日新闻等），将外语报道准确自然地译写为简体中文播报稿。',
      '剔除娱乐、体育、花边。聚焦全球地缘与安全、美国与欧美政经、商业金融与前沿科技三大方向。',
      '重点深挖二线重要国际新闻、地区外交与政经深度细节，写明背景来龙去脉、核心事实与关键数据对比。',
      '按新闻事件聚类去重，合并多方信源的独有细节，在句末用自然口语说明信源（例如“据路透社和法国世界报报道”）；若不同媒体立场或数据有分歧，直接点出。',
      '内部区分节奏：挑选3到4条当日最重磅事件作为“重点深讲”（每条220到300字）；其余二线事件作为“快讯速览”（每条130到200字），信息密度高且不拖沓。',
      '严禁编造新闻；宁缺毋滥，但必须认真充分检索以达到二十到二十五条目标体量。',
    ].join('\n'),
  },
  {
    id: 'global-hotspots',
    name: '全球多领域热点',
    schedule: 'daily',
    timeRangeLabel: '过去二十四小时',
    minItems: 8,
    targetItemsLabel: '八到十二条（跨领域全网高关注热点）',
    minChars: 1600,
    minDeepItems: 2,
    forbiddenKeywords: ['足球赛', '篮球赛', '网球赛', '奥运奖牌', '世界杯', '英超', '欧冠', 'NBA', 'F1'],
    requiredKeywords: [
      { label: '跨领域真实热点（非纯政治或纯财经）', anyOf: ['事故', '灾害', '气候', '科技', '医疗', '健康', '安全', '调查', '法院', '文化', '社会', '环境', '网络', '隐私', '航班', '能源', '教育'] },
    ],
    sources: '英国广播公司头条、美国全国公共广播电台、纽约时报头版、美联社、连线杂志、新加坡亚洲新闻台、法国世界报头版（法文）、德国明镜周刊（德文）、西班牙国家报（英/西文）、朝日新闻（日文）、端传媒（繁中）',
    radarQueries: [
      'BBC AP NPR NYT biggest viral trending non-sports news stories worldwide past 24 hours',
      'Le Monde Der Spiegel El Pais global disaster health tech privacy court culture trending news',
      'worldwide public interest investigative headline stories climate aviation internet past 24 hours',
    ],
    editorialBrief: [
      '这是一个独立于纯硬政治与纯财经之外的「全球多领域热点」板块，帮助听众迅速了解全世界最近各领域最受关注的大事。',
      '综合英语、法语、德语、西班牙语、日语与繁体中文的多元靠谱信源，将外语报道准确自然译成简体中文；严禁只看简体中文。',
      '覆盖范围（尽量多元不扎堆）：一、重大突发灾害、极端气候、航空航运与基础设施事故；二、消费科技、互联网平台、数据泄露与网络安全事件；三、公共卫生、医学发现、环境生态与生活民生焦点；四、备受全球瞩目的司法判决、深度调查、文化与社会议题。',
      '剔除无营养八卦绯闻、明星花边和纯体育赛事比分。',
      '目标八到十二条；挑2条最受关注的热点做重点深讲（220到300字），其余快讯速览（130到200字），写清为什么全网都在关注、核心事实与后续影响。',
      '严格跨板块去重：绝不重复前面「全球政经与地缘」已经播报过的核心事件。',
    ].join('\n'),
  },
  {
    id: 'global-finance',
    name: '全球金融与财经',
    schedule: 'daily',
    timeRangeLabel: '过去二十四小时',
    minItems: 8,
    targetItemsLabel: '八到十二条（精简体量）',
    minChars: 1600,
    minDeepItems: 2,
    requiredKeywords: [
      { label: '上证与恒生指数表现', anyOf: ['上证', '恒生'] },
      { label: '在岸与离岸人民币汇率', anyOf: ['人民币', '在岸', '离岸'] },
      { label: '央行货币政策或宏观数据', anyOf: ['央行', '中国人民银行', '美联储', '利率', '基点', '通胀', '货币政策', '收益率'] },
      { label: '企业财报并购或头部公司动态', anyOf: ['财报', '并购', '收购', '营收', '利润', '科技', '消费', '公司', '集团', '股'] },
    ],
    sources: '彭博社、金融时报、华尔街日报、路透财经、经济学人、国际清算银行、法国世界报经济版（法文）、日本经济新闻（日文）、中央社财经（繁中）及联合早报财经',
    radarQueries: [
      'Bloomberg FT WSJ Reuters Economist markets central banks commodities earnings past 24 hours',
      'Nikkei Le Monde global economy trade China stocks yuan central bank news past 24 hours',
      '上证指数 恒生指数 收盘 人民币 在岸 离岸 汇率 中国人民银行 最新 过去24小时',
    ],
    editorialBrief: [
      '综合英语、法语、日语、繁体中文与简体中文的权威财经信源（英国广播公司财经、纽约时报财经、消费者新闻与商业频道、市场观察、金融时报、华尔街日报、路透财经、经济学人、国际清算银行、法国世界报经济版、日本经济新闻、中央社等），外语内容准确自然译成简体中文，不要只依赖简体中文聚合源。',
      '剥离纯政治新闻，覆盖全球央行与宏观经济数据、全球股债汇与大宗商品市场、跨国企业财报与重大并购、中国金融市场与宏观政策四大方向。',
      '中国部分必须固定覆盖：上证与恒生指数收盘表现、在岸与离岸人民币汇率变动、中国人民银行货币政策与最新宏观经济数据、以及中国头部科技与消费企业动态。',
      '保持精简体量（八到十二条），不强行注水，但关键数据（涨跌幅、点数、基点、收益率、价格）务必准确且全部写成中文口语读法。',
      '严格跨板块去重：全球政经与全球多领域热点已讲过的事件绝不重复；若有专属金融维度（如油价、债券收益率、汇率反应），只讲独有的新数据与市场影响，绝不复述背景。',
    ].join('\n'),
  },
  {
    id: 'asia-pacific',
    name: '亚太与海外华语',
    schedule: 'daily',
    timeRangeLabel: '过去二十四小时',
    minItems: 11,
    targetItemsLabel: '十二到十八条',
    minChars: 2200,
    minDeepItems: 2,
    requiredKeywords: [
      { label: '东亚地缘动态（中日韩/台海/南海）', anyOf: ['日本', '韩国', '台海', '台湾', '南海', '朝鲜', '东亚', '菲律宾', '外交'] },
      { label: '亚太供应链或经济动向', anyOf: ['供应链', '东南亚', '新加坡', '越南', '印度', '出口', '贸易', '制造', '半导体', '经济'] },
      { label: '海外独立或华语媒体视角', anyOf: ['日经', '亚洲新闻台', '中央社', '法广', '德国之声', '端传媒', '报道者', '联合早报', '调查'] },
    ],
    sources: '路透社、美联社、金融时报、卫报、日经亚洲、日本时报、韩联社、新加坡亚洲新闻台、法广（中/英文）、德国之声（中/英文）、法国世界报（法文）、中央社、端传媒、报道者、关键评论网、香港自由新闻、英国广播公司（中/英文）、纽约时报中文网',
    radarQueries: [
      'Reuters AP Financial Times Guardian Nikkei Asia Japan Times Yonhap Taiwan Japan Korea Philippines news past 24 hours',
      '端传媒 报道者 关键评论网 ABC SBS 海外华人 移民 职场 离散 深度报道',
      'Asia Pacific supply chain trade diplomacy Le Monde DW RFI news past 24 hours',
    ],
    editorialBrief: [
      '综合英语、日语、韩语、法语、繁体中文与简体中文的主流及独立信源（路透社、美联社、金融时报、卫报、日经亚洲、日本时报、韩联社、新加坡亚洲新闻台、法广、德国之声、法国世界报、中央社、端传媒、报道者、关键评论网、香港自由新闻、英国广播公司、纽约时报等），将外语报道准确自然地译写为简体中文播报稿。',
      '严禁只挑简体中文信源，请优先采信并交叉印证多语种一线主流报道与繁体独立调查。',
      '聚焦东亚地缘（中日韩、台海、南海）、亚太供应链与经济动向，以及海外独立华语媒体的调查报道。',
      '硬性留位：本板块必须专门留出两个位置给「海外华人生活与离散议题」（例如北美、澳洲、欧洲、日本、东南亚华人群体的职场、移民政策、外卖/蓝领劳务、留学生处境、文化认同或社会争议，优先参考端传媒、报道者、关键评论网、英国广播公司中文网及澳大利亚广播公司等正规媒体）。',
      '通过深挖区域外交进展、二线供应链数据与海外深度调查来补足真实增量，目标十二到十八条；挑2到3条做重点深讲（220到300字），其余快讯速览（130到200字）。',
      '严格跨板块去重：前面板块已播报过的核心事件不重复；若有专属区域视角或后续增量，只写独有新信息与多方信源差异。',
    ].join('\n'),
  },
  {
    id: 'china-mainland',
    name: '中国大陆突发与社会热点',
    schedule: 'daily',
    timeRangeLabel: '过去二十四小时',
    minItems: 11,
    targetItemsLabel: '十二到十五条（创作热点另行弹性追加）',
    minChars: 2200,
    minDeepItems: 3,
    requiredKeywords: [
      { label: '公共安全或突发事故', anyOf: ['事故', '火灾', '地震', '暴雨', '灾害', '伤亡', '爆炸', '突发', '救援', '安全'] },
      { label: '民生维权与普通人疾苦', anyOf: ['欠薪', '讨薪', '维权', '失业', '裁员', '就业', '物价', '医疗', '教育', '养老', '房贷', '投诉', '底层', '普通人', '生计'] },
      { label: '政策风向或基层治理', anyOf: ['新规', '政策', '通知', '罚没', '罚款', '整治', '监管', '审查', '基层', '公安', '法院', '部门'] },
      { label: '国内热点或深度调查', anyOf: ['热搜', '头条', '调查', '南方周末', '财新', '三联', '人物', '曝光', '网友', '通报', '回应', '联合早报'] },
    ],
    sources: '雪花新闻（李老师不是你老师团队整理）、自由亚洲电台（中/英文）、维权网、香港自由新闻、中国数字时代与404文库、中国人权、联合早报，以及路透社、美联社、英国广播公司、卫报、纽约时报、金融时报、法国世界报、朝日新闻、每日新闻、韩联社等外语主流报道',
    radarQueries: [
      '中国大陆 罢工 讨薪 抗议 集体维权 昨天 YesterdayBigcat 过去24小时',
      'Reuters AP BBC Guardian New York Times Financial Times China society protest rights economy news past 24 hours',
      '中国大陆 头条 热榜 民生 社会热点 事故 就业 医疗 教育 过去24小时',
      '中国大陆 电影 剧集 漫画 文学 AI动画 爆款 下架 审查 争议 过去24小时',
    ],
    editorialBrief: [
      '检索过去24小时内中国大陆的突发事件、集体维权与抗议、尖锐社会争议、人权动态、头条民生热点与深度调查。',
      '多语种信源覆盖：除雪花新闻（李老师不是你老师团队）、自由亚洲电台普通话、维权网、中国数字时代与404文库、中国人权、联合早报外，还必须积极采信并交叉印证路透社、美联社、英国广播公司英文版、卫报、纽约时报、金融时报、自由亚洲电台英文版、香港自由新闻、法国世界报（法文）、朝日新闻与每日新闻（日文）、韩联社（韩文）等主流媒体的中国报道，并准确自然地翻译成简体中文。',
      '只收录确实与中国大陆直接相关的事件，不要把古巴、日本等与中方无直接关系的纯外国新闻塞进本板块。',
      '直面尖锐事实，严禁粉饰太平或改写成官媒安抚口吻！同时严禁引用中共官媒作为单一立场来源，也严禁引用大纪元、新唐人、希望之声、看中国、阿波罗网等法轮功背景媒体。',
      '重要合并规则：维权网、雪花新闻的同类零碎事件尽量多覆盖，但不要每一条都单独成段！把同日多地发生的同类事件（例如多地建筑工人或事业编欠薪讨薪、多起强征拆迁、多起同类良心犯或宗教案判刑）归纳总结成一条综合报道，写明共有几起、涉及哪些地区、代表性细节与各方反差。',
      '按七个小类别动态筛选并合并去重：一、公共安全与突发事故（二到三条）；二、民间维权、集体抗争与劳资民生（二到四条，同类合并总结）；三、社会舆论与争议事件（二到三条，含食品安全、教育医疗、网红封禁、官媒评论翻车）；四、深度调查与民间伦理热议（二到三条，还原底层困境、家庭伦理冲突与多方站队交锋）；五、政策风向与基层治理（二到三条，直接影响日常生活的行政新规、审查收紧、地方罚没等）；六、公民社会与人权动态（二条，可合并维权网与自由亚洲电台当天同类判刑与抓捕进展）；七、热点创作与文娱审查动态（弹性追踪，有就报、没有绝不硬找，关注音乐、电影、剧集、文学、漫画、人工智能影视动画的刷屏爆款、现象级争议或突发审查封禁）。',
      '视角铁律：听众身处美国旧金山，必须以海外独立旁观者视角客观报道，严禁使用“我国”“国内”“咱们”“有关部门”等中国境内本位称呼，统一称“中国”或“中国大陆”、“当地政府”或“官方通报”。',
      '写清发生时间、具体地点或平台、事件经过、当事人处境、各方反差细节及后续反应。严格跨板块去重，严禁出现英文账号名、网址或英文缩写，也绝不允许在检索不到时编造虚假突发事件。',
    ].join('\n'),
  },
  {
    id: 'ai-industry',
    name: '人工智能产业',
    schedule: 'daily',
    timeRangeLabel: '过去二十四小时',
    minItems: 13,
    targetItemsLabel: '十五到二十条',
    minChars: 2600,
    minDeepItems: 3,
    requiredKeywords: [
      { label: '新模型发布或商业投融资', anyOf: ['模型', '发布', '融资', '收购', '美元', '推出', '商业', '产品'] },
      { label: '权威评测或基准测试', anyOf: ['评测', '基准', '榜单', '测试', '对比', '幻觉', '对齐', '跑分', '准确率'] },
      { label: '开源项目或开发工具', anyOf: ['开源', '权重', '框架', '工具', '部署', '智能体', '社区', '代码托管', '抱抱脸'] },
      { label: '算力硬件或政策安全', anyOf: ['芯片', '算力', '硬件', '显卡', '数据中心', '政策', '监管', '安全', '法案'] },
    ],
    sources: '麻省理工科技评论、The Verge、TechCrunch、OpenAI、Hugging Face、Ars Technica、Rest of World（全球科技）、Sifted（欧洲科技）、法国世界报科技版（法文）、ITmedia AI（日文）',
    radarQueries: [
      'MIT Technology Review The Verge TechCrunch AI news model release funding past 24 hours',
      'Rest of World Sifted Le Monde ITmedia global Europe Japan AI regulation open source past 24 hours',
      'trending GitHub Hugging Face open source AI agent model tool past 24 hours',
      'AI compute chip Nvidia GPU data center policy safety regulation past 24 hours',
    ],
    editorialBrief: [
      '检索过去24小时内英语、法语与日语的全球一线科技与人工智能媒体（麻省理工科技评论、The Verge、TechCrunch、Ars Technica、OpenAI、Hugging Face、Rest of World、Sifted、法国世界报科技版、ITmedia AI 等），外语报道准确自然译成简体中文，兼顾美国、欧洲、日本与全球南方视角。',
      '按四大方向分类覆盖：一、前沿新闻与行业动态（新模型发布、重大投融资并购统一以美元计价、商业落地）；二、前沿评测与基准进展（权威榜单变动、第三方实测对比、幻觉与对齐测试、基准测试审计）；三、亮点开源项目与工具（过去24小时 GitHub 与 Hugging Face 高热度开源权重、智能体框架、开发工具与本地部署方案，必须写明解决了什么痛点、有什么实用价值）；四、算力硬件与政策安全。',
      '目标十五到二十条；挑选3条左右最重磅的做重点深讲（220到300字），其余快讯速览（130到200字）。',
      '严格跨板块去重；已有事件只写专属技术、算法或工程落地的新细节。',
      '按简体中文圈真实科技圈习惯命名：OpenAI、Anthropic、DeepMind、GitHub、Hugging Face、Python、Rust、GPT、Claude、Gemini、TechCrunch、The Verge、API、AI、GPU 等平时就直呼英文的专名直接保留英文，不要强行硬翻成“开放人工智能公司”“抱抱脸社区”“代码托管平台”“科技紧缩网”等怪词；英伟达、谷歌、微软、苹果、麻省理工科技评论等常用中文名保持中文；百分比、美元金额与数字范围用中文口语读法。',
    ].join('\n'),
  },
  {
    id: 'science-weekly',
    name: '本周全球前沿科学突破',
    schedule: 'saturday',
    timeRangeLabel: '过去七天',
    minItems: 10,
    targetItemsLabel: '十到十五项突破',
    minChars: 2400,
    minDeepItems: 4,
    requiredKeywords: [
      { label: '物理或量子突破', anyOf: ['物理', '量子', '超导', '粒子', '光学', '聚变'] },
      { label: '生物医药或基因技术', anyOf: ['基因', '细胞', '医药', '疫苗', '蛋白', '癌症', '疗法', '临床', '病毒'] },
      { label: '航空航天或能源新材料', anyOf: ['航天', '太空', '探测', '望远镜', '行星', '电池', '材料', '能源', '光伏'] },
    ],
    sources: '《自然》、《科学》、科学日报、量子杂志、奇点枢纽、物理资讯网、NASA、法国世界报科学版（法文）、德国光谱科学（德文）',
    radarQueries: [
      'Nature Science Cell major scientific breakthroughs past 7 days',
      'Quanta Magazine Le Monde Sciences Spektrum physics quantum biotech past 7 days',
      'NASA space exploration new energy materials breakthrough past 7 days',
    ],
    editorialBrief: [
      '检索过去7天内英语、法语与德语的一线科学权威媒体（《自然》、《科学》、科学日报、量子杂志、奇点枢纽、物理资讯网、NASA、法国世界报科学版、德国光谱科学等），外语内容准确自然译成简体中文。',
      '剔除养生保健类伪科普，聚焦五大领域：基础物理与量子计算、生物医药与基因技术、脑科学与人工智能交叉、航空航天与深空探测、新能源与新材料。',
      '梳理十到十五项真正具有里程碑意义的突破。每条务必用通俗易懂的语言拆解三件事：解决了什么传统难题、核心实验原理是什么、距离真实商业化或实际应用还有多远。',
      '所有期刊名、机构缩写、专业术语与科学单位一律写成标准中文全称（如太瓦时、纳米、百分之二十五），数字范围全部口语化。',
    ].join('\n'),
  },
  {
    id: 'weekly-recap',
    name: '本周大事回顾',
    schedule: 'sunday',
    timeRangeLabel: '过去七天',
    minItems: 6,
    targetItemsLabel: '六到八条主线复盘（含一条下周前瞻）',
    minChars: 1800,
    minDeepItems: 5,
    requiredKeywords: [],
    sources: '汇总本周七日已核实的多语种主流与独立信源归档（无额外抓取）',
    radarQueries: [
      'major global world news week in review past 7 days',
    ],
    editorialBrief: [
      '每周日专属总复盘板块：直接梳理过去七天（周一至周日）已经核实并归档的多语种新闻，帮助听众站在更高视角看清这一周究竟发生了哪些大事、各条主线如何演变。',
      '不要机械复读某一条旧快讯，而是把跨多天发展的重要事件合并成清晰的主线脉络：挑选六到七条本周最值得记住的大事（尽量兼顾全球政经与地缘、全球多领域热点、金融与市场、亚太与海外华人、中国大陆突发与社会民生、人工智能与科技），每条二百三十到三百二十字，讲清“本周经历了哪些关键转折、核心数据与多方立场、为什么它对接下来很重要”。',
      '最后必须专门写一条「下周值得关注的关键节点」，指出下周已确定或大概率落地的重大日程、政策截止日或后续悬念。',
      '视角与格式铁律：保持旧金山海外独立旁观者视角，严禁中共官媒或法轮功系口径；按简中圈习惯保留常用英文专名（如 OpenAI、AI、API、GDP 等）；热梗/代号/年份逐位读且统一用“零”；零符号、零空行、句末自然带出本周综合信源。',
    ].join('\n'),
  },
  {
    id: 'acg-weekly',
    name: '本周中日韩美二次元产业',
    schedule: 'sunday',
    timeRangeLabel: '过去七天',
    minItems: 12,
    targetItemsLabel: '十六条左右（四大板块乘以四地）',
    minChars: 2600,
    minDeepItems: 3,
    requiredKeywords: [
      { label: '漫画与条漫', anyOf: ['漫画', '条漫', '连载', '单行本'] },
      { label: '游戏（主机/独立/手游）', anyOf: ['游戏', '手游', '主机', '独立游戏', 'Steam', '蒸汽平台', '任天堂', '索尼'] },
      { label: '动画与剧场版', anyOf: ['动画', '剧场版', '番剧', '新番', '电影'] },
      { label: '中国代表动态', anyOf: ['中国', '国漫', '国产'] },
      { label: '日本代表动态', anyOf: ['日本', '日漫', '东京'] },
      { label: '韩国代表动态', anyOf: ['韩国', '韩漫', '首尔'] },
      { label: '美国代表动态', anyOf: ['美国', '美漫', '北美', '好莱坞'] },
    ],
    sources: '动画新闻网、IGN、Game Developer、The Beat、Siliconera、4Gamer（日文）、日本动画漫画游戏（日文）、韩国网漫动画游戏（韩文）、巴哈姆特GNN（繁中）',
    radarQueries: [
      'Anime News Network manga webtoon anime theatrical release news past 7 days',
      '4Gamer 日本 アニメ 漫画 ゲーム 韓国 웹툰 애니메이션 行业动态 past 7 days',
      'IGN Game Developer 巴哈姆特 indie anime game China Japan Korea US news past 7 days',
    ],
    editorialBrief: [
      '检索过去7天内英语、日语、韩语与繁体中文的一手二次元行业资讯（动画新闻网、IGN、Game Developer、The Beat、Siliconera、4Gamer、日文动画漫画聚合、韩文网漫聚合、巴哈姆特GNN），准确译写为简体中文，绝不仅依赖二手简中或纯英文转述。',
      '严格按“漫画与条漫”、“游戏（含主机、独立与二次元手游）”、“动画与剧场版”、“跨区社区与破圈热点”四大板块划分。',
      '硬性要求：每个板块内都必须分别覆盖中国、日本、韩国、美国四地的代表性动态（新作连载发行、海外版权出海、平台与工作室政策变动、破圈事件），过滤无意义饭圈吵架。',
      '按简中圈习惯保留 Steam、IGN 等常用英文名，其余作品/媒体用标准中文译名。',
    ].join('\n'),
  },
  {
    id: 'chinese-deep-weekly',
    name: '本周华语深度与被删档案精选',
    schedule: 'sunday',
    timeRangeLabel: '过去一到两周（含慢更独立深度精品）',
    minItems: 4,
    targetItemsLabel: '四到六篇深度拆解',
    minChars: 1200,
    minDeepItems: 4,
    requiredKeywords: [
      { label: '深度调查或独立媒体特稿', anyOf: ['端传媒', '报道者', '关键评论网', '莽莽', '低音', '雪花', '调查', '特稿'] },
    ],
    sources: '端传媒、报道者、关键评论网、莽莽杂志、低音播客、中国数字时代与404文库（中/英文）、中国人权、雪花新闻深度整理、Rest of World（英文中国调查）',
    radarQueries: [
      '端传媒 报道者 莽莽 低音 中国数字时代 404文库 深度调查 精选',
      'Rest of World China Digital Times English deep investigation China society tech',
    ],
    editorialBrief: [
      '每周日专属深度专栏：从端传媒、报道者、关键评论网、莽莽杂志、低音播客、中国数字时代与404文库（中/英文版）、中国人权报告、雪花新闻深度整理及 Rest of World 英文调查中，精选四到六篇真正有分量、值得反复回味的深度调查、离散华人口述故事或被删档案记录，外语报道准确译成简体中文。',
      '每篇扩充到二百六十到三百六十个汉字，讲清三件事：这篇报道聚焦哪群人或哪件事、核心调查细节与冲突在哪、为什么在今天这个节点特别值得记住。',
      '严禁引用中共官媒宣传或法轮功背景媒体；严禁出现英文账号标识、网址与多余符号；保持旧金山海外独立观察者的平视、冷静与人文关怀。',
    ].join('\n'),
  },
  {
    id: 'serendipity',
    name: '未知领域与破茧视野',
    schedule: 'daily',
    timeRangeLabel: '近期鲜活报道与跨学科新发现',
    minItems: 3,
    targetItemsLabel: '严格三条（每天轮换三个不同冷门领域）',
    minChars: 650,
    minDeepItems: 3,
    forbiddenKeywords: ['体育', '足球', '篮球', '网球', '羽毛球', '棒球', '高尔夫', '橄榄球', '冰球', 'F1', '赛车', '奥运', '联赛', '世界杯', '英超', '欧冠', 'NBA'],
    requiredKeywords: [],
    sources: '史密森尼杂志、永旺思想杂志、冷门地图奇观、鹦鹉螺跨学科杂志、生命科学网及全球冷门领域真实报道',
    radarQueries: [
      'fascinating niche science history anthropology architecture discovery recent article',
      'unexpected cultural design linguistics ecology hidden infrastructure recent story',
    ],
    editorialBrief: [
      '这是一个专门帮听众“破除信息茧房”的彩蛋板块，严格只写三条（每条220到300字）。',
      '绝对禁区：严禁任何体育赛事或运动相关内容（如足球、篮球、网球、赛车、奥运、联赛等），严禁娱乐八卦、饭圈、养生鸡汤、带货软文，也不要重复前面政经、金融、亚太、中国突发、人工智能板块的常见老话题。',
      '每条务必挑一个彼此完全不同的跨学科冷门真实故事（如考古人类学、深海生态、城市建筑、海底光缆与航运、古籍印刷、濒危语言、行为心理实验、全球农业粮食、法医与破案科学、声音与小众音乐史、工业设计、火山地震、拉美或非洲冷门社会故事等）。',
      '用有画面感、像朋友喝咖啡聊奇闻一样的自然口吻拆解三件事：最近发现了什么新鲜事或反常识现象、它背后的底层逻辑是什么、以及和我们熟悉的世界有什么奇妙联系。',
    ].join('\n'),
  },
];

export const SERENDIPITY_DOMAINS = [
  { zh: '考古与人类学新发现', en: 'archaeology anthropology ancient discovery' },
  { zh: '深海与极端生态', en: 'deep sea extreme ecology marine biology discovery' },
  { zh: '城市规划与建筑奇观', en: 'urban planning architecture design hidden city' },
  { zh: '全球农业与粮食科技', en: 'agriculture food science heritage crops' },
  { zh: '语言学与濒危语种', en: 'linguistics endangered language writing system' },
  { zh: '声音艺术与小众音乐史', en: 'acoustics sound history rare musical instrument' },
  { zh: '行为心理与社会实验', en: 'behavioral psychology social experiment human decision' },
  { zh: '法医与古代破案科学', en: 'forensic science cold case history investigation' },
  { zh: '航海史与天文历法', en: 'maritime history navigation ancient astronomy calendar' },
  { zh: '工业设计与日用品演化', en: 'industrial design everyday object history ergonomics' },
  { zh: '全球冷门基础设施与物流', en: 'submarine cable shipping logistics hidden infrastructure' },
  { zh: '昆虫社会与仿生学', en: 'entomology insect society biomimicry robotics' },
  { zh: '古籍修复与印刷史', en: 'book restoration typography printing history archive' },
  { zh: '火山冰川与地球深处', en: 'volcanology glacier geology deep earth' },
  { zh: '公共卫生与流行病史', en: 'public health epidemiology medical history' },
  { zh: '非主流哲学与思想史', en: 'philosophy history of ideas ethics culture' },
  { zh: '睡眠梦境与认知神经', en: 'sleep dreaming cognitive science perception' },
  { zh: '拉美与非洲冷门社会故事', en: 'Latin America Africa local culture innovation story' },
  { zh: '气候工程与极地考察', en: 'polar expedition climate adaptation geoengineering' },
  { zh: '密码学历史与信息编码', en: 'cryptography history cipher information theory' },
  { zh: '微生态与真菌网络', en: 'mycology fungi network microbiome discovery' },
  { zh: '博物学收藏与自然史博物馆', en: 'natural history museum specimen archive discovery' },
  { zh: '手工艺传承与传统材料', en: 'traditional craft ceramics textile materials science' },
  { zh: '地图学与边境地理奇闻', en: 'cartography geography border enclave mapping' },
];

export function pickDailySerendipityDomains(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const start = Date.UTC(y, 0, 1);
  const cur = Date.UTC(y, m - 1, d);
  const dayOfYear = Math.floor((cur - start) / 86400000);
  const total = SERENDIPITY_DOMAINS.length;
  // Step by 3 so consecutive days rotate completely fresh domains without repeating for 8 days
  const base = (dayOfYear * 3) % total;
  return [
    SERENDIPITY_DOMAINS[base % total],
    SERENDIPITY_DOMAINS[(base + 7) % total],
    SERENDIPITY_DOMAINS[(base + 15) % total],
  ];
}

export function getSectionsForWeekday(weekdayEn) {
  const dailyCore = SECTIONS.filter((s) => s.schedule === 'daily' && s.id !== 'serendipity');
  const weekend = SECTIONS.filter(
    (s) =>
      (s.schedule === 'saturday' && weekdayEn === 'Saturday') ||
      (s.schedule === 'sunday' && weekdayEn === 'Sunday')
  );
  const serendipity = SECTIONS.filter((s) => s.id === 'serendipity');
  return [...dailyCore, ...weekend, ...serendipity];
}
