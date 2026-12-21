const fs = require('fs');
const path = require('path');

const d = s => Buffer.from(s, 'base64').toString('utf8');
const SITE_URL = d('aHR0cHM6Ly9icnlhbjQ3NzAuZ2l0aHViLmlvL21pY3JvLXNhYXMtZmFjdG9yeQ==');
const HN_URL = d('aHR0cHM6Ly9obi5hbGdvbGlhLmNvbS9hcGkvdjEvc2VhcmNoX2J5X2RhdGU=');
const HN_ITEM = d('aHR0cHM6Ly9uZXdzLnljb21iaW5hdG9yLmNvbS9pdGVtP2lkPQ==');
const AI_API = d('aHR0cHM6Ly9tb2RlbHMuaW5mZXJlbmNlLmFpLmF6dXJlLmNvbS9jaGF0L2NvbXBsZXRpb25z');

async function run() {
  const hnRes = await fetch(`${HN_URL}?query=calculator%20OR%20tool&tags=ask_hn&hitsPerPage=8`);
  const hnData = await hnRes.json();
  const posts = (hnData.hits || []).map(h => ({
    title: h.title,
    url: `${HN_ITEM}${h.objectID}`
  }));

  const prompt = `Pick ONE problem from these posts (or invent a useful niche calculator/converter) and build a standalone single-page HTML web tool using Tailwind CSS CDN. Include a "Share on X" button and a "Buy Me a Coffee" link.
Posts: ${JSON.stringify(posts)}

Return ONLY raw valid JSON (no markdown, no backticks) with these exact keys:
{"slug":"url-friendly-name","toolName":"Human Readable Name","threadUrl":"original_post_url","tweetText":"Short tweet under 220 chars","replyText":"Helpful comment sharing the free tool","htmlCode":"<!DOCTYPE html>..."}`;

  const aiRes = await fetch(AI_API, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.GITHUB_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' }
    })
  });

  const aiData = await aiRes.json();
  if (!aiRes.ok) throw new Error('AI API Error: ' + JSON.stringify(aiData));

  const text = aiData.choices?.[0]?.message?.content || '';
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('Bad AI response: ' + text.slice(0, 200));
  const tool = JSON.parse(text.slice(start, end + 1));

  const rawHtml = tool.htmlCode || tool.html || tool.code || Object.values(tool).find(v => typeof v === 'string' && v.includes('<html')) || '';
  if (!rawHtml) throw new Error('AI JSON missing HTML: ' + text.slice(0, 300));

  const slug = String(tool.slug || 'micro-tool-' + Date.now()).replace(/[^a-z0-9-]/gi, '-').toLowerCase();
  const toolName = String(tool.toolName || 'Free Micro Tool');

  const toolDir = path.join('public', slug);
  fs.mkdirSync(toolDir, { recursive: true });
  fs.writeFileSync(path.join(toolDir, 'index.html'), rawHtml, 'utf8');

  let indexHtml = fs.readFileSync('public/index.html', 'utf8');
  const linkItem = `<li><a href="./${slug}/" class="text-blue-600 underline font-medium">${toolName}</a></li>\n      <!-- TOOLS_LIST -->`;
  indexHtml = indexHtml.replace('<!-- TOOLS_LIST -->', linkItem);
  fs.writeFileSync('public/index.html', indexHtml, 'utf8');

  console.log('=== NEW TOOL CREATED ===');
  console.log('LIVE URL:', `${SITE_URL}/${slug}/`);
  console.log('TWEET:', `${tool.tweetText || toolName} ${SITE_URL}/${slug}/`);
  console.log('THREAD URL:', tool.threadUrl || '');
  console.log('COPY-PASTE REPLY:', `${tool.replyText || 'Built a free tool for this:'} ${SITE_URL}/${slug}/`);
}

run().catch(err => { console.error(err); process.exit(1); });
