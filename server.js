// server.js — 灯塔 Beacon 极简后端（Node 18+，零依赖）
// 用法：node server.js  →  http://127.0.0.1:8080（仅本机）
// 局域网访问：HOST=0.0.0.0 node server.js  →  http://本机IP:8080
// 可选写鉴权：BEACON_WRITE_TOKEN=你的令牌 node server.js（写接口需带 X-Write-Token 头）
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const DIR = __dirname, FILE = path.join(DIR, 'data.json');
const PORT = +process.env.PORT || 8080, HOST = process.env.HOST || '127.0.0.1';
const WRITE_TOKEN = process.env.BEACON_WRITE_TOKEN || '';
const ALLOW_ORIGIN = process.env.BEACON_ALLOW_ORIGIN || (HOST === '127.0.0.1' || HOST === 'localhost' ? 'null' : '*');
const MIME = { '.html':'text/html; charset=utf-8', '.json':'application/json; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.svg':'image/svg+xml',
  '.png':'image/png', '.ico':'image/x-icon', '.woff2':'font/woff2' };
function head(extra){ return Object.assign({
  'Access-Control-Allow-Origin':ALLOW_ORIGIN, 'Access-Control-Allow-Methods':'GET,PUT,POST,OPTIONS',
  'Access-Control-Allow-Headers':'Content-Type, X-Write-Token', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff'
}, extra||{}); }
if (!fs.existsSync(FILE)) {
  fs.writeFileSync(FILE, JSON.stringify({ version:2, rev:0, updatedAt:new Date().toISOString(),
    settings:{}, groups:[], links:[], views:[] }, null, 2));
  console.log('已生成空白 data.json');
}
http.createServer((req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, head()); return res.end(); }
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/api/data' && (req.method === 'PUT' || req.method === 'POST')) {
    if (WRITE_TOKEN && req.headers['x-write-token'] !== WRITE_TOKEN) {
      res.writeHead(403, head()); return res.end(JSON.stringify({ok:false, error:'forbidden'}));
    }
    let body = '', size = 0, aborted = false;
    req.on('data', c => {
      size += c.length;
      if (size > 10485760) { aborted = true; res.writeHead(413, head()); res.end(JSON.stringify({ok:false})); req.destroy(); return; }
      body += c;
    });
    req.on('end', () => {
      if (aborted || res.writableEnded) return;
      try {
        const json = JSON.parse(body);
        if (!json || !Array.isArray(json.links) || !Array.isArray(json.groups)) throw new Error('bad data');
        const tmp = FILE + '.tmp';
        fs.writeFileSync(tmp, JSON.stringify(json, null, 2));
        fs.renameSync(tmp, FILE);
        res.writeHead(200, head({ 'Content-Type':'application/json' }));
        res.end(JSON.stringify({ ok:true, rev:+json.rev || 0 }));
      } catch (e) { res.writeHead(400, head()); res.end(JSON.stringify({ok:false})); }
    });
    return;
  }
  let p;
  try { p = path.normalize(path.join(DIR, decodeURIComponent(urlPath))); }
  catch (e) { res.writeHead(400, head()); return res.end('Bad Request'); }
  if (p !== DIR && !p.startsWith(DIR + path.sep)) { res.writeHead(403, head()); return res.end(); }
  try { if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html'); } catch (e) {}
  fs.readFile(p, (err, buf) => {
    if (err) { res.writeHead(404, head()); return res.end('Not Found'); }
    const ext = path.extname(p).toLowerCase();
    const cache = (ext === '.woff2' || ext === '.css' || ext === '.js') ? head({'Cache-Control':'public, max-age=3600'}) : head();
    res.writeHead(200, Object.assign({ 'Content-Type': MIME[ext] || 'application/octet-stream' }, cache));
    res.end(buf);
  });
}).listen(PORT, HOST, () => {
  console.log('灯塔已点亮 → http://' + HOST + ':' + PORT);
  if (HOST === '127.0.0.1' || HOST === 'localhost')
    console.log('如需局域网访问，请用 HOST=0.0.0.0 node server.js 启动');
  if (WRITE_TOKEN) console.log('写接口已启用令牌鉴权（X-Write-Token）');
});