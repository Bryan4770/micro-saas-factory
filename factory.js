const fs = require('fs');
const path = require('path');

const d = s => Buffer.from(s, 'base64').toString('utf8');
const SITE_URL = d('aHR0cHM6Ly9icnlhbjQ3NzAuZ2l0aHViLmlvL21pY3JvLXNhYXMtZmFjdG9yeS9wdWJsaWM=');
const HN_URL = d('aHR0cHM6Ly9obi5hbGdvbGlhLmNvbS9hcGkvdjEvc2VhcmNoX2J5X2RhdGU=');
const HN_ITEM = d('aHR0cHM6Ly9uZXdzLnljb21iaW5hdG9yLmNvbS9pdGVtP2lkPQ==');
const AI_GET = d('aHR0cHM6Ly90ZXh0LnBvbGxpbmF0aW9ucy5haS8=');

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

  const aiRes = await fetch(`${AI_GET}${encodeURIComponent(prompt)}?json=true`);
  const text = await aiRes.text();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('Bad AI response: ' + text.slice(0, 200));
  const tool = JSON.parse(text.slice(start, end + 1));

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
  console.log('THREAD URL:', tool.threadUrl);
  console.log('COPY-PASTE REPLY:', `${tool.replyText} ${SITE_URL}/${tool.slug}/`);
}

run().catch(err => { console.error(err); process.exit(1); });
