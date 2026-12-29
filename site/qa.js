(function () {
  const selectEl = document.getElementById('qa-issue-select');
  const titleEl = document.getElementById('qa-title');
  const statusBadge = document.getElementById('qa-status-badge');
  const summaryEl = document.getElementById('qa-summary');
  const sectionsEl = document.getElementById('qa-sections');
  const noteEl = document.getElementById('qa-sanitizer-note');
  const themeToggleBtn = document.getElementById('theme-toggle');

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

  function renderQa(issue) {
    const qa = issue.qa || {};
    titleEl.textContent = `出稿体检卡 · ${issue.displayDate || issue.date}`;
    if (issue.isDemo) {
      statusBadge.className = 'badge badge-amber';
      statusBadge.textContent = '演示样刊';
    } else if (qa.allPassed) {
      statusBadge.className = 'badge badge-ok';
      statusBadge.textContent = '全部达标';
    } else {
      statusBadge.className = 'badge badge-amber';
      statusBadge.textContent = '部分需关注';
    }

    summaryEl.innerHTML = `
      <div class="qa-stat"><div class="qa-stat-label">当日条数</div><div class="qa-stat-val">${qa.totalItems ?? 0}</div></div>
      <div class="qa-stat"><div class="qa-stat-label">净字数</div><div class="qa-stat-val">${qa.totalChars ?? 0}</div></div>
      <div class="qa-stat"><div class="qa-stat-label">预计收听</div><div class="qa-stat-val">${qa.estimatedMinutes ?? 0} 分</div></div>
      <div class="qa-stat"><div class="qa-stat-label">漏网补录</div><div class="qa-stat-val">+${qa.gapCheckAdded ?? 0}</div></div>
    `;

    sectionsEl.innerHTML = (qa.sectionResults || [])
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
    noteEl.innerHTML = `
      播报格式质检：已自动清洗 <strong>${san.fixes ?? 0}</strong> 处符号/数字；
      残留空行 <strong>${san.blankLineCount ?? 0}</strong> 处；
      保留英文专名 <strong>${san.residualAsciiLetters ?? 0}</strong> 处；
      残留数字 <strong>${san.residualDigits ?? 0}</strong> 处。${dedupeLine}
    `;
  }

  async function loadIssue(date) {
    summaryEl.innerHTML = '<p class="loading-tip">正在加载体检数据…</p>';
    sectionsEl.innerHTML = '';
    const res = await fetch(`./data/issues/${encodeURIComponent(date)}.json`);
    if (!res.ok) throw new Error('未能读取该期体检数据');
    renderQa(await res.json());
  }

  async function init() {
    initTheme();
    try {
      const res = await fetch('./data/catalog.json');
      const catalog = await res.json();
      const chapters = (catalog.chapters || []).slice().reverse();
      if (!chapters.length) {
        summaryEl.innerHTML = '<p class="loading-tip">暂无体检记录。</p>';
        return;
      }
      selectEl.innerHTML = chapters
        .map((ch) => `<option value="${escapeHtml(ch.date)}">${escapeHtml(ch.title)}</option>`)
        .join('');
      const params = new URLSearchParams(window.location.search);
      const requested = params.get('date');
      const initial = chapters.find((c) => c.date === requested)?.date || chapters[0].date;
      selectEl.value = initial;
      await loadIssue(initial);
      selectEl.addEventListener('change', () => {
        loadIssue(selectEl.value).catch(() => {});
      });
    } catch {
      summaryEl.innerHTML = '<p class="loading-tip">加载目录失败，请稍后刷新。</p>';
    }
  }

  init();
})();
