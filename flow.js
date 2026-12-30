/* The flowchart editor: boxes with text, joined by arrows. For dialogs, quests and branching stories.
   createFlow({ box, flow(), commit(), esc, nid, remove(), renamed() }) */
function createFlow(o) {
  const { box, esc } = o; let on = null, grab = null, scroll = {}, z = 1;
  const F = () => o.flow(), node = id => F().nodes.find(n => n.id === id), W = 210;
  const free = () => { const f = F(); let n = f.nodes.length + 1; while (f.nodes.some(k => k.title === 'Node ' + n)) n++; return 'Node ' + n; };
  const add = (x, y) => { const f = F(), n = { id: o.nid('w'), x: Math.max(0, Math.round(x / 10) * 10), y: Math.max(0, Math.round(y / 10) * 10), title: free(), text: '', vals: [], outs: [{ id: o.nid('w'), label: 'Next', to: '' }] }; f.nodes.push(n); if (f.nodes.length === 1) f.start = n.id; return n; };
  function draw() {
    const f = F(); if (!f) return; const old = box.querySelector('.fwrap'); if (old) scroll[old.dataset.id] = [old.scrollLeft, old.scrollTop]; if (!node(on)) on = null; const n = node(on);
    const right = Math.max(1400, ...f.nodes.map(k => k.x + W + 400)), low1 = Math.max(900, ...f.nodes.map(k => k.y + 500));
    box.innerHTML = `<div class="fbar"><input id="fname" aria-label="Name of this flowchart" value="${esc(f.name)}" maxlength="40"><button class="go" data-f="add">+ Add node</button><button data-f="in" aria-label="Zoom in">+</button><button data-f="out" aria-label="Zoom out">−</button><span class="note" style="margin:0;flex:1 1 200px">Drag from a round dot to another node to connect them. Double-click an empty spot for a new node.</span><button data-f="kill" class="del">Delete flowchart</button></div>
      <div class="fwrap" data-id="${f.id}" tabindex="0" aria-label="Flowchart"><div class="farea" style="width:${right}px;height:${low1}px;zoom:${z}"><svg width="${right}" height="${low1}" aria-hidden="true"></svg>${f.nodes.map(k => `<div class="fnode${k.id === on ? ' on' : ''}" data-n="${k.id}" style="left:${k.x}px;top:${k.y}px"><button class="fhead" data-n="${k.id}">${k.id === f.start ? '▶ ' : ''}${esc(k.title) || '(no title)'}</button><p>${esc(k.text.slice(0, 160)) || '<i>No text yet</i>'}</p>${k.outs.map((q, i) => `<div class="fout"><span>${esc(q.label) || 'Output ' + i}</span><b data-dot="${k.id}|${i}" title="Drag to another node"></b></div>`).join('')}</div>`).join('')}</div>${f.nodes.length ? '' : '<div class="fnone"><b>No nodes yet</b><p>Each node is one moment: something a character says, or one step of a quest. Its outputs are the choices.</p><button class="go" data-f="add">+ Add the first node</button></div>'}</div>
      <div class="fside">${n ? `<h2>Node</h2><label>Title, used in events<input data-p="title" value="${esc(n.title)}" maxlength="60"></label><label>Text<textarea data-p="text" rows="5" maxlength="5000">${esc(n.text)}</textarea></label><h3>Outputs (choices)</h3>${n.outs.map((q, i) => `<div class="fo"><span>${i}</span><input data-ol="${i}" value="${esc(q.label)}" maxlength="200" aria-label="Text of output ${i}"><button data-f="rmo" data-i="${i}" class="del" aria-label="Remove output ${i}">✕</button><select data-ot="${i}" aria-label="Output ${i} goes to"><option value="">Goes nowhere: the end</option>${f.nodes.map(k => `<option value="${k.id}"${k.id === q.to ? ' selected' : ''}>→ ${esc(k.title)}</option>`).join('')}</select></div>`).join('')}<div class="acts"><button data-f="addo">+ Add output</button></div><h3>Extra values</h3>${n.vals.map((q, i) => `<div class="prow"><input data-vk="${i}" value="${esc(q.k)}" placeholder="Name" aria-label="Name of value" maxlength="60"><input data-vv="${i}" value="${esc(q.v)}" placeholder="Value" aria-label="Value"><button data-f="rmv" data-i="${i}" class="del" aria-label="Remove">✕</button></div>`).join('') || '<p class="note">Anything else you want to remember, such as Speaker = Anna. Read it with nodevalue("Speaker").</p>'}<div class="acts"><button data-f="addv">+ Add value</button></div><div class="acts" style="margin-top:14px"><button data-f="start"${f.start === n.id ? ' disabled' : ''}>Start here</button><button data-f="copy">Duplicate</button><button data-f="del" class="del">Delete node</button></div>` : `<h2>Flowchart</h2><p>For dialogs, quests and stories with choices.</p><p class="note">In an event sheet, use <b>Start flowchart</b>. Then show the formula <code>NodeText</code> in a Text object and <code>outputtext(0)</code> on a button. When the button is clicked, use <b>Go to next node</b> with output 0.</p><p class="note">Click a node to change it.</p>`}</div>`;
    const w = box.querySelector('.fwrap'); [w.scrollLeft, w.scrollTop] = scroll[f.id] || [0, 0]; lines();
  }
  const at = e => { const r = box.querySelector('.farea').getBoundingClientRect(), k = r.width / box.querySelector('.farea').offsetWidth || z; return [(e.clientX - r.left) / k, (e.clientY - r.top) / k]; };
  const spot = (id, sel) => { const a = box.querySelector('.farea'), b = box.querySelector(sel), r = a.getBoundingClientRect(), q = b && b.getBoundingClientRect(), k = r.width / a.offsetWidth || z; return q && [(q.left + q.width / 2 - r.left) / k, (q.top + q.height / 2 - r.top) / k]; };
  function lines() {
    const f = F(), svg = box.querySelector('.farea svg'); if (!svg) return; let h = '';
    const arc = (a, b, c = '') => { const d = Math.max(40, Math.abs(b[0] - a[0]) / 2); h += `<path class="${c}" d="M${a[0]} ${a[1]}C${a[0] + d} ${a[1]} ${b[0] - d} ${b[1]} ${b[0]} ${b[1]}"/><path class="tip" d="M${b[0] - 9} ${b[1] - 6}L${b[0]} ${b[1]}L${b[0] - 9} ${b[1] + 6}"/>`; };
    for (const n of f.nodes) n.outs.forEach((q, i) => { const t = node(q.to), a = t && spot(n.id, `[data-dot="${n.id}|${i}"]`); if (a) arc(a, [t.x, t.y + 18], n.id === on ? 'on' : ''); });
    if (grab && grab.dot) arc(spot('', `[data-dot="${grab.dot.join('|')}"]`), grab.to, 'new'); svg.innerHTML = h;
  }
  const save = () => { o.commit(); draw(); };
  box.addEventListener('pointerdown', e => {
    const d = e.target.closest('[data-dot]'), n = e.target.closest('.fnode'); if (e.button) return;
    if (d) { const [id, i] = d.dataset.dot.split('|'); grab = { dot: [id, i], to: at(e) }; e.preventDefault(); }
    else if (n) { const k = node(n.dataset.n), p = at(e); grab = { n: k, dx: p[0] - k.x, dy: p[1] - k.y, moved: false }; if (on !== k.id) { on = k.id; draw(); } e.preventDefault(); }
    else if (e.target.closest('.farea') && on) { on = null; draw(); }
  });
  addEventListener('pointermove', e => {
    if (!grab || !box.querySelector('.farea')) return; const p = at(e); if (grab.dot) { grab.to = p; return lines(); }
    const x = Math.max(0, Math.round((p[0] - grab.dx) / 10) * 10), y = Math.max(0, Math.round((p[1] - grab.dy) / 10) * 10); if (x === grab.n.x && y === grab.n.y) return; grab.moved = true; grab.n.x = x; grab.n.y = y; const b = box.querySelector(`.fnode[data-n="${grab.n.id}"]`); if (b) { b.style.left = x + 'px'; b.style.top = y + 'px'; } lines();
  });
  addEventListener('pointerup', e => {
    if (!grab) return; const q = grab; grab = null; if (!F() || !box.querySelector('.farea')) return;
    if (q.dot) { const u = document.elementFromPoint(e.clientX, e.clientY), t = u && u.closest('.fnode'), out = node(q.dot[0]).outs[q.dot[1]], p = at(e); if (t && t.dataset.n !== q.dot[0]) out.to = t.dataset.n; else if (!t && u && u.closest('.farea')) { const k = add(p[0], p[1] - 18); out.to = k.id; on = k.id; } else if (!t) out.to = ''; save(); }
    else if (q.moved) save();
  });
  box.addEventListener('dblclick', e => { if (!e.target.closest('.farea') || e.target.closest('.fnode')) return; const p = at(e); on = add(p[0] - W / 2, p[1] - 18).id; save(); });
  box.addEventListener('change', e => {
    const f = F(), n = node(on), t = e.target, d = t.dataset; if (t.id === 'fname') { f.name = t.value.trim() || f.name; o.commit(); return o.renamed(); } if (!n) return;
    if (d.p) n[d.p] = t.value; else if (d.ol) n.outs[d.ol].label = t.value; else if (d.ot) n.outs[d.ot].to = t.value; else if (d.vk) n.vals[d.vk].k = t.value; else if (d.vv) n.vals[d.vv].v = t.value; else return;
    /* a click on the next field or button should still land, so only the picture is redrawn */
    o.commit(); const w = box.querySelector(`.fnode[data-n="${n.id}"]`); if (w) { w.querySelector('.fhead').textContent = (n.id === f.start ? '▶ ' : '') + n.title; w.querySelector('p').textContent = n.text.slice(0, 160); w.querySelectorAll('.fout span').forEach((s, i) => { s.textContent = n.outs[i].label || 'Output ' + i; }); } lines();
  });
  const act = {
    add: () => { const w = box.querySelector('.fwrap'), n = F().nodes.length; on = add((w.scrollLeft / z) + 40 + n % 4 * 250, (w.scrollTop / z) + 40 + Math.floor(n / 4) % 3 * 170).id; }, in: () => { z = Math.min(2, z * 1.2); }, out: () => { z = Math.max(.3, z / 1.2); },
    kill: () => { o.remove(); return true; }, addo: n => { n.outs.push({ id: o.nid('w'), label: 'Choice ' + (n.outs.length + 1), to: '' }); }, rmo: (n, i) => { n.outs.splice(i, 1); }, addv: n => { n.vals.push({ k: '', v: '' }); }, rmv: (n, i) => { n.vals.splice(i, 1); }, start: n => { F().start = n.id; },
    copy: n => { const c = JSON.parse(JSON.stringify(n)); c.id = o.nid('w'); c.title = free(); c.x += 30; c.y += 30; F().nodes.push(c); on = c.id; }, del: n => del(n)
  };
  const del = n => { const f = F(); f.nodes = f.nodes.filter(k => k !== n); f.nodes.forEach(k => k.outs.forEach(q => { if (q.to === n.id) q.to = ''; })); if (f.start === n.id) f.start = f.nodes[0] ? f.nodes[0].id : ''; on = null; };
  box.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; if (act[b.dataset.f](node(on), +b.dataset.i)) return; save(); });
  box.addEventListener('keydown', e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { e.stopPropagation(); return; } if (e.key === 'Delete' && node(on)) { del(node(on)); save(); } else if (e.key === 'Enter' && e.target.dataset.n) { on = e.target.dataset.n; draw(); } });
  return { draw };
}
