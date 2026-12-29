(function () {
  const showTitleEl = document.getElementById('show-title');
  const siteTaglineEl = document.getElementById('site-tagline');
  const issueSelect = document.getElementById('issue-select');
  const articleEl = document.getElementById('issue-article');
  const demoBadge = document.getElementById('demo-badge');
  const modeGroupedBtn = document.getElementById('mode-grouped');
  const modePlainBtn = document.getElementById('mode-plain');
  const copyTextBtn = document.getElementById('copy-text-btn');
  const listenWebBtn = document.getElementById('listen-web-btn');
  const fullRssBtn = document.getElementById('full-rss-link');
  const openSectionsModalBtn = document.getElementById('open-sections-modal-btn');
  const openLegadoModalBtn = document.getElementById('open-legado-modal-btn');
  const legadoModal = document.getElementById('legado-modal');
  const legadoModalClose = document.getElementById('legado-modal-close');
  const copySourceUrlBtn = document.getElementById('copy-source-url');
  const copySourceJsonBtn = document.getElementById('copy-source-json');
  const oneClickSourceLink = document.getElementById('one-click-source');
  const oneClickBookshelfLink = document.getElementById('one-click-bookshelf');
  const sectionSubsList = document.getElementById('section-subs-list');
  const subModal = document.getElementById('sub-modal');
  const subModalClose = document.getElementById('sub-modal-close');
  const themeToggleBtn = document.getElementById('theme-toggle');
  const zhToggleBtn = document.getElementById('zh-toggle');
  const shareTodayBtn = document.getElementById('share-today-btn');
  const shareModal = document.getElementById('share-modal');
  const shareModalClose = document.getElementById('share-modal-close');
  const shareCardDomain = document.getElementById('share-card-domain');
  const shareCardTitle = document.getElementById('share-card-title');
  const shareCardMeta = document.getElementById('share-card-meta');
  const shareCardList = document.getElementById('share-card-list');
  const shareTextBox = document.getElementById('share-text-box');
  const shareCopyAllBtn = document.getElementById('share-copy-all');
  const shareCopyLinkBtn = document.getElementById('share-copy-link');
  const shareDownloadImgBtn = document.getElementById('share-download-img');
  const searchToggleBtn = document.getElementById('search-toggle-btn');
  const searchPanel = document.getElementById('search-panel');
  const searchInput = document.getElementById('search-input');
  const searchCloseBtn = document.getElementById('search-close-btn');
  const searchResultsEl = document.getElementById('search-results');
  const ttsBar = document.getElementById('tts-player-bar');
  const ttsPrevBtn = document.getElementById('tts-prev');
  const ttsPlayPauseBtn = document.getElementById('tts-play-pause');
  const ttsNextBtn = document.getElementById('tts-next');
  const ttsRateBtn = document.getElementById('tts-rate');
  const ttsStatusEl = document.getElementById('tts-status');
  const ttsCloseBtn = document.getElementById('tts-close');
  const toastEl = document.getElementById('toast');

  let viewMode = 'grouped';
  let currentIssue = null;
  let zhMode = localStorage.getItem('morningpulse-zh') === 'tc' ? 'tc' : 'sc';
  let searchIndex = null;
  let toastTimer = null;
  let sectionsListCache = [];

  // Browser-native Web Speech TTS state
  const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
  let ttsQueue = [];
  let ttsIndex = 0;
  let ttsPlaying = false;
  let ttsPaused = false;
  const ttsRates = [1.0, 1.25, 1.5, 0.9];
  let ttsRateIdx = 0;
  let ttsSessionId = 0;

  function toDisplayText(str) {
    const raw = String(str || '');
    if (zhMode === 'tc' && window.ZH_CONVERT && typeof window.ZH_CONVERT.toTraditional === 'function') {
      return window.ZH_CONVERT.toTraditional(raw);
    }
    return raw;
  }

  function showToast(msg) {
    toastEl.textContent = toDisplayText(msg);
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2800);
  }

  async function copyTextSafe(text, okMsg) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    showToast(okMsg);
  }

  function escapeHtml(str) {
    return toDisplayText(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function initTheme() {
    const saved = localStorage.getItem('morningpulse-theme');
    const isDark = saved !== 'light';
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    themeToggleBtn.textContent = toDisplayText(isDark ? '浅色纸感' : '深色护眼');
    themeToggleBtn.addEventListener('click', () => {
      const nextDark = document.documentElement.getAttribute('data-theme') !== 'dark';
      document.documentElement.setAttribute('data-theme', nextDark ? 'dark' : 'light');
      localStorage.setItem('morningpulse-theme', nextDark ? 'dark' : 'light');
      themeToggleBtn.textContent = toDisplayText(nextDark ? '浅色纸感' : '深色护眼');
    });
  }

  function applyStaticChromeLanguage() {
    zhToggleBtn.textContent = zhMode === 'tc' ? '简体' : '繁體';
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    themeToggleBtn.textContent = toDisplayText(isDark ? '浅色纸感' : '深色护眼');
    if (showTitleEl) showTitleEl.textContent = toDisplayText('朝闻晨报');
    if (siteTaglineEl) siteTaglineEl.textContent = toDisplayText('不站队、不洗地、不灌水。每天一份给全球华人的清醒新闻简报。');
    renderSectionsList();
    if (currentIssue) renderIssue(currentIssue);
  }

  function initZhToggle() {
    zhToggleBtn.textContent = zhMode === 'tc' ? '简体' : '繁體';
    zhToggleBtn.addEventListener('click', () => {
      zhMode = zhMode === 'tc' ? 'sc' : 'tc';
      localStorage.setItem('morningpulse-zh', zhMode);
      applyStaticChromeLanguage();
      showToast(zhMode === 'tc' ? '已切換為繁體中文' : '已切换为简体中文');
    });
  }

  // ---- Browser-native Web Speech TTS (zero cost, works on iOS / Mac / Windows / Android) ----
  function pickChineseVoice() {
    if (!synth) return null;
    const voices = synth.getVoices() || [];
    const preferLang = zhMode === 'tc' ? /^zh[-_](TW|HK)/i : /^zh[-_]CN/i;
    const neural = voices.find((v) => preferLang.test(v.lang) && /natural|neural|xiaoxiao|yunxi|hsiaochen|meijia/i.test(v.name));
    if (neural) return neural;
    const exact = voices.find((v) => preferLang.test(v.lang));
    if (exact) return exact;
    return voices.find((v) => /^zh/i.test(v.lang)) || null;
  }

  function collectReadableParagraphs() {
    const els = Array.from(articleEl.querySelectorAll('[data-tts-idx]'));
    return els.map((el) => ({
      el,
      text: el.textContent.trim(),
    }));
  }

  function highlightActiveParagraph(idx) {
    articleEl.querySelectorAll('.tts-active').forEach((el) => el.classList.remove('tts-active'));
    const entry = ttsQueue[idx];
    if (entry && entry.el) {
      entry.el.classList.add('tts-active');
      entry.el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function updateTtsBar() {
    if (!ttsQueue.length) {
      ttsStatusEl.textContent = toDisplayText('准备就绪');
      return;
    }
    const label = ttsPaused ? '已暂停' : (ttsPlaying ? '正在朗读' : '已停止');
    ttsStatusEl.textContent = toDisplayText(`${label} · 第 ${Math.min(ttsIndex + 1, ttsQueue.length)} / ${ttsQueue.length} 段`);
    ttsPlayPauseBtn.textContent = toDisplayText(ttsPaused ? '继续' : (ttsPlaying ? '暂停' : '播放'));
    ttsRateBtn.textContent = `${ttsRates[ttsRateIdx].toFixed(ttsRates[ttsRateIdx] === 1 || ttsRates[ttsRateIdx] === 1.5 ? 1 : 2)}x`;
  }

  function stopTts(hideBar = false) {
    ttsSessionId += 1;
    ttsPlaying = false;
    ttsPaused = false;
    if (synth) synth.cancel();
    articleEl.querySelectorAll('.tts-active').forEach((el) => el.classList.remove('tts-active'));
    if (hideBar) ttsBar.hidden = true;
    updateTtsBar();
  }

  function speakAt(idx) {
    if (!synth) {
      showToast('当前浏览器不支持内置语音朗读，建议使用 Edge、Safari 或 Chrome 打开');
      return;
    }
    ttsQueue = collectReadableParagraphs();
    if (!ttsQueue.length) {
      showToast('请等待新闻载入后再收听');
      return;
    }
    if (idx < 0) idx = 0;
    if (idx >= ttsQueue.length) {
      stopTts(false);
      ttsStatusEl.textContent = toDisplayText('本期已播报完毕');
      return;
    }

    ttsSessionId += 1;
    const mySession = ttsSessionId;
    synth.cancel();
    ttsIndex = idx;
    ttsPlaying = true;
    ttsPaused = false;
    ttsBar.hidden = false;
    highlightActiveParagraph(ttsIndex);
    updateTtsBar();

    const utter = new SpeechSynthesisUtterance(ttsQueue[ttsIndex].text);
    const voice = pickChineseVoice();
    if (voice) utter.voice = voice;
    utter.lang = voice?.lang || (zhMode === 'tc' ? 'zh-TW' : 'zh-CN');
    utter.rate = ttsRates[ttsRateIdx];
    utter.onend = () => {
      if (mySession !== ttsSessionId) return;
      if (ttsPaused) return;
      if (ttsIndex + 1 < ttsQueue.length) {
        speakAt(ttsIndex + 1);
      } else {
        stopTts(false);
        ttsStatusEl.textContent = toDisplayText('本期已播报完毕');
      }
    };
    utter.onerror = () => {
      if (mySession !== ttsSessionId) return;
      ttsPlaying = false;
      updateTtsBar();
    };
    synth.speak(utter);
  }

  function bindParagraphClicks() {
    articleEl.querySelectorAll('[data-tts-idx]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number(el.getAttribute('data-tts-idx'));
        if (Number.isFinite(idx)) speakAt(idx);
      });
    });
  }

  // ---- Share Card & Preview ----
  function pickHighlights(issue, limit = 4) {
    const picks = [];
    const seen = new Set();
    const sections = issue.sections || [];
    for (const sec of sections) {
      const items = sec.items || [];
      const chosen = items.find((it) => it.tier === 'deep' && it.titleKey) || items.find((it) => it.titleKey);
      if (!chosen) continue;
      const key = String(chosen.titleKey).trim();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      picks.push(key);
      if (picks.length >= limit) return picks;
    }
    for (const sec of sections) {
      for (const it of sec.items || []) {
        const key = String(it.titleKey || '').trim();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        picks.push(key);
        if (picks.length >= limit) return picks;
      }
    }
    return picks;
  }

  function getChapterShareUrl(issue) {
    return new URL(`./chapters/${encodeURIComponent(issue.date)}.html`, window.location.href).href;
  }

  function buildShareText(issue, highlights, chapterUrl) {
    const showName = toDisplayText('朝闻晨报');
    const meta = `共 ${issue.qa?.totalItems ?? 0} 条 · 预计收听 ${issue.qa?.estimatedMinutes ?? 0} 分钟`;
    const bullets = highlights.map((h) => `• ${toDisplayText(h)}`).join('\n');
    return [
      `【${showName}】${issue.displayDate}（${issue.weekdayZh}）`,
      toDisplayText(meta),
      '',
      toDisplayText('今日重点：'),
      bullets || toDisplayText('• 请点击下方链接查看全文'),
      '',
      chapterUrl,
    ].join('\n');
  }

  function wrapCanvasText(ctx, text, maxWidth, maxLines) {
    const lines = [];
    let current = '';
    for (const ch of String(text || '')) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = ch;
        if (lines.length >= maxLines) break;
      } else {
        current = test;
      }
    }
    if (current && lines.length < maxLines) lines.push(current);
    return lines;
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  async function downloadShareCardPng(issue) {
    const highlights = pickHighlights(issue, 4);
    const width = 1200;
    const height = 630;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#191612');
    grad.addColorStop(1, '#24201a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = '#df6c58';
    ctx.fillRect(0, 0, 12, height);

    drawRoundedRect(ctx, 42, 38, width - 84, height - 76, 22);
    ctx.fillStyle = '#1e1b17';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#3c342b';
    ctx.stroke();

    const coverImg = await loadImage('./cover.jpg');
    const coverX = 76;
    const coverY = 82;
    const coverW = 290;
    const coverH = 410;
    if (coverImg) {
      ctx.save();
      drawRoundedRect(ctx, coverX, coverY, coverW, coverH, 16);
      ctx.clip();
      ctx.drawImage(coverImg, coverX, coverY, coverW, coverH);
      ctx.restore();
    }

    const tx = 408;
    const tw = width - tx - 78;
    const showName = toDisplayText('朝闻晨报');

    ctx.fillStyle = '#df6c58';
    ctx.font = '600 22px "Microsoft YaHei UI", "PingFang SC", sans-serif';
    ctx.fillText(`${toDisplayText('给全球华人的清醒新闻简报')} · ${new URL(window.location.href).host}`, tx, 114);

    ctx.fillStyle = '#f2ece2';
    ctx.font = 'bold 46px Georgia, "Noto Serif SC", "Microsoft YaHei UI", serif';
    ctx.fillText(`${issue.displayDate} ${showName}`, tx, 174);

    ctx.fillStyle = '#9fd3cd';
    ctx.font = '500 23px "Microsoft YaHei UI", "PingFang SC", sans-serif';
    ctx.fillText(
      toDisplayText(`${issue.weekdayZh}  ·  共 ${issue.qa?.totalItems ?? 0} 条  ·  预计收听 ${issue.qa?.estimatedMinutes ?? 0} 分钟`),
      tx,
      218
    );

    ctx.strokeStyle = '#3c342b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tx, 242);
    ctx.lineTo(tx + tw, 242);
    ctx.stroke();

    ctx.fillStyle = '#c7bcab';
    ctx.font = '600 21px "Microsoft YaHei UI", "PingFang SC", sans-serif';
    ctx.fillText(toDisplayText('今日重点'), tx, 282);

    let y = 324;
    ctx.font = '500 26px "Microsoft YaHei UI", "PingFang SC", sans-serif';
    for (const h of highlights) {
      const lines = wrapCanvasText(ctx, `• ${toDisplayText(h)}`, tw, 2);
      ctx.fillStyle = '#f2ece2';
      for (const line of lines) {
        ctx.fillText(line, tx, y);
        y += 34;
      }
      y += 14;
      if (y > 530) break;
    }

    ctx.fillStyle = '#938676';
    ctx.font = '500 20px "Microsoft YaHei UI", "PingFang SC", sans-serif';
    ctx.fillText(`${toDisplayText('全文与订阅')}：${getChapterShareUrl(issue)}`, coverX, 558);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) {
      showToast('生成卡片图失败，请改用复制链接');
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `morning-news-${issue.date}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('已下载分享卡片图，可直接上传到社交平台');
  }

  function openShareModal() {
    if (!currentIssue || !shareModal) {
      showToast('请等待新闻载入后再分享');
      return;
    }
    const highlights = pickHighlights(currentIssue, 4);
    const chapterUrl = getChapterShareUrl(currentIssue);
    shareCardDomain.textContent = new URL(chapterUrl).host;
    shareCardTitle.textContent = toDisplayText(currentIssue.chapterTitle || `${currentIssue.displayDate} 朝闻晨报`);
    shareCardMeta.textContent = toDisplayText(`${currentIssue.weekdayZh} · 共 ${currentIssue.qa?.totalItems ?? 0} 条 · 预计收听 ${currentIssue.qa?.estimatedMinutes ?? 0} 分钟`);
    shareCardList.innerHTML = highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('');
    shareTextBox.value = buildShareText(currentIssue, highlights, chapterUrl);
    shareCopyLinkBtn.setAttribute('data-url', chapterUrl);
    shareModal.hidden = false;
  }

  // ---- Render Issue ----
  function renderIssue(issue, highlightTitle = '') {
    currentIssue = issue;
    demoBadge.hidden = !issue.isDemo;

    const metaLine = `${escapeHtml(issue.weekdayZh)} · 共 ${issue.qa.totalItems} 条 · 约 ${issue.qa.totalChars} 字 · 预计收听 ${issue.qa.estimatedMinutes} 分钟`;

    let ttsCounter = 0;
    if (viewMode === 'plain') {
      const paragraphs = String(issue.content || '')
        .split('\n')
        .filter(Boolean)
        .map((p) => {
          const id = ttsCounter;
          ttsCounter += 1;
          return `<p class="tts-clickable" data-tts-idx="${id}">${escapeHtml(p)}</p>`;
        })
        .join('');
      articleEl.innerHTML = `
        <h2 class="issue-title">${escapeHtml(issue.chapterTitle)}</h2>
        <div class="issue-meta">${metaLine}</div>
        <div class="narration-text">${paragraphs}</div>
      `;
    } else {
      const openingHtml = issue.opening
        ? (() => {
            const id = ttsCounter;
            ttsCounter += 1;
            return `<div class="lead-box tts-clickable" data-tts-idx="${id}">${escapeHtml(issue.opening)}</div>`;
          })()
        : '';

      const sectionsHtml = (issue.sections || [])
        .map((sec) => {
          const transHtml = sec.transition
            ? (() => {
                const id = ttsCounter;
                ttsCounter += 1;
                return `<p class="sec-transition tts-clickable" data-tts-idx="${id}">${escapeHtml(sec.transition)}</p>`;
              })()
            : '';

          const itemsHtml = (sec.items || [])
            .map((item) => {
              const id = ttsCounter;
              ttsCounter += 1;
              const tierBadge = item.tier === 'deep'
                ? '<span class="badge badge-accent">重点深讲</span>'
                : '<span class="badge">快讯速览</span>';
              const catBadge = item.category
                ? `<span class="badge badge-ok">${escapeHtml(item.category)}</span>`
                : '';
              const matchedClass = highlightTitle && item.titleKey === highlightTitle ? ' search-hit' : '';
              return `
                <div class="news-item${matchedClass}">
                  <div class="news-tags">${tierBadge}${catBadge}</div>
                  <p class="news-text tts-clickable" data-tts-idx="${id}">${escapeHtml(item.text)}</p>
                </div>
              `;
            })
            .join('');

          return `
            <section class="sec-block">
              <h3 class="sec-title">
                <span>${escapeHtml(sec.name)}</span>
                <span class="badge">${sec.itemCount} 条</span>
              </h3>
              ${transHtml}
              ${itemsHtml}
            </section>
          `;
        })
        .join('');

      const closingHtml = issue.closing
        ? (() => {
            const id = ttsCounter;
            ttsCounter += 1;
            return `<div class="closing-box tts-clickable" data-tts-idx="${id}">${escapeHtml(issue.closing)}</div>`;
          })()
        : '';

      articleEl.innerHTML = `
        <h2 class="issue-title">${escapeHtml(issue.chapterTitle)}</h2>
        <div class="issue-meta">${metaLine}</div>
        ${openingHtml}
        ${sectionsHtml}
        ${closingHtml}
      `;
    }

    bindParagraphClicks();

    if (highlightTitle) {
      const hitEl = articleEl.querySelector('.search-hit');
      if (hitEl) hitEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function renderSectionsList() {
    if (!sectionSubsList) return;
    if (!sectionsListCache.length) return;
    sectionSubsList.innerHTML = sectionsListCache
      .map((sec, idx) => {
        const srcAbs = new URL(sec.sourcePath, window.location.href).href;
        const catAbs = new URL(sec.catalogPath, window.location.href).href;
        return `
          <div class="sub-section-row">
            <div class="sub-section-info">
              <div class="sub-section-name">${escapeHtml(sec.name)}</div>
              <div class="sub-section-meta">${escapeHtml(sec.scheduleLabel)} · 已有 ${sec.chapterCount ?? 0} 期</div>
            </div>
            <div class="sub-section-actions">
              <button type="button" class="btn btn-sm btn-teal sub-rss-copy-btn" data-sec-idx="${idx}">RSS</button>
              <a class="btn btn-sm" href="legado://import/bookSource?src=${encodeURIComponent(srcAbs)}">${escapeHtml('书源')}</a>
              <a class="btn btn-sm" href="legado://import/addToBookshelf?src=${encodeURIComponent(catAbs)}">${escapeHtml('书架')}</a>
            </div>
          </div>
        `;
      })
      .join('');

    sectionSubsList.querySelectorAll('.sub-rss-copy-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sec = sectionsListCache[Number(btn.getAttribute('data-sec-idx'))];
        if (!sec) return;
        const rssUrl = new URL(sec.rssPath, window.location.href).href;
        copyTextSafe(rssUrl, `已复制「${sec.name}」RSS 订阅网址`);
      });
    });
  }

  // ---- Search ----
  async function ensureSearchIndex() {
    if (searchIndex) return searchIndex;
    const res = await fetch('./data/search-index.json');
    if (!res.ok) return [];
    const data = await res.json();
    searchIndex = data.items || [];
    return searchIndex;
  }

  async function runSearch(query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) {
      searchResultsEl.innerHTML = '';
      return;
    }
    const items = await ensureSearchIndex();
    const matches = items.filter((it) => {
      const hay = `${it.titleKey} ${it.excerpt} ${it.sectionName} ${it.date}`.toLowerCase();
      return hay.includes(q);
    }).slice(0, 20);

    if (!matches.length) {
      searchResultsEl.innerHTML = `<p class="search-empty">${escapeHtml('未找到相关新闻，请换个关键词试试。')}</p>`;
      return;
    }
    searchResultsEl.innerHTML = matches
      .map(
        (m, idx) => `
        <button type="button" class="search-result-row" data-ridx="${idx}">
          <div class="search-result-meta">${escapeHtml(m.displayDate)} · ${escapeHtml(m.sectionName)}</div>
          <div class="search-result-title">${escapeHtml(m.titleKey || m.excerpt.slice(0, 36))}</div>
        </button>
      `
      )
      .join('');

    searchResultsEl.querySelectorAll('.search-result-row').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const hit = matches[Number(btn.getAttribute('data-ridx'))];
        if (!hit) return;
        viewMode = 'grouped';
        modeGroupedBtn.classList.add('active');
        modePlainBtn.classList.remove('active');
        issueSelect.value = hit.date;
        searchPanel.hidden = true;
        await loadIssueByDate(hit.date, hit.titleKey);
      });
    });
  }

  async function loadIssueByDate(date, highlightTitle = '') {
    stopTts(true);
    articleEl.innerHTML = `<p class="loading-tip">${escapeHtml('正在加载该期播报稿…')}</p>`;
    const res = await fetch(`./data/issues/${encodeURIComponent(date)}.json`);
    if (!res.ok) throw new Error('未能读取该期内容');
    const issue = await res.json();
    renderIssue(issue, highlightTitle);
  }

  async function init() {
    initTheme();
    initZhToggle();

    const sourceJsonUrl = new URL('./legado-source.json', window.location.href).href;
    const catalogJsonUrl = new URL('./data/catalog.json', window.location.href).href;
    if (oneClickSourceLink) {
      oneClickSourceLink.href = `legado://import/bookSource?src=${encodeURIComponent(sourceJsonUrl)}`;
    }
    if (oneClickBookshelfLink) {
      oneClickBookshelfLink.href = `legado://import/addToBookshelf?src=${encodeURIComponent(catalogJsonUrl)}`;
    }

    if (listenWebBtn) {
      listenWebBtn.addEventListener('click', () => speakAt(0));
    }
    if (ttsPlayPauseBtn) {
      ttsPlayPauseBtn.addEventListener('click', () => {
        if (!synth) return;
        if (ttsPlaying && !ttsPaused) {
          ttsPaused = true;
          synth.pause();
          updateTtsBar();
        } else if (ttsPaused) {
          ttsPaused = false;
          synth.resume();
          updateTtsBar();
        } else {
          speakAt(ttsIndex || 0);
        }
      });
    }
    if (ttsPrevBtn) ttsPrevBtn.addEventListener('click', () => speakAt(ttsIndex - 1));
    if (ttsNextBtn) ttsNextBtn.addEventListener('click', () => speakAt(ttsIndex + 1));
    if (ttsRateBtn) {
      ttsRateBtn.addEventListener('click', () => {
        ttsRateIdx = (ttsRateIdx + 1) % ttsRates.length;
        updateTtsBar();
        if (ttsPlaying && !ttsPaused) speakAt(ttsIndex);
      });
    }
    if (ttsCloseBtn) ttsCloseBtn.addEventListener('click', () => stopTts(true));

    if (fullRssBtn) {
      fullRssBtn.addEventListener('click', () => {
        const rssUrl = new URL('./rss.xml', window.location.href).href;
        copyTextSafe(rssUrl, '已复制全集 RSS 订阅网址');
      });
    }

    modeGroupedBtn.addEventListener('click', () => {
      stopTts(true);
      viewMode = 'grouped';
      modeGroupedBtn.classList.add('active');
      modePlainBtn.classList.remove('active');
      if (currentIssue) renderIssue(currentIssue);
    });

    modePlainBtn.addEventListener('click', () => {
      stopTts(true);
      viewMode = 'plain';
      modePlainBtn.classList.add('active');
      modeGroupedBtn.classList.remove('active');
      if (currentIssue) renderIssue(currentIssue);
    });

    copyTextBtn.addEventListener('click', async () => {
      if (!currentIssue) return;
      await copyTextSafe(toDisplayText(currentIssue.content || ''), '已复制整期纯文字播报稿');
    });

    copySourceUrlBtn.addEventListener('click', async () => {
      const url = new URL('./legado-source.json', window.location.href).href;
      await copyTextSafe(url, '已复制书源链接，去「阅读」选网络导入');
    });

    copySourceJsonBtn.addEventListener('click', async () => {
      const res = await fetch('./legado-source.json');
      const jsonText = await res.text();
      await copyTextSafe(jsonText, '已复制书源 JSON，去「阅读」选剪贴板导入');
    });

    if (openLegadoModalBtn && legadoModal) {
      openLegadoModalBtn.addEventListener('click', () => {
        legadoModal.hidden = false;
      });
      legadoModalClose.addEventListener('click', () => {
        legadoModal.hidden = true;
      });
      legadoModal.addEventListener('click', (e) => {
        if (e.target === legadoModal) legadoModal.hidden = true;
      });
    }

    if (shareTodayBtn && shareModal) {
      shareTodayBtn.addEventListener('click', openShareModal);
      shareModalClose.addEventListener('click', () => {
        shareModal.hidden = true;
      });
      shareModal.addEventListener('click', (e) => {
        if (e.target === shareModal) shareModal.hidden = true;
      });
      shareCopyAllBtn.addEventListener('click', () => {
        copyTextSafe(shareTextBox.value || '', '已复制分享文案与今日链接');
      });
      shareCopyLinkBtn.addEventListener('click', () => {
        const u = shareCopyLinkBtn.getAttribute('data-url') || '';
        if (u) copyTextSafe(u, '已复制今日专属链接');
      });
      shareDownloadImgBtn.addEventListener('click', () => {
        if (currentIssue) downloadShareCardPng(currentIssue);
      });
    }

    if (subModal && subModalClose) {
      if (openSectionsModalBtn) {
        openSectionsModalBtn.addEventListener('click', () => {
          subModal.hidden = false;
        });
      }
      subModalClose.addEventListener('click', () => {
        subModal.hidden = true;
      });
      subModal.addEventListener('click', (e) => {
        if (e.target === subModal) subModal.hidden = true;
      });
    }

    if (searchToggleBtn && searchPanel) {
      searchToggleBtn.addEventListener('click', () => {
        searchPanel.hidden = !searchPanel.hidden;
        if (!searchPanel.hidden) {
          ensureSearchIndex().catch(() => {});
          searchInput.focus();
        }
      });
      searchCloseBtn.addEventListener('click', () => {
        searchPanel.hidden = true;
      });
      let debounce = null;
      searchInput.addEventListener('input', () => {
        clearTimeout(debounce);
        debounce = setTimeout(() => {
          runSearch(searchInput.value).catch(() => {});
        }, 180);
      });
    }

    try {
      const secRes = await fetch('./data/sections-index.json');
      if (secRes.ok && sectionSubsList) {
        const secData = await secRes.json();
        sectionsListCache = secData.sections || [];
        if (!sectionsListCache.length) {
          sectionSubsList.innerHTML = `<p class="loading-tip">${escapeHtml('暂无独立板块订阅信息。')}</p>`;
        } else {
          renderSectionsList();
        }
      }
    } catch {
      if (sectionSubsList) {
        sectionSubsList.innerHTML = `<p class="loading-tip">${escapeHtml('未能读取独立板块列表，请稍后刷新重试。')}</p>`;
      }
    }

    try {
      const res = await fetch('./data/catalog.json');
      const catalog = await res.json();
      const chapters = (catalog.chapters || []).slice().reverse();
      if (!chapters.length) {
        articleEl.innerHTML = `<p class="loading-tip">${escapeHtml('还没有生成任何一期新闻。')}</p>`;
        return;
      }

      issueSelect.innerHTML = chapters
        .map((ch) => `<option value="${escapeHtml(ch.date)}">${escapeHtml(ch.title)}</option>`)
        .join('');

      const params = new URLSearchParams(window.location.search);
      const requested = params.get('date');
      const initial = chapters.find((c) => c.date === requested)?.date || chapters[0].date;
      issueSelect.value = initial;
      await loadIssueByDate(initial);

      issueSelect.addEventListener('change', () => {
        loadIssueByDate(issueSelect.value).catch(() => showToast('切换期数失败'));
      });
    } catch {
      articleEl.innerHTML = `<p class="loading-tip">${escapeHtml('暂时无法载入目录，请稍后刷新重试。')}</p>`;
    }

    if (zhMode === 'tc') {
      applyStaticChromeLanguage();
    }
  }

  init();
})();
