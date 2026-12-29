const $ = id => document.getElementById(id);
let user, current, timer, progress = {}, chats = {};

function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
}
function read(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }

// Practice login stored only in this browser (not real security)
function login() {
  const name = $('name').value.trim(), age = Number($('age').value), pin = $('pin').value;
  if (!name || !(age >= 6 && age <= 15) || !/^\d{4}$/.test(pin)) {
    $('loginMsg').textContent = 'Please give a nickname, an age from 6 to 15 and a 4-digit PIN.'; return;
  }
  const key = 'jid-' + name.toLowerCase(), saved = read(key);
  if (saved && saved.pin !== pin) { $('loginMsg').textContent = 'Oops! That PIN does not match.'; return; }
  user = { key, name, age, pin };
  progress = saved?.progress || {};
  save(); forest();
}
function save() { localStorage.setItem(user.key, JSON.stringify({ pin:user.pin, progress })); }

function forest() {
  $('hello').textContent = `Hello, ${user.name}!`;
  $('cottages').innerHTML = '';
  MODULES.forEach(m => {
    const p = progress[m.id];
    const due = p && Date.now() - p.when > 3 * 86400000;
    const note = !p ? 'New' : `Last score ${p.score}/${m.quiz.length}${due ? ' - revise now!' : ''}`;
    const b = document.createElement('button');
    b.className = 'cottage';
    b.innerHTML = `${ART.cottage(PICS[m.id].icon)}<h3>${m.name}<br><small>${note}</small></h3>`;
    b.onclick = () => { b.classList.add('open'); setTimeout(() => enter(m), 700); };
    $('cottages').appendChild(b);
  });
  show('forest');
}
function enter(m) { current = m; $('title').textContent = m.name; show('room'); $('simBtn').hidden = !m.sim; tab('learn'); }
function leave() { clearInterval(timer); current = null; forest(); }

function tab(name) {
  clearInterval(timer);
  const box = $('content'), m = current;
  if (name === 'learn') {
    box.innerHTML = m.lessons.map((t,i) => `<div class="card lesson">${ART[PICS[m.id].lessons[i]]}<p>${t}</p></div>`).join('') + '<button id="read">Read to me</button><p id="status"></p>';
    $('read').onclick = () => speak([...box.querySelectorAll('.lesson p')].map(c => c.textContent).join('. '));
    if (m.tool) m.tool(box);
  }
  if (name === 'play') {
    box.innerHTML = `<h3>3D magic cube</h3><div class="stage"><div class="cube">${m.cube.map((f,i) => `<div>${ART[PICS[m.id].cube[i]]}${f}</div>`).join('')}</div></div>
      <h3>2D cartoon</h3><div class="story2d">${PICS[m.id].frames.map(k => `<span>${ART[k]}</span>`).join('')}</div>`;
  }
  if (name === 'sim') m.sim(box);
  if (name === 'test') {
    box.innerHTML = `<p>${m.quiz.length} questions. Beat the clock!</p><button id="go">Start assessment</button>`;
    $('go').onclick = () => question(0, 0);
  }
  if (name === 'ask') {
    box.innerHTML = `<p>Ask Jigi the owl about ${m.name}.</p><input id="q" maxlength="300" aria-label="Your question">
      <button id="send">Ask</button><div class="card" id="answer"></div><button id="hear">Hear it</button><p id="status"></p>`;
    $('answer').textContent = chats[m.id] || 'Hoo hoo! I am listening.';
    $('send').onclick = () => ask($('q').value, $('answer'), m);
    $('hear').onclick = () => speak($('answer').textContent);
  }
}

function question(i, score) {
  clearInterval(timer);
  const box = $('content'), m = current;
  if (i === m.quiz.length) {
    progress[m.id] = { score, when:Date.now() }; save();
    box.innerHTML = `${ART[score === i ? 'trophy' : 'owl']}<h3>You scored ${score} out of ${i}</h3><p>Come back in 3 days to revise.</p>`;
    return;
  }
  const [text, right, ...wrong] = m.quiz[i];
  let left = user.age <= 9 ? 45 : 30;
  box.innerHTML = `<p><b id="time">${left}</b> seconds</p><h3>${text}</h3><div id="opts"></div><p id="result" aria-live="polite"></p>`;
  const finish = ok => {
    clearInterval(timer);
    box.querySelectorAll('#opts button').forEach(b => b.disabled = true);
    $('result').textContent = ok ? 'Great job!' : `The answer is: ${right}`;
    const next = document.createElement('button');
    next.textContent = 'Next';
    next.onclick = () => question(i + 1, score + (ok ? 1 : 0));
    box.appendChild(next);
  };
  [right, ...wrong].sort(() => Math.random() - 0.5).forEach(o => {
    const b = document.createElement('button');
    b.textContent = o;
    b.onclick = () => finish(o === right);
    $('opts').appendChild(b);
  });
  timer = setInterval(() => { $('time').textContent = --left; if (left <= 0) finish(false); }, 1000);
}

