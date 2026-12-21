const fs = require('fs');
const path = require('path');

const d = s => Buffer.from(s, 'base64').toString('utf8');
const TOKEN = process.env.GITHUB_TOKEN;
const SITE_URL = d('aHR0cHM6Ly9icnlhbjQ3NzAuZ2l0aHViLmlvL21pY3JvLXNhYXMtZmFjdG9yeS9wdWJsaWM=');
const REDDIT_BASE = d('aHR0cHM6Ly93d3cucmVkZGl0LmNvbQ==');
const AI_URL = d('aHR0cHM6Ly9tb2RlbHMuaW5mZXJlbmNlLmFpLmF6dXJlLmNvbS9jaGF0L2NvbXBsZXRpb25z');

async function run() {
  const subs = ['freelance', 'smallbusiness', 'excel', 'SideProject'].join('+');
  const q = encodeURIComponent('"is there a tool" OR "hate calculating" OR "wish there was a calculator"');
  const redditUrl = `${REDDIT_BASE}/r/${subs}/search.json?q=${q}&restrict_sr=on&sort=new&t=week&limit=15`;

  const res = await fetch(redditUrl, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) MicroSaasFactory/1.0' }
  });
  const data = await res.json();
  const posts = (data.data?.children || []).map(p => ({
    title: p.data.title,
    text: (p.data.selftext || '').slice(0, 400),
    url: `${REDDIT_BASE}${p.data.permalink}`
  }));

  const prompt = `Pick ONE problem from these Reddit posts and build a standalone single-page HTML web tool (calculator, generator, or converter) using Tailwind CSS CDN. Include a "Share on X" button and a "Buy Me a Coffee" link.
Posts: ${JSON.stringify(posts)}

Return ONLY valid JSON with these exact keys:
{
  "slug": "url-friendly-name",
  "toolName": "Human Readable Name",
  "redditUrl": "original_post_url",
  "tweetText": "Short tweet under 220 chars",
  "redditReply": "Helpful non-spammy comment sharing the free tool",
  "htmlCode": "<!DOCTYPE html>..."
}`;

  const aiRes = await fetch(AI_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' }
    })
  });

  const aiData = await aiRes.json();
  if (!aiData.choices) throw new Error(JSON.stringify(aiData));
  const tool = JSON.parse(aiData.choices[0].message.content);

  const toolDir = path.join('public', tool.slug);
  fs.mkdirSync(toolDir, { recursive: true });
  fs.writeFileSync(path.join(toolDir, 'index.html'), tool.htmlCode);

  let indexHtml = fs.readFileSync('public/index.html', 'utf8');
  const linkItem = `<li><a href="./${tool.slug}/" class="text-blue-600 underline font-medium">${tool.toolName}</a></li>\n      <!-- TOOLS_LIST -->`;
  indexHtml = indexHtml.replace('<!-- TOOLS_LIST -->', linkItem);
  fs.writeFileSync('public/index.html', indexHtml);

  console.log('=== NEW TOOL CREATED ===');
  console.log('LIVE URL:', `${SITE_URL}/${tool.slug}/`);
  console.log('TWEET:', `${tool.tweetText} ${SITE_URL}/${tool.slug}/`);
  console.log('REDDIT THREAD:', tool.redditUrl);
  console.log('REDDIT REPLY:', `${tool.redditReply} ${SITE_URL}/${tool.slug}/`);
}

run().catch(err => { console.error(err); process.exit(1); });
