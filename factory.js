const fs = require('fs');
const path = require('path');

const d = s => Buffer.from(s, 'base64').toString('utf8');
const TOKEN = process.env.GITHUB_TOKEN;
const SITE_URL = d('aHR0cHM6Ly9icnlhbjQ3NzAuZ2l0aHViLmlvL21pY3JvLXNhYXMtZmFjdG9yeS9wdWJsaWM=');
const HN_URL = d('aHR0cHM6Ly9obi5hbGdvbGlhLmNvbS9hcGkvdjEvc2VhcmNoX2J5X2RhdGU=');
const HN_ITEM = d('aHR0cHM6Ly9uZXdzLnljb21iaW5hdG9yLmNvbS9pdGVtP2lkPQ==');
const AI_URL = d('aHR0cHM6Ly9tb2RlbHMuZ2l0aHViLmFpL2luZmVyZW5jZS9jaGF0L2NvbXBsZXRpb25z');

async function run() {
  const hnRes = await fetch(`${HN_URL}?query=calculator%20OR%20tool&tags=ask_hn&hitsPerPage=10`);
  const hnData = await hnRes.json();
  const posts = (hnData.hits || []).map(h => ({
    title: h.title,
    text: (h.story_text || '').slice(0, 400),
    url: `${HN_ITEM}${h.objectID}`
  }));

  const prompt = `Pick ONE problem from these posts (or invent a useful niche calculator/converter) and build a standalone single-page HTML web tool using Tailwind CSS CDN. Include a "Share on X" button and a "Buy Me a Coffee" link.
Posts: ${JSON.stringify(posts)}

Return ONLY valid JSON with these exact keys:
{
  "slug": "url-friendly-name",
  "toolName": "Human Readable Name",
  "threadUrl": "original_post_url",
  "tweetText": "Short tweet under 220 chars",
  "replyText": "Helpful non-spammy comment sharing the free tool",
  "htmlCode": "<!DOCTYPE html>..."
}`;

  const aiRes = await fetch(AI_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'openai/gpt-4o-mini',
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
  console.log('THREAD URL:', tool.threadUrl);
  console.log('COPY-PASTE REPLY:', `${tool.replyText} ${SITE_URL}/${tool.slug}/`);
}

run().catch(err => { console.error(err); process.exit(1); });
