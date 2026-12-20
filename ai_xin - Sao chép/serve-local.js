'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');

const ROOT = path.resolve(__dirname);
const REAL_ROOT = fs.realpathSync(ROOT).toLocaleLowerCase('en-US');
const HOST = '127.0.0.1';
const PORT = Number(process.env.LUNA_PORT || 8765);
const OLLAMA = 'http://127.0.0.1:11434';
const MAX_BODY = 128 * 1024;
const MAX_MESSAGES = 12;
const MAX_MESSAGE_CHARS = 10000;
const MAX_TOTAL_CHARS = 24000;
const MAX_CONCURRENT_CHATS = 1;
const CHAT_RATE_LIMIT = 8;
const CHAT_RATE_WINDOW_MS = 60_000;
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.txt':'text/plain; charset=utf-8', '.md':'text/markdown; charset=utf-8', '.json':'application/json; charset=utf-8' };
const securityHeaders = {
  'X-Content-Type-Options':'nosniff',
  'X-Frame-Options':'DENY',
  'Referrer-Policy':'no-referrer',
  'Cross-Origin-Resource-Policy':'same-origin',
  'Cross-Origin-Opener-Policy':'same-origin',
  'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()',
  'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' https://vi.wikipedia.org https://en.wikipedia.org https://api.open-meteo.com https://geocoding-api.open-meteo.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
};
const chatStarts = [];
let activeChats = 0;

if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error('LUNA_PORT phải là số cổng từ 1024 đến 65535.');

function headers(extra = {}) { return { ...securityHeaders, ...extra }; }
function json(res, status, body) {
  if (res.headersSent) return;
  res.writeHead(status, headers({ 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store' }));
  res.end(JSON.stringify(body));
}

async function readJson(req, res) {
  const declared = Number(req.headers['content-length'] || 0);
  if (declared > MAX_BODY) { json(res, 413, { error:'Yêu cầu vượt giới hạn 128 KB.' }); req.resume(); return null; }
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) { json(res, 413, { error:'Yêu cầu vượt giới hạn 128 KB.' }); req.resume(); return null; }
    chunks.push(chunk);
  }
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) { json(res, 400, { error:'Nội dung JSON phải là một đối tượng.' }); return null; }
    return parsed;
  }
  catch { json(res, 400, { error:'Nội dung JSON không hợp lệ.' }); return null; }
}

function validateChat(body) {
  if (!body || body.model !== 'qwen3.8:27b' || !Array.isArray(body.messages)) return null;
  if (body.messages.length < 1 || body.messages.length > MAX_MESSAGES) return null;
  let total = 0;
  const messages = [];
  for (const message of body.messages) {
    if (!message || !['system','user','assistant'].includes(message.role) || typeof message.content !== 'string') return null;
    const content = message.content.trim();
    if (!content || content.length > MAX_MESSAGE_CHARS) return null;
    total += content.length;
    if (total > MAX_TOTAL_CHARS) return null;
    messages.push({ role:message.role, content });
  }
  if (messages[messages.length - 1].role !== 'user' || messages.filter(message => message.role === 'system').length > 1) return null;
  if (messages.some((message, index) => message.role === 'system' && index !== 0)) return null;
  const requestedTemperature = Number(body.options?.temperature);
  const temperature = Number.isFinite(requestedTemperature) ? Math.max(0.1, Math.min(0.8, requestedTemperature)) : 0.3;
  return {
    model:'qwen3.8:27b', messages, stream:false, think:false, keep_alive:'2m',
    options:{ num_ctx:4096, num_predict:450, temperature, top_p:0.9, repeat_penalty:1.08 }
  };
}

async function responseTextLimited(response, limit) {
  const declared = Number(response.headers.get('content-length') || 0);
  if (declared > limit) { await response.body?.cancel(); throw new Error('Phản hồi từ Ollama quá lớn.'); }
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); throw new Error('Phản hồi từ Ollama quá lớn.'); }
      chunks.push(Buffer.from(value));
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks).toString('utf8');
}

function allowChatNow() {
  const now = Date.now();
  while (chatStarts.length && now - chatStarts[0] > CHAT_RATE_WINDOW_MS) chatStarts.shift();
  if (activeChats >= MAX_CONCURRENT_CHATS || chatStarts.length >= CHAT_RATE_LIMIT) return false;
  chatStarts.push(now);
  activeChats++;
  return true;
}

