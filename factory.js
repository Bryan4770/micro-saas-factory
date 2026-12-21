const fs = require('fs');
const path = require('path');

const d = s => Buffer.from(s, 'base64').toString('utf8');
const TOKEN = process.env.GITHUB_TOKEN;
const SITE_URL = d('aHR0cHM6Ly9icnlhbjQ3NzAuZ2l0aHViLmlvL21pY3JvLXNhYXMtZmFjdG9yeS9wdWJsaWM=');
const REDDIT_BASE = d('aHR0cHM6Ly93d3cucmVkZGl0LmNvbQ==');
const PULLPUSH_URL = d('aHR0cHM6Ly9hcGkucHVsbHB1c2guaW8vcmVkZGl0L3NlYXJjaC9zdWJtaXNzaW9uLw==');
const HN_URL = d('aHR0cHM6Ly9obi5hbGdvbGlhLmNvbS9hcGkvdjEvc2VhcmNoX2J5X2RhdGU=');
const HN_ITEM = d('aHR0cHM6Ly9uZXdzLnljb21iaW5hdG9yLmNvbS9pdGVtP2lkPQ==');
const AI_URL = d('aHR0cHM6Ly9tb2RlbHMuaW5mZXJlbmNlLmFpLmF6dXJlLmNvbS9jaGF0L2NvbXBsZXRpb25z');

async function getPosts() {
  try {
    const res = await fetch(`${PULLPUSH_URL}?subreddit=freelance,smallbusiness,excel,SideProject&q=calculator&size=10`);
    if (res.ok) {
      const data = await res.json();
      if (data.data?.length) {
        return data.data.map(p => ({
          title: p.title,
          text: (p.selftext || '').slice(0, 400),
          url: `${REDDIT_BASE}${p.permalink || ''}`
        }));
      }
    }
  } catch (e) {}

  const hnRes = await fetch(`${HN_URL}?query=calculator%20OR%20tool&tags=ask_hn&hitsPerPage=10`);
  const hnData = await hnRes.json();
  return (hnData.hits || []).map(h => ({
    title: h.title,
    text: (h.story_text || '').slice(0, 400),
    url: `${HN_ITEM}${h.objectID}`
  }));
}

async function run() {
  const posts = await getPosts();

  const prompt = `Pick ONE problem from these posts (or invent a high-demand niche calculator/converter if posts are vague) and build a standalone single-page HTML web tool using Tailwind CSS CDN. Include a "Share on X" button and a "Buy Me a Coffee" link.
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
  console.log('THREAD URL:', tool.redditUrl);
  console.log('COPY-PASTE REPLY:', `${tool.redditReply} ${SITE_URL}/${tool.slug}/`);
}

run().catch(err => { console.error(err); process.exit(1); });
