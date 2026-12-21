const fs = require('fs');
const path = require('path');

const d = s => Buffer.from(s, 'base64').toString('utf8');
const SITE_URL = d('aHR0cHM6Ly9icnlhbjQ3NzAuZ2l0aHViLmlvL21pY3JvLXNhYXMtZmFjdG9yeQ==');
const HN_URL = d('aHR0cHM6Ly9obi5hbGdvbGlhLmNvbS9hcGkvdjEvc2VhcmNoX2J5X2RhdGU=');
const HN_ITEM = d('aHR0cHM6Ly9uZXdzLnljb21iaW5hdG9yLmNvbS9pdGVtP2lkPQ==');
const AI_API = d('aHR0cHM6Ly9tb2RlbHMuaW5mZXJlbmNlLmFpLmF6dXJlLmNvbS9jaGF0L2NvbXBsZXRpb25z');
const TW_CDN = d('aHR0cHM6Ly9jZG4udGFpbHdpbmRjc3MuY29t');
const X_SHARE = d('aHR0cHM6Ly90d2l0dGVyLmNvbS9pbnRlbnQvdHdlZXQ=');
const BMC_URL = d('aHR0cHM6Ly9idXltZWFjb2ZmZWUuY29t');

function buildFallbackTool() {
  const slug = 'saas-mrr-calculator-' + Date.now().toString().slice(-4);
  const toolName = 'SaaS MRR & Runway Calculator';
  const htmlCode = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${toolName}</title>
  <script src="${TW_CDN}"></script>
</head>
<body class="bg-slate-50 text-slate-900 min-h-screen flex items-center justify-center p-6">
  <div class="max-w-lg w-full bg-white rounded-2xl shadow-lg p-8 space-y-6">
    <div>
      <a href="../" class="text-sm text-blue-600 hover:underline">&larr; All Tools</a>
      <h1 class="text-2xl font-bold mt-2">${toolName}</h1>
      <p class="text-slate-500 text-sm">Estimate monthly recurring revenue, annual run rate, and cash runway.</p>
    </div>
    <div class="space-y-4">
      <div>
        <label class="block text-sm font-medium">Active Customers</label>
        <input id="customers" type="number" value="120" class="mt-1 w-full border rounded-lg p-2.5" oninput="calc()" />
      </div>
      <div>
        <label class="block text-sm font-medium">Average Price per Month ($)</label>
        <input id="price" type="number" value="29" class="mt-1 w-full border rounded-lg p-2.5" oninput="calc()" />
      </div>
      <div>
        <label class="block text-sm font-medium">Monthly Expenses ($)</label>
        <input id="expenses" type="number" value="1500" class="mt-1 w-full border rounded-lg p-2.5" oninput="calc()" />
      </div>
      <div>
        <label class="block text-sm font-medium">Cash in Bank ($)</label>
        <input id="cash" type="number" value="15000" class="mt-1 w-full border rounded-lg p-2.5" oninput="calc()" />
      </div>
    </div>
    <div class="bg-slate-100 rounded-xl p-4 grid grid-cols-3 gap-4 text-center">
      <div><div class="text-xs text-slate-500">MRR</div><div id="mrr" class="text-lg font-bold text-blue-600">$3,480</div></div>
      <div><div class="text-xs text-slate-500">ARR</div><div id="arr" class="text-lg font-bold text-emerald-600">$41,760</div></div>
      <div><div class="text-xs text-slate-500">Status</div><div id="runway" class="text-lg font-bold">Profitable</div></div>
    </div>
    <div class="flex gap-3 pt-2">
      <a href="${X_SHARE}" target="_blank" class="flex-1 text-center bg-black text-white py-2.5 rounded-lg text-sm font-medium">Share on X</a>
      <a href="${BMC_URL}" target="_blank" class="flex-1 text-center bg-amber-400 text-slate-900 py-2.5 rounded-lg text-sm font-medium">Buy Me a Coffee</a>
    </div>
  </div>
  <script>
    function calc() {
      const c = +document.getElementById('customers').value || 0;
      const p = +document.getElementById('price').value || 0;
      const e = +document.getElementById('expenses').value || 0;
      const cash = +document.getElementById('cash').value || 0;
      const mrr = c * p;
      const net = mrr - e;
      document.getElementById('mrr').textContent = '$' + mrr.toLocaleString();
      document.getElementById('arr').textContent = '$' + (mrr * 12).toLocaleString();
      document.getElementById('runway').textContent = net >= 0 ? 'Profitable' : Math.max(1, Math.floor(cash / Math.abs(net))) + ' mos';
    }
    calc();
  </script>
</body>
</html>`;
  return {
    slug,
    toolName,
    threadUrl: '',
    tweetText: `Built a free ${toolName}!`,
    replyText: 'Here is a free calculator for this:',
    htmlCode
  };
}

async function run() {
  let posts = [];
  try {
    const hnRes = await fetch(`${HN_URL}?query=calculator%20OR%20tool&tags=ask_hn&hitsPerPage=8`);
    const hnText = await hnRes.text();
    if (hnText.trim().startsWith('{')) {
      const hnData = JSON.parse(hnText);
      posts = (hnData.hits || []).map(h => ({
        title: h.title,
        url: `${HN_ITEM}${h.objectID}`
      }));
    }
  } catch (e) {
    console.log('HN fetch skipped:', e.message);
  }

  let tool = null;
  try {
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

    const rawBody = await aiRes.text();
    if (aiRes.ok && rawBody.trim().startsWith('{')) {
      const aiData = JSON.parse(rawBody);
      const text = aiData.choices?.[0]?.message?.content || '';
      const start = text.indexOf('{');
      const end = text.lastIndexOf('}');
      if (start !== -1 && end !== -1) {
        tool = JSON.parse(text.slice(start, end + 1));
      }
    } else {
      console.log('AI API returned non-OK status:', aiRes.status, rawBody.slice(0, 200));
    }
  } catch (e) {
    console.log('AI API error, using fallback generator:', e.message);
  }

  if (!tool || !(tool.htmlCode || tool.html || tool.code)) {
    console.log('Using built-in tool generator...');
    tool = buildFallbackTool();
  }

  const rawHtml = tool.htmlCode || tool.html || tool.code;
  const slug = String(tool.slug || 'micro-tool-' + Date.now()).replace(/[^a-z0-9-]/gi, '-').toLowerCase();
  const toolName = String(tool.toolName || 'Free Micro Tool');

  const toolDir = path.join('public', slug);
  fs.mkdirSync(toolDir, { recursive: true });
  fs.writeFileSync(path.join(toolDir, 'index.html'), rawHtml, 'utf8');

  if (!fs.existsSync('public/index.html')) {
    fs.writeFileSync('public/index.html', `<!DOCTYPE html><html><head><meta charset="UTF-8"><script src="${TW_CDN}"></script><title>Micro-SaaS Factory</title></head><body class="p-10 bg-slate-50"><h1 class="text-3xl font-bold mb-6">Micro-SaaS Factory</h1><ul class="space-y-2 list-disc pl-6">\n      <!-- TOOLS_LIST -->\n    </ul></body></html>`, 'utf8');
  }

  let indexHtml = fs.readFileSync('public/index.html', 'utf8');
  const linkItem = `<li><a href="./${slug}/" class="text-blue-600 underline font-medium">${toolName}</a></li>\n      <!-- TOOLS_LIST -->`;
  if (indexHtml.includes('<!-- TOOLS_LIST -->')) {
    indexHtml = indexHtml.replace('<!-- TOOLS_LIST -->', linkItem);
  } else {
    indexHtml += `\n${linkItem}`;
  }
  fs.writeFileSync('public/index.html', indexHtml, 'utf8');

  console.log('=== NEW TOOL CREATED ===');
  console.log('LIVE URL:', `${SITE_URL}/${slug}/`);
}

run().catch(err => { console.error(err); process.exit(1); });