async function proxyOllama(req, res, route) {
  if (route === '/api/ollama/tags' && req.method === 'GET') {
    try {
      const upstream = await fetch(`${OLLAMA}/api/tags`, { signal:AbortSignal.timeout(5000) });
      const text = await responseTextLimited(upstream, 256 * 1024);
      res.writeHead(upstream.status, headers({ 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store' }));
      res.end(text);
    } catch { json(res, 503, { error:'Ollama chưa chạy tại 127.0.0.1:11434.' }); }
    return;
  }
  if (route !== '/api/ollama/chat') { json(res, 404, { error:'Không tìm thấy API cục bộ.' }); return; }
  if (req.method !== 'POST') { json(res, 405, { error:'API chat chỉ hỗ trợ POST.' }); return; }
  if (!String(req.headers['content-type'] || '').toLowerCase().startsWith('application/json')) { json(res, 415, { error:'API chat chỉ nhận JSON.' }); req.resume(); return; }
  if (!allowChatNow()) { json(res, 429, { error:'Model đang bận hoặc đã đạt giới hạn lượt gọi. Đợi một chút rồi thử lại.' }); req.resume(); return; }
  try {
    const raw = await readJson(req, res);
    if (!raw) return;
    const body = validateChat(raw);
    if (!body) { json(res, 400, { error:'Yêu cầu model không hợp lệ hoặc vượt giới hạn đầu vào.' }); return; }
    const upstream = await fetch(`${OLLAMA}/api/chat`, {
      method:'POST', headers:{ 'Content-Type':'application/json', Accept:'application/json' },
      body:JSON.stringify(body), signal:AbortSignal.timeout(600000)
    });
    const text = await responseTextLimited(upstream, 256 * 1024);
    res.writeHead(upstream.status, headers({ 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store' }));
    res.end(text);
  } catch (error) {
    const message = error?.name === 'TimeoutError' || error?.name === 'AbortError' ? 'Model chưa trả lời trong 10 phút.' : 'Không kết nối được Ollama hoặc phản hồi không hợp lệ.';
    json(res, 503, { error:message });
  } finally { activeChats = Math.max(0, activeChats - 1); }
}

function serveFile(req, res, route) {
  if (!['GET','HEAD'].includes(req.method)) { json(res, 405, { error:'Chỉ hỗ trợ GET/HEAD cho tệp.' }); return; }
  let pathname;
  try { pathname = decodeURIComponent(route); } catch { json(res, 400, { error:'Đường dẫn không hợp lệ.' }); return; }
  if (pathname === '/') pathname = '/index.html';
  const file = path.resolve(ROOT, `.${pathname}`);
  const resolvedFile = file.toLocaleLowerCase('en-US');
  const resolvedRoot = ROOT.toLocaleLowerCase('en-US');
  if (resolvedFile !== resolvedRoot && !resolvedFile.startsWith(resolvedRoot + path.sep.toLocaleLowerCase('en-US'))) { json(res, 403, { error:'Đường dẫn nằm ngoài ứng dụng.' }); return; }
  const ext = path.extname(file).toLowerCase();
  if (!Object.hasOwn(MIME, ext)) { json(res, 404, { error:'Không tìm thấy tệp.' }); return; }
  fs.realpath(file, (realError, realFile) => {
    const canonical = realFile?.toLocaleLowerCase('en-US');
    if (realError || !canonical || (canonical !== REAL_ROOT && !canonical.startsWith(REAL_ROOT + path.sep.toLocaleLowerCase('en-US')))) { json(res, 404, { error:'Không tìm thấy tệp.' }); return; }
    fs.stat(realFile, (error, stat) => {
      if (error || !stat.isFile()) { json(res, 404, { error:'Không tìm thấy tệp.' }); return; }
      res.writeHead(200, headers({ 'Content-Type':MIME[ext], 'Content-Length':stat.size, 'Cache-Control':'no-store' }));
      if (req.method === 'HEAD') { res.end(); return; }
      const stream = fs.createReadStream(realFile);
      stream.on('error', () => { if (!res.headersSent) json(res, 500, { error:'Không đọc được tệp.' }); else res.destroy(); });
      stream.pipe(res);
    });
  });
}

const server = http.createServer({ maxHeaderSize:8 * 1024 }, async (req, res) => {
  const expectedHost = `${HOST}:${PORT}`;
  const requestHost = String(req.headers.host || '').toLowerCase();
  const allowedHosts = new Set([expectedHost, `localhost:${PORT}`]);
  if (!allowedHosts.has(requestHost)) { json(res, 403, { error:'Chỉ cho phép truy cập qua loopback của máy này.' }); return; }
  const origin = req.headers.origin;
  if (origin && origin !== `http://${requestHost}`) { json(res, 403, { error:'Nguồn gửi yêu cầu không được phép.' }); req.resume(); return; }
  if (req.headers['sec-fetch-site'] === 'cross-site') { json(res, 403, { error:'Đã chặn yêu cầu từ trang web khác.' }); req.resume(); return; }
  if (String(req.url || '').length > 2048) { json(res, 414, { error:'Đường dẫn vượt giới hạn.' }); req.resume(); return; }
  let url;
  try { url = new URL(req.url, `http://${requestHost}`); } catch { json(res, 400, { error:'URL không hợp lệ.' }); return; }
  if (url.pathname.startsWith('/api/ollama/')) {
    if (url.search) { json(res, 400, { error:'API cục bộ không nhận tham số URL.' }); return; }
    if (url.pathname === '/api/ollama/chat' && origin !== `http://${requestHost}`) { json(res, 403, { error:'Yêu cầu chat phải đến từ giao diện LUNA.' }); req.resume(); return; }
    await proxyOllama(req, res, url.pathname); return;
  }
  serveFile(req, res, url.pathname);
});
server.requestTimeout = 15_000;
server.headersTimeout = 10_000;
server.keepAliveTimeout = 5_000;
server.listen(PORT, HOST, () => console.log(`LUNA: http://${HOST}:${PORT}/  (nhấn Ctrl+C để dừng)`));
server.on('error', error => { console.error(`Không mở được cổng ${PORT}: ${error.message}`); process.exitCode = 1; });
