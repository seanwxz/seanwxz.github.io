// agent.js — 灯塔 Beacon 本机远程桌面助手（Windows，Node 18+，零依赖）
// 用法：node agent.js → 监听 http://127.0.0.1:8790（仅本机可访问）
// 首次运行生成令牌（控制台与 agent-token.txt），粘贴到 灯塔设置 → 远程桌面
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const crypto = require('crypto'), { spawn } = require('child_process');
const PORT = +process.env.AGENT_PORT || 8790;
const TOKEN_FILE = path.join(__dirname, 'agent-token.txt');
let token = '';
try { token = fs.readFileSync(TOKEN_FILE, 'utf8').trim(); } catch (e) {}
if (!token) { token = crypto.randomBytes(16).toString('hex'); fs.writeFileSync(TOKEN_FILE, token); }
const HEAD = {
  'Access-Control-Allow-Origin': 'http://127.0.0.1:*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Beacon-Token',
  'Access-Control-Allow-Private-Network': 'true',
  'Cache-Control': 'no-store', 'Content-Type': 'application/json'
};
function send(res, code, obj) { res.writeHead(code, HEAD); res.end(JSON.stringify(obj)); }
function okHost(h) { return /^[a-zA-Z0-9._-]{1,253}$/.test(h) || /^\[[0-9a-fA-F:]+\]$/.test(h); }
function clean(s) { return !/[\r\n\0]/.test(String(s)); }
function hostOk(req) {
  const h = String(req.headers.host || '');
  return /^127\.0\.0\.1(:\d+)?$/.test(h) || /^localhost(:\d+)?$/i.test(h) || /^\[::1\](:\d+)?$/.test(h);
}
http.createServer((req, res) => {
  if (!hostOk(req)) { res.writeHead(403, HEAD); return res.end(JSON.stringify({ ok:false, error:'invalid host' })); }
  if (req.method === 'OPTIONS') { res.writeHead(204, HEAD); return res.end(); }
  const u = (req.url || '/').split('?')[0];
  const authed = req.headers['x-beacon-token'] === token;
  if (u === '/ping') return send(res, 200, { ok: true, app: 'beacon-agent', version: 1, platform: process.platform });
  if (u === '/verify') return send(res, authed ? 200 : 403, { ok: authed });
  if (u === '/launch' && req.method === 'POST') {
    if (!authed) return send(res, 403, { ok: false, error: '令牌不正确' });
    let body = '', over = false;
    req.on('data', c => { body += c; if (body.length > 65536) { over = true; req.destroy(); } });
    req.on('end', () => {
      if (over || res.writableEnded) return;
      try {
        if (process.platform !== 'win32') return send(res, 400, { ok: false, error: '助手需运行在 Windows 上' });
        const j = JSON.parse(body);
        const host = String(j.host || '').trim();
        const port = Math.min(65535, Math.max(1, parseInt(j.port, 10) || 3389));
        const user = String(j.user || ''), pass = String(j.password || '');
        if (!okHost(host)) return send(res, 400, { ok: false, error: '主机地址不合法' });
        if (!clean(user) || !clean(pass)) return send(res, 400, { ok: false, error: '凭据含非法字符' });
        const target = port === 3389 ? host : host + ':' + port;
        const rdp = [
          'full address:s:' + target,
          'username:s:' + user,
          'administrative session:i:' + (j.admin ? 1 : 0),
          'prompt for credentials:i:' + (pass ? 0 : 1),
          'screen mode id:i:2', 'smart sizing:i:1', 'dynamic resolution:i:1',
          'redirectclipboard:i:1', 'audiocapturemode:i:0', 'authentication level:i:2'
        ].join('\r\n');
        const file = path.join(os.tmpdir(), 'beacon-' + Date.now() + '.rdp');
        fs.writeFileSync(file, Buffer.concat([Buffer.from([0xFF, 0xFE]), Buffer.from(rdp, 'utf16le')]));
        const launch = () => {
          spawn('mstsc.exe', [file], { detached: true, stdio: 'ignore' }).unref();
          setTimeout(() => { try { fs.unlinkSync(file); } catch (e) {} }, 60000);
          if (pass && j.cleanCred !== false) setTimeout(() => { spawn('cmdkey.exe', ['/delete:TERMSRV/' + target], { stdio: 'ignore' }).unref(); }, 90000);
          send(res, 200, { ok: true, target: target });
        };
        if (pass && user) {
          const ck = spawn('cmdkey.exe', ['/generic:TERMSRV/' + target, '/user:' + user, '/pass:' + pass], { stdio: 'ignore' });
          ck.on('error', () => send(res, 500, { ok: false, error: 'cmdkey 调用失败' }));
          ck.on('exit', code => code === 0 ? launch() : send(res, 500, { ok: false, error: '凭据写入失败' }));
        } else launch();
      } catch (e) { send(res, 400, { ok: false, error: String(e && e.message || e) }); }
    });
    return;
  }
  send(res, 404, { ok: false });
}).listen(PORT, '127.0.0.1', () => {
  console.log('灯塔远程桌面助手已启动 → http://127.0.0.1:' + PORT);
  console.log('令牌（粘贴到 灯塔设置 → 远程桌面）：');
  console.log(token);
});