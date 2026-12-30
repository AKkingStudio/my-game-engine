/* Your own game server. It needs only Node.js (version 18 or newer), nothing else to install.
   Start it with:  node server.js
   It does two jobs: it hands out the game in the "public" folder, and it connects the players. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), os = require('os');

/* ---------- settings you may change ---------- */
const PORT = Number(process.env.PORT) || 8080;      // the number after the colon in the address
const MAX_PLAYERS = Number(process.env.MAX_PLAYERS) || 16; // most players in one room
const MAX_ROOMS = Number(process.env.MAX_ROOMS) || 200;
const ALLOWED = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
/* ALLOWED_ORIGINS: leave empty to let the game connect from any website, or list the sites, for example https://my-site.com */

const createRooms = require('./rooms.js'), rooms = createRooms({ maxPlayers: MAX_PLAYERS, maxRooms: MAX_ROOMS });
const PUBLIC = path.join(__dirname, 'public'), MAX_MESSAGE = 256 * 1024, MAX_CONNECTIONS = 1000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg' };

/* ---------- handing out the game ---------- */
const server = http.createServer((req, res) => {
  const end = (code, text, type) => { res.writeHead(code, { 'Content-Type': type || 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache' }); res.end(req.method === 'HEAD' ? undefined : text); };
  if (req.method !== 'GET' && req.method !== 'HEAD') return end(405, 'Not allowed');
  let p; try { p = decodeURIComponent(req.url.split('?')[0]); } catch (e) { return end(400, 'Bad address'); }
  if (p === '/status') return end(200, JSON.stringify(rooms.info), 'application/json');
  const file = path.join(PUBLIC, p.endsWith('/') ? p + 'index.html' : p);
  if (p.includes('\0') || (file !== PUBLIC && !file.startsWith(PUBLIC + path.sep))) return end(403, 'Not allowed');
  fs.readFile(file, (err, data) => err ? end(404, 'Not found') : end(200, data, TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream'));
});

/* ---------- connecting the players (WebSocket) ---------- */
let open = 0;
server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'], origin = req.headers.origin || '', sameSite = origin.replace(/^https?:\/\//, '') === req.headers.host;
  if (!key || String(req.headers.upgrade).toLowerCase() !== 'websocket' || open >= MAX_CONNECTIONS || (ALLOWED.length && !sameSite && !ALLOWED.includes(origin))) { socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); return; }
  open++; socket.setNoDelay(true); socket.setTimeout(0);
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
  let buf = Buffer.alloc(0), parts = [], partSize = 0, alive = true, closed = false;
  const frame = (op, data) => {
    if (closed || !socket.writable) return; if (socket.writableLength > 4 * 1024 * 1024) return socket.destroy();   // far too slow to keep up
    const n = data.length, head = n < 126 ? Buffer.from([128 | op, n]) : n < 65536 ? Buffer.from([128 | op, 126, n >> 8, n & 255]) : Buffer.alloc(10);
    if (n >= 65536) { head[0] = 128 | op; head[1] = 127; head.writeUInt32BE(0, 2); head.writeUInt32BE(n, 6); } socket.write(Buffer.concat([head, data]));
  };
  const drop = () => { frame(8, Buffer.alloc(0)); socket.end(); setTimeout(() => socket.destroy(), 1000).unref(); };
  const player = rooms.add(m => frame(1, Buffer.from(JSON.stringify(m))), drop);
  const beat = setInterval(() => { if (!alive) return socket.destroy(); alive = false; frame(9, Buffer.alloc(0)); }, 25000);
  const done = () => { if (closed) return; closed = true; open--; clearInterval(beat); player.close(); };
  socket.on('close', done); socket.on('error', () => socket.destroy());
  socket.on('data', chunk => {
    alive = true; buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
    while (buf.length >= 2 && !closed) {
      const fin = buf[0] & 128, op = buf[0] & 15, masked = buf[1] & 128; let n = buf[1] & 127, at = 2;
      if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); at = 4; } else if (n === 127) { if (buf.length < 10) return; if (buf.readUInt32BE(2)) return socket.destroy(); n = buf.readUInt32BE(6); at = 10; }
      if (!masked || n > MAX_MESSAGE) return socket.destroy(); if (buf.length < at + 4 + n) return;
      const mask = buf.subarray(at, at + 4), data = Buffer.from(buf.subarray(at + 4, at + 4 + n)); for (let i = 0; i < n; i++) data[i] ^= mask[i & 3]; buf = buf.subarray(at + 4 + n);
      if (op === 8) { drop(); return; } if (op === 9) { frame(10, data); continue; } if (op === 10) continue;
      parts.push(data); partSize += n; if (partSize > MAX_MESSAGE) return socket.destroy(); if (!fin) continue;
      const text = Buffer.concat(parts).toString('utf8'); parts = []; partSize = 0; let m; try { m = JSON.parse(text); } catch (e) { continue; } player.message(m);
    }
  });
});

server.on('error', e => { console.log(e.code === 'EADDRINUSE' ? '\n  Port ' + PORT + ' is already in use. Is the server already running in another window?\n  You can also pick another number at the top of server.js.\n' : '\n  The server could not start: ' + e.message + '\n'); process.exit(1); });
server.listen(PORT, () => {
  const home = Object.values(os.networkInterfaces()).flat().filter(a => a && (a.family === 'IPv4' || a.family === 4) && !a.internal).map(a => a.address);
  console.log('\n  Your game server is running. Keep this window open.\n\n  On this computer:      http://localhost:' + PORT); home.forEach(a => console.log('  On the same Wi-Fi:     http://' + a + ':' + PORT)); console.log('\n  To stop it, close this window or press Ctrl+C.\n');
});