async function api(url, body) {
  const r = await fetch(url, { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(body) });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error);
  return d;
}
async function ask(question, out, m) {
  if (!question.trim()) return;
  out.textContent = 'Jigi is thinking...';
  try {
    const d = await api('/api/chat', { question, topic:m.name, age:user.age });
    chats[m.id] = d.answer; out.textContent = d.answer;
  } catch (e) { out.textContent = 'Jigi could not answer: ' + e.message; }
}
async function speak(text) {
  const status = $('status');
  status.textContent = 'Getting the voice ready...';
  try {
    const d = await api('/api/speak', { text });
    await new Audio('data:audio/wav;base64,' + d.audio).play();
    status.textContent = '';
  } catch (e) { status.textContent = 'Voice problem: ' + e.message; }
}
// ---- Enchanted forest background: random trees and fireflies ----
(() => {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:-1;pointer-events:none';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const g = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  let w, h, trees = [], flies = [], mouse = { x: -999, y: -999 };

  function setup() {
    const widthChanged = w !== innerWidth;
    w = canvas.width = innerWidth;
    h = canvas.height = innerHeight;
    if (!widthChanged) return;
    // Far trees first (small, pale), near trees last (big, dark)
    trees = ['#1f5c46', '#14452f', '#082b1b'].flatMap((color, layer) =>
      Array.from({ length: Math.ceil(w / 90) }, () => ({
        x: rand(0, w), size: rand(90, 160) + layer * 45, color, phase: rand(0, 6)
      })));
    flies = Array.from({ length: Math.min(60, Math.ceil(w / 20)) }, () => ({
      x: rand(0, w), y: rand(h * 0.2, h), vx: 0, vy: 0, phase: rand(0, 6)
    }));
  }

  function drawTree(t, time) {
    const sway = still ? 0 : Math.sin(time / 1400 + t.phase) * 3;
    g.fillStyle = '#3b2412';
    g.fillRect(t.x - t.size * 0.05, h - t.size * 0.3, t.size * 0.1, t.size * 0.3);
    g.fillStyle = t.color;
    for (let i = 0; i < 3; i++) {
      const base = h - t.size * (0.2 + i * 0.25), half = t.size * (0.34 - i * 0.07);
      g.beginPath();
      g.moveTo(t.x - half, base);
      g.lineTo(t.x + sway * (i + 1), base - t.size * 0.45);
      g.lineTo(t.x + half, base);
      g.fill();
    }
  }

  function drawFly(f, time) {
    if (!still) {
      f.vx += rand(-0.08, 0.08);
      f.vy += rand(-0.08, 0.08);
      const dx = f.x - mouse.x, dy = f.y - mouse.y, d = Math.hypot(dx, dy);
      if (d < 90 && d > 0) { f.vx += dx / d * 0.3; f.vy += dy / d * 0.3; } // fly away from pointer
      f.vx *= 0.96; f.vy *= 0.96;
      f.x = (f.x + f.vx + w) % w;
      f.y += f.vy;
      if (f.y < 0 || f.y > h) { f.vy *= -1; f.y = Math.max(0, Math.min(h, f.y)); }
    }
    const glow = 0.55 + 0.45 * Math.sin(time / 350 + f.phase);
    const light = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, 12);
    light.addColorStop(0, `rgba(255,255,180,${glow})`);
    light.addColorStop(1, 'rgba(190,255,60,0)');
    g.fillStyle = light;
    g.beginPath();
    g.arc(f.x, f.y, 12, 0, Math.PI * 2);
    g.fill();
  }

  function loop(time) {
    canvas.hidden = !$('forest').classList.contains('active');
    if (!canvas.hidden) {
      g.clearRect(0, 0, w, h);
      trees.forEach(t => drawTree(t, time));
      flies.forEach(f => drawFly(f, time));
    }
    requestAnimationFrame(loop);
  }

  addEventListener('resize', setup);
  addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY }; });
  addEventListener('pointerup', e => { if (e.pointerType === 'touch') mouse = { x: -999, y: -999 }; });
  setup();
  requestAnimationFrame(loop);
})();
