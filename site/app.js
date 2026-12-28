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
  const sectionSubsGrid = document.getElementById('section-subs-grid');
  const subModal = document.getElementById('sub-modal');
  const subModalTitle = document.getElementById('sub-modal-title');
  const subModalDesc = document.getElementById('sub-modal-desc');
  const subModalSource = document.getElementById('sub-modal-source');
  const subModalBookshelf = document.getElementById('sub-modal-bookshelf');
  const subModalRss = document.getElementById('sub-modal-rss');
  const subModalClose = document.getElementById('sub-modal-close');
  const themeToggleBtn = document.getElementById('theme-toggle');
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
    if (subModalRss) {
      subModalRss.addEventListener('click', () => {
        const rssUrl = subModalRss.getAttribute('data-rss-url') || '';
        if (rssUrl) copyTextSafe(rssUrl, '已复制该板块 RSS 订阅网址');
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

    if (subModal && subModalClose) {
      subModalClose.addEventListener('click', () => {
        subModal.hidden = true;
      });
      subModal.addEventListener('click', (e) => {
        if (e.target === subModal) subModal.hidden = true;
      });
    }

    try {
      const secRes = await fetch('./data/sections-index.json');
      if (secRes.ok && sectionSubsGrid) {
        const secData = await secRes.json();
        const list = secData.sections || [];
        sectionSubsGrid.innerHTML = list
          .map(
            (sec, idx) =>
              `<button type="button" class="sub-pill-btn" data-sec-idx="${idx}">单独订阅${escapeHtml(sec.name)}</button>`
          )
          .join('');

        sectionSubsGrid.querySelectorAll('.sub-pill-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const sec = list[Number(btn.getAttribute('data-sec-idx'))];
            if (!sec || !subModal) return;
            const srcAbs = new URL(sec.sourcePath, window.location.href).href;
            const catAbs = new URL(sec.catalogPath, window.location.href).href;
            subModalTitle.textContent = `单独订阅${sec.name}`;
            subModalDesc.textContent = `更新频率：${sec.scheduleLabel}（当前已有 ${sec.chapterCount ?? 0} 期）。请选择你要使用的订阅方式：`;
            subModalSource.href = `legado://import/bookSource?src=${encodeURIComponent(srcAbs)}`;
            subModalBookshelf.href = `legado://import/addToBookshelf?src=${encodeURIComponent(catAbs)}`;
            subModalRss.setAttribute('data-rss-url', new URL(sec.rssPath, window.location.href).href);
            subModal.hidden = false;
          });
        });
      }
    } catch {
      // Optional section index unavailable yet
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
