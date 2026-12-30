/* Rooms: who plays with whom. The real server and the two-player test in the editor both use this file.
   It passes messages between the players of one room and never looks inside them. */
function createRooms(options) {
  const o = Object.assign({ maxPlayers: 8, maxRooms: 200, maxPerSecond: 150 }, options), rooms = new Map();
  let ids = 0;
  const clean = (v, n) => String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, n);
  return {
    get info() { let players = 0; rooms.forEach(r => { players += r.players.size; }); return { rooms: rooms.size, players }; },
    /* send(object) reaches this player, drop() cuts them off */
    add(send, drop) {
      let me = null, room = null, second = 0, count = 0;
      const others = (m, not) => { for (const p of room.players.values()) if (p !== not) p.send(m); };
      return {
        message(m) {
          const now = Math.floor(Date.now() / 1000); if (now !== second) { second = now; count = 0; } if (++count > o.maxPerSecond) return drop();
          if (!m || typeof m !== 'object') return;
          if (m.t === 'ping') return send({ t: 'pong', k: Number(m.k) || 0 });
          if (m.t === 'join' && !room) {
            const code = clean(m.room, 30).toUpperCase() || 'MAIN', key = clean(m.game, 80) + '/' + code; let r = rooms.get(key);
            if (!r) { if (rooms.size >= o.maxRooms) { send({ t: 'no', why: 'The server is full. Try again later.' }); return; } r = { players: new Map(), host: 0, max: Math.max(1, Math.min(o.maxPlayers, Number(m.max) || o.maxPlayers)) }; rooms.set(key, r); }
            if (r.players.size >= r.max) { send({ t: 'no', why: 'This room is full.' }); return; }
            let n = 1; while ([...r.players.values()].some(p => p.n === n)) n++;
            me = { id: ++ids, n, name: clean(m.name, 20) || 'Player ' + n, send }; room = r; room.key = key; if (!r.host) r.host = me.id;
            send({ t: 'hi', id: me.id, n, name: me.name, room: code, host: r.host, players: [...r.players.values()].map(p => ({ id: p.id, n: p.n, name: p.name })) });
            r.players.set(me.id, me); others({ t: 'in', id: me.id, n, name: me.name }, me); return;
          }
          if (m.t === 'r' && room) { const out = { t: 'r', f: me.id, d: m.d }; if (m.to) { const p = room.players.get(Number(m.to)); if (p && p !== me) p.send(out); } else others(out, me); }
        },
        close() {
          if (!room) return; const r = room; room.players.delete(me.id); others({ t: 'out', id: me.id }, me); room = null;
          if (!r.players.size) rooms.delete(r.key); else if (r.host === me.id) { r.host = [...r.players.keys()][0]; r.players.forEach(p => p.send({ t: 'host', id: r.host })); }
        }
      };
    }
  };
}
if (typeof module !== 'undefined') module.exports = createRooms;
