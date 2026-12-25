// Prima prijavu sa sajta i otvara GitHub issue.
// Tajna GITHUB_TOKEN se postavlja komandom: npx wrangler secret put GITHUB_TOKEN
const json = (data, status, headers) =>
  new Response(JSON.stringify(data), { status, headers: { ...headers, 'Content-Type': 'application/json' } });

// Neutralise @mentions and #refs so a report can't ping people or link other issues.
const safe = (s) => String(s || '').replace(/@/g, '@​').replace(/#(\d)/g, '#​$1');
const clip = (s, n) => String(s || '').trim().slice(0, n);

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Vary': 'Origin',
    };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST') return json({ error: 'method' }, 405, cors);
    if (origin !== env.ALLOWED_ORIGIN) return json({ error: 'origin' }, 403, cors);

    // Origin can be faked outside a browser, so the limits are the real spam guard:
    // per IP, and a site-wide cap so many IPs together can't flood the issue tracker.
    if (env.LIMITER) {
      const { success } = await env.LIMITER.limit({ key: req.headers.get('CF-Connecting-IP') || 'unknown' });
      if (!success) return json({ error: 'rate' }, 429, cors);
    }
    if (env.LIMITER_ALL) {
      const { success } = await env.LIMITER_ALL.limit({ key: 'all' });
      if (!success) return json({ error: 'rate' }, 429, cors);
    }

    let b;
    try { b = await req.json(); } catch { return json({ error: 'json' }, 400, cors); }
    if (!b || typeof b !== 'object' || Array.isArray(b)) return json({ error: 'json' }, 400, cors);
    if (b.website) return json({ ok: true }, 200, cors); // honeypot: bots fill hidden fields

    const description = clip(b.description, 2000);
    if (description.length < 5) return json({ error: 'description' }, 400, cors);
    // Keep only origin + a plain path, so the URL can't carry Markdown, mentions or extra text.
    let u;
    try { u = new URL(clip(b.url, 300)); } catch { return json({ error: 'url' }, 400, cors); }
    const url = u.origin + u.pathname;
    if (!url.startsWith(env.SITE_PREFIX) || !/^[A-Za-z0-9\/_.-]*$/.test(u.pathname)) return json({ error: 'url' }, 400, cors);

    const CATS = { text: 'Проблем у тексту', image: 'Проблем на слици', answers: 'Проблем у одговорима', solution: 'Нетачно решење', other: 'Остале грешке' };
    const category = CATS[b.category];
    if (!category) return json({ error: 'category' }, 400, cors);
    // Quiz name comes from the page address (grade + year), not from the client.
    const m = u.pathname.match(/\/mislisa-([1-4])\/(\d{4})\/?$/);
    const quiz = m ? `„Мислиша“ ${m[2]}, ${m[1]}. разред` : '';
    const n = Number.isInteger(b.n) && b.n > 0 && b.n < 100 ? b.n : null;
    const question = clip(b.question, 1500);

    const title = `${category}: ${quiz || 'сајт'}${n ? ` · задатак ${n}` : ''}`.slice(0, 120);
    const body = [
      `**Страница:** ${url}${n ? `#${n}` : ''}`,
      `**Врста проблема:** ${category}`,
      quiz && `**Квиз:** ${safe(quiz)}`,
      n && `**Задатак:** ${n}`,
      question && `**Текст задатка:**\n> ${safe(question).replace(/\n/g, '\n> ')}`,
      `**Опис проблема:**\n${safe(description)}`,
      '_Пријављено преко дугмета „Пријави“ на сајту._',
    ].filter(Boolean).join('\n\n');

    const r = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/issues`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'kvizovi-prijava',
      },
      body: JSON.stringify({ title, body, labels: ['prijava'], assignees: ['mariajemaria'] }),
    });
    if (!r.ok) return json({ error: 'github', status: r.status }, 502, cors);
    const issue = await r.json();
    return json({ ok: true, number: issue.number }, 200, cors);
  },
};
