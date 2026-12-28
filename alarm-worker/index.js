// Cloudflare Worker 定时闹钟（morning-news-alarm）
// 作用：每天准点调用 GitHub API 触发「朝闻晨报」workflow_dispatch，彻底绕开 GitHub 自带 cron 丢调度。
// 只需在 Cloudflare Worker 的「设置 -> 变量和机密」里添加机密 GITHUB_TOKEN（仅授权 Ymisex/morning-news 的 Actions 读写）。
// 触发器 Cron 表达式：30 13 * * *（UTC 13:30 = 旧金山冬令时 05:30 / 夏令时 06:30）。

export default {
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(triggerGitHubWorkflow(env));
  },

  // 不暴露公开触发口，避免被他人扫描盗刷 API 额度
  async fetch() {
    return new Response('朝闻晨报定时闹钟运行正常。', {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  },
};

async function triggerGitHubWorkflow(env) {
  const token = env.GITHUB_TOKEN;
  if (!token) {
    console.error('缺少 GITHUB_TOKEN 机密变量');
    return;
  }

  const endpoint =
    'https://api.github.com/repos/Ymisex/morning-news/actions/workflows/daily-news.yml/dispatches';

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'morning-news-alarm-worker',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ref: 'main' }),
  });

  if (res.status === 204) {
    console.log('已成功唤醒 GitHub Actions 朝闻晨报任务！');
    return;
  }

  const text = await res.text();
  console.error(`唤醒失败 HTTP ${res.status}: ${text}`);
}
