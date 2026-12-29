(function () {
  const showTitleEl = document.getElementById('show-title');
  const issueSelect = document.getElementById('issue-select');
  const articleEl = document.getElementById('issue-article');
  const demoBadge = document.getElementById('demo-badge');
  const qaStatusBadge = document.getElementById('qa-status-badge');
  const qaSummaryEl = document.getElementById('qa-summary');
  const qaSectionsEl = document.getElementById('qa-sections');
  const qaNoteEl = document.getElementById('qa-sanitizer-note');
  const modeGroupedBtn = document.getElementById('mode-grouped');
  const modePlainBtn = document.getElementById('mode-plain');
  const copyTextBtn = document.getElementById('copy-text-btn');
  const copySourceUrlBtn = document.getElementById('copy-source-url');
  const copySourceJsonBtn = document.getElementById('copy-source-json');
  const oneClickSourceLink = document.getElementById('one-click-source');
  const oneClickBookshelfLink = document.getElementById('one-click-bookshelf');
  const fullRssBtn = document.getElementById('full-rss-link');
  const openSectionsModalBtn = document.getElementById('open-sections-modal-btn');
  const sectionSubsList = document.getElementById('section-subs-list');
  const subModal = document.getElementById('sub-modal');
  const subModalClose = document.getElementById('sub-modal-close');
  const themeToggleBtn = document.getElementById('theme-toggle');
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
  const toastEl = document.getElementById('toast');

  let viewMode = 'grouped';
  let currentIssue = null;
  let toastTimer = null;

  function showToast(msg) {
    toastEl.textContent = msg;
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
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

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
    const showName = showTitleEl.textContent || '朝闻晨报';
    const meta = `共 ${issue.qa?.totalItems ?? 0} 条 · 预计朗读 ${issue.qa?.estimatedMinutes ?? 0} 分钟`;
    const bullets = highlights.map((h) => `• ${h}`).join('\n');
    return [
      `【${showName}】${issue.displayDate}（${issue.weekdayZh}）`,
      meta,
      '',
      '今日重点：',
      bullets || '• 请点击下方链接查看全文',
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

    // Warm dark editorial backdrop matching site default theme
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#191612');
    grad.addColorStop(1, '#24201a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle accent bar
    ctx.fillStyle = '#df6c58';
    ctx.fillRect(0, 0, 12, height);

    // Outer inner frame
    drawRoundedRect(ctx, 42, 38, width - 84, height - 76, 22);
    ctx.fillStyle = '#1e1b17';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#3c342b';
    ctx.stroke();

    // Cover image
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

    // Text column
    const tx = 408;
    const tw = width - tx - 78;
    const showName = showTitleEl.textContent || '朝闻晨报';

    ctx.fillStyle = '#df6c58';
    ctx.font = '600 22px "Microsoft YaHei UI", "PingFang SC", sans-serif';
    ctx.fillText(`美西时间每日早报 · ${new URL(window.location.href).host}`, tx, 114);

    ctx.fillStyle = '#f2ece2';
    ctx.font = 'bold 46px Georgia, "Noto Serif SC", "Microsoft YaHei UI", serif';
    ctx.fillText(`${issue.displayDate} ${showName}`, tx, 174);

    ctx.fillStyle = '#9fd3cd';
    ctx.font = '500 23px "Microsoft YaHei UI", "PingFang SC", sans-serif';
    ctx.fillText(
      `${issue.weekdayZh}  ·  共 ${issue.qa?.totalItems ?? 0} 条  ·  预计晓晓朗读 ${issue.qa?.estimatedMinutes ?? 0} 分钟`,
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
    ctx.fillText('今日重点', tx, 282);

    let y = 324;
    ctx.font = '500 26px "Microsoft YaHei UI", "PingFang SC", sans-serif';
    for (const h of highlights) {
      const lines = wrapCanvasText(ctx, `• ${h}`, tw, 2);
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
    ctx.fillText(`阅读全文与书源：${getChapterShareUrl(issue)}`, coverX, 558);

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
    showToast('已下载分享卡片图，可直接上传到 Substack');
  }

  function openShareModal() {
    if (!currentIssue || !shareModal) {
      showToast('请等待新闻载入后再分享');
      return;
    }
    const highlights = pickHighlights(currentIssue, 4);
    const chapterUrl = getChapterShareUrl(currentIssue);
    shareCardDomain.textContent = new URL(chapterUrl).host;
    shareCardTitle.textContent = currentIssue.chapterTitle || `${currentIssue.displayDate} 朝闻晨报`;
    shareCardMeta.textContent = `${currentIssue.weekdayZh} · 共 ${currentIssue.qa?.totalItems ?? 0} 条 · 预计朗读 ${currentIssue.qa?.estimatedMinutes ?? 0} 分钟`;
    shareCardList.innerHTML = highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('');
    shareTextBox.value = buildShareText(currentIssue, highlights, chapterUrl);
    shareCopyLinkBtn.setAttribute('data-url', chapterUrl);
    shareModal.hidden = false;
  }

  function initTheme() {
    const saved = localStorage.getItem('morningpulse-theme');
    const isDark = saved !== 'light';
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    themeToggleBtn.textContent = isDark ? '浅色纸感' : '深色护眼';
    themeToggleBtn.addEventListener('click', () => {
      const nextDark = document.documentElement.getAttribute('data-theme') !== 'dark';
      document.documentElement.setAttribute('data-theme', nextDark ? 'dark' : 'light');
      localStorage.setItem('morningpulse-theme', nextDark ? 'dark' : 'light');
      themeToggleBtn.textContent = nextDark ? '浅色纸感' : '深色护眼';
    });
  }

  function renderIssue(issue) {
    currentIssue = issue;
    demoBadge.hidden = !issue.isDemo;

    const metaLine = `${escapeHtml(issue.weekdayZh)} · 共 ${issue.qa.totalItems} 条 · 约 ${issue.qa.totalChars} 字 · 预计晓晓朗读 ${issue.qa.estimatedMinutes} 分钟 · 模型：${escapeHtml(issue.modelUsed)}`;

    if (viewMode === 'plain') {
      const paragraphs = String(issue.content || '')
        .split('\n')
        .filter(Boolean)
        .map((p) => `<p>${escapeHtml(p)}</p>`)
        .join('');
      articleEl.innerHTML = `
        <h2 class="issue-title">${escapeHtml(issue.chapterTitle)}</h2>
        <div class="issue-meta">${metaLine}（下方文字与「阅读」书源抓取的正文完全一致）</div>
        <div class="narration-text">${paragraphs}</div>
      `;
    } else {
      const sectionsHtml = (issue.sections || [])
        .map((sec) => {
          const itemsHtml = (sec.items || [])
            .map((item) => {
              const tierBadge = item.tier === 'deep'
                ? '<span class="badge badge-accent">重点深讲</span>'
                : '<span class="badge">快讯速览</span>';
              const catBadge = item.category
                ? `<span class="badge badge-ok">${escapeHtml(item.category)}</span>`
                : '';
              return `
                <div class="news-item">
                  <div class="news-tags">${tierBadge}${catBadge}</div>
                  <p class="news-text">${escapeHtml(item.text)}</p>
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
              ${sec.transition ? `<p class="sec-transition">${escapeHtml(sec.transition)}</p>` : ''}
              ${itemsHtml}
            </section>
          `;
        })
        .join('');

      articleEl.innerHTML = `
        <h2 class="issue-title">${escapeHtml(issue.chapterTitle)}</h2>
        <div class="issue-meta">${metaLine}</div>
        ${issue.opening ? `<div class="lead-box">${escapeHtml(issue.opening)}</div>` : ''}
        ${sectionsHtml}
        ${issue.closing ? `<div class="closing-box">${escapeHtml(issue.closing)}</div>` : ''}
      `;
    }

    renderQa(issue);
  }

  function renderQa(issue) {
    const qa = issue.qa || {};
    if (issue.isDemo) {
      qaStatusBadge.className = 'badge badge-amber';
      qaStatusBadge.textContent = '演示样刊';
    } else if (qa.allPassed) {
      qaStatusBadge.className = 'badge badge-ok';
      qaStatusBadge.textContent = '全部达标';
    } else {
      qaStatusBadge.className = 'badge badge-amber';
      qaStatusBadge.textContent = '部分需关注';
    }

    qaSummaryEl.innerHTML = `
      <div class="qa-stat"><div class="qa-stat-label">当日条数</div><div class="qa-stat-val">${qa.totalItems ?? 0}</div></div>
      <div class="qa-stat"><div class="qa-stat-label">净字数</div><div class="qa-stat-val">${qa.totalChars ?? 0}</div></div>
      <div class="qa-stat"><div class="qa-stat-label">预计朗读</div><div class="qa-stat-val">${qa.estimatedMinutes ?? 0} 分</div></div>
      <div class="qa-stat"><div class="qa-stat-label">漏网补录</div><div class="qa-stat-val">+${qa.gapCheckAdded ?? 0}</div></div>
    `;

    qaSectionsEl.innerHTML = (qa.sectionResults || [])
      .map((sec) => {
        const badge = sec.passed
          ? '<span class="badge badge-ok">达标</span>'
          : '<span class="badge badge-amber">提醒</span>';
        const issuesHtml =
          sec.issues && sec.issues.length
            ? `<div class="qa-sec-issues">${sec.issues.map(escapeHtml).join('；')}</div>`
            : '';
        const tags = [];
        if (sec.rssCount) tags.push(`RSS ${sec.rssCount}`);
        if (sec.freeSearchCount) tags.push(`免费搜 ${sec.freeSearchCount}`);
        else if (sec.usedWebSearch) tags.push('联网');
        const sourceTag = tags.length ? ` · ${tags.join('+')}` : '';
        return `
          <div class="qa-sec-row">
            <div class="qa-sec-top"><span>${escapeHtml(sec.sectionName)}</span>${badge}</div>
            <div class="qa-sec-meta">${sec.itemCount}/${sec.minItems} 条 · ${sec.charCount} 字${sourceTag} · 补写 ${sec.retriesUsed || 0} 次</div>
            ${issuesHtml}
          </div>
        `;
      })
      .join('');

    const san = qa.sanitizer || {};
    const dedupeLine =
      qa.sourceFilteredDuplicates !== undefined || qa.draftRemovedDuplicates !== undefined
        ? `<br>隔日与跨板块去重：源头过滤旧闻 <strong>${qa.sourceFilteredDuplicates ?? 0}</strong> 条 · 出稿剔除重复 <strong>${qa.draftRemovedDuplicates ?? 0}</strong> 条。`
        : '';
    qaNoteEl.innerHTML = `
      晓晓格式质检：已自动清洗 <strong>${san.fixes ?? 0}</strong> 处符号/数字；
      残留空行 <strong>${san.blankLineCount ?? 0}</strong> 处；
      保留英文专名 <strong>${san.residualAsciiLetters ?? 0}</strong> 处；
      残留数字 <strong>${san.residualDigits ?? 0}</strong> 处。${dedupeLine}
    `;
  }

  async function loadIssueByDate(date) {
    articleEl.innerHTML = '<p class="loading-tip">正在加载该期播报稿…</p>';
    const res = await fetch(`./data/issues/${encodeURIComponent(date)}.json`);
    if (!res.ok) throw new Error('未能读取该期内容');
    const issue = await res.json();
    renderIssue(issue);
  }

  async function init() {
    initTheme();

    const sourceJsonUrl = new URL('./legado-source.json', window.location.href).href;
    const catalogJsonUrl = new URL('./data/catalog.json', window.location.href).href;
    if (oneClickSourceLink) {
      oneClickSourceLink.href = `legado://import/bookSource?src=${encodeURIComponent(sourceJsonUrl)}`;
    }
    if (oneClickBookshelfLink) {
      oneClickBookshelfLink.href = `legado://import/addToBookshelf?src=${encodeURIComponent(catalogJsonUrl)}`;
    }
    if (fullRssBtn) {
      fullRssBtn.addEventListener('click', () => {
        const rssUrl = new URL('./rss.xml', window.location.href).href;
        copyTextSafe(rssUrl, '已复制全集 RSS 订阅网址');
      });
    }

    modeGroupedBtn.addEventListener('click', () => {
      viewMode = 'grouped';
      modeGroupedBtn.classList.add('active');
      modePlainBtn.classList.remove('active');
      if (currentIssue) renderIssue(currentIssue);
    });

    modePlainBtn.addEventListener('click', () => {
      viewMode = 'plain';
      modePlainBtn.classList.add('active');
      modeGroupedBtn.classList.remove('active');
      if (currentIssue) renderIssue(currentIssue);
    });

    copyTextBtn.addEventListener('click', async () => {
      if (!currentIssue) return;
      await navigator.clipboard.writeText(currentIssue.content || '');
      showToast('已复制整期纯文字播报稿');
    });

    copySourceUrlBtn.addEventListener('click', async () => {
      const url = new URL('./legado-source.json', window.location.href).href;
      await navigator.clipboard.writeText(url);
      showToast('已复制书源链接，去「阅读」选网络导入');
    });

    copySourceJsonBtn.addEventListener('click', async () => {
      const res = await fetch('./legado-source.json');
      const jsonText = await res.text();
      await navigator.clipboard.writeText(jsonText);
      showToast('已复制书源 JSON，去「阅读」选剪贴板导入');
    });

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
        if (u) copyTextSafe(u, '已复制今日专属链接（粘贴到 Substack 会自动展开卡片）');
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

    try {
      const secRes = await fetch('./data/sections-index.json');
      if (secRes.ok && sectionSubsList) {
        const secData = await secRes.json();
        const list = secData.sections || [];
        if (!list.length) {
          sectionSubsList.innerHTML = '<p class="loading-tip">暂无独立板块订阅信息。</p>';
        } else {
          sectionSubsList.innerHTML = list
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
                    <a class="btn btn-sm btn-primary" href="legado://import/bookSource?src=${encodeURIComponent(srcAbs)}">书源</a>
                    <a class="btn btn-sm btn-teal" href="legado://import/addToBookshelf?src=${encodeURIComponent(catAbs)}">书架</a>
                    <button type="button" class="btn btn-sm sub-rss-copy-btn" data-sec-idx="${idx}">RSS</button>
                  </div>
                </div>
              `;
            })
            .join('');

          sectionSubsList.querySelectorAll('.sub-rss-copy-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
              const sec = list[Number(btn.getAttribute('data-sec-idx'))];
              if (!sec) return;
              const rssUrl = new URL(sec.rssPath, window.location.href).href;
              copyTextSafe(rssUrl, `已复制「${sec.name}」RSS 订阅网址`);
            });
          });
        }
      }
    } catch {
      if (sectionSubsList) {
        sectionSubsList.innerHTML = '<p class="loading-tip">未能读取独立板块列表，请稍后刷新重试。</p>';
      }
    }

    try {
      const res = await fetch('./data/catalog.json');
      const catalog = await res.json();
      if (catalog.showName) showTitleEl.textContent = catalog.showName;
      const chapters = (catalog.chapters || []).slice().reverse();
      if (!chapters.length) {
        articleEl.innerHTML = '<p class="loading-tip">还没有生成任何一期新闻。</p>';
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
      articleEl.innerHTML =
        '<p class="loading-tip">加载目录失败。若在本地双击 HTML 打开，请运行 npm run preview 通过本地网址预览。</p>';
    }
  }

  init();
})();
