const http = require('http'), fs = require('fs'), path = require('path');
try { process.loadEnvFile(path.join(__dirname, '.env')); } catch { console.log('No .env file found'); }
const KEY = process.env.SARVAM_API_KEY;
const ROOT = path.join(__dirname, 'public');
const TYPES = { '.html':'text/html', '.css':'text/css', '.js':'text/javascript' };

function send(res, code, data) {
  res.writeHead(code, { 'Content-Type':'application/json' });
  res.end(JSON.stringify(data));
}
async function sarvam(url, body) {
  const r = await fetch('https://api.sarvam.ai' + url, {
    method:'POST',
    headers:{ 'Content-Type':'application/json', 'api-subscription-key':KEY },
    body:JSON.stringify(body)
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error?.message || 'Sarvam error ' + r.status);
  return data;
}

http.createServer((req, res) => {
  if (req.method === 'POST') {
    if (!req.headers['content-type']?.startsWith('application/json')) return send(res, 400, { error:'Bad request' });
    let raw = '';
    req.on('data', c => { raw += c; if (raw.length > 10000) req.destroy(); });
    req.on('end', async () => {
      try {
        if (!KEY || KEY.startsWith('paste')) throw new Error('Add your Sarvam key in the .env file, then restart.');
        const b = JSON.parse(raw);
        if (req.url === '/api/chat') {
          const system = `You are Jigi, a kind forest owl teacher for a child aged ${Number(b.age) || 9}. ` +
            `The lesson is "${String(b.topic).slice(0,60)}". Answer only about this lesson, in under 80 simple words. ` +
            'Never ask for personal details. Nothing violent or adult. For any real danger, say: tell a grown-up and call 112.';
          const d = await sarvam('/v1/chat/completions', {
            model:'sarvam-105b-conversations', max_tokens:300, temperature:0.3,
            messages:[{ role:'system', content:system }, { role:'user', content:String(b.question).slice(0,500) }]
          });
          return send(res, 200, { answer:d.choices[0].message.content });
        }
        if (req.url === '/api/speak') {
          const d = await sarvam('/text-to-speech', {
            text:String(b.text).slice(0,2000), target_language_code:'en-IN', model:'bulbul:v3', speaker:'priya'
          });
          return send(res, 200, { audio:d.audios[0] });
        }
        send(res, 404, { error:'Not found' });
      } catch (e) { send(res, 500, { error:e.message }); }
    });
    return;
  }
  const url = req.url.split('?')[0];
  const file = path.join(ROOT, url === '/' ? 'index.html' : url);
  if (!file.startsWith(ROOT + path.sep)) return send(res, 403, { error:'No' });
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, { error:'Not found' });
    res.writeHead(200, { 'Content-Type':(TYPES[path.extname(file)] || 'text/plain') + '; charset=utf-8' });
    res.end(data);
  });
}).listen(3000, '127.0.0.1', () => console.log('Jidnyasa is ready: http://localhost:3000'));
