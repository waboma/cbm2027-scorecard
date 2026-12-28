// Shared by all class games: team scores, timer, team buttons and the end screen.
// Plain script, no downloads, so the games also work from a folder without internet.
// Scores use the same storage key and format as scoreboard.html.
const CBM = (() => {
  const KEY = 'cbm-scores-2';
  const COLOURS = ['#87ceeb', '#fc8d67', '#fdc695', '#b7e1f2'];
  let data = { n: ['Mto', 'Kisima', 'Chemchemi', 'Mvua'], s: [0, 0, 0, 0], h: [], t: 3, at: 0 };

  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };

  // ---- Scores ----
  const take = getText => {
    try {
      const x = JSON.parse(getText());
      if (x && Array.isArray(x.s) && Array.isArray(x.n) && Array.isArray(x.h) && (x.at || 0) >= (data.at || 0)) data = x;
    } catch (e) { /* nothing stored yet */ }
  };
  const readStored = () => take(() => localStorage.getItem(KEY));
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* links still carry the scores */ } };
  const teams = () => data.n.slice(0, data.t).map((name, i) => ({ i, name: name || 'Team ' + (i + 1), score: data.s[i], colour: COLOURS[i] }));

  function give(team, points) {
    readStored();
    data.s[team] += points;
    data.h = [...data.h, [team, points]].slice(-50);
    data.at = Date.now();
    store();
    drawStrip(team);
  }

  function drawStrip(changed) {
    const strip = document.getElementById('strip');
    if (strip) {
      strip.replaceChildren(
        ...teams().map(t => {
          const score = el('b', { textContent: t.score, className: t.i === changed ? 'bump' : '' });
          const box = el('div', { className: 'team' }, el('span', { textContent: t.name }), score);
          box.style.background = t.colour;
          return box;
        }),
        el('a', { className: 'btn nav', href: 'scoreboard.html', textContent: 'Scoreboard' }));
    }
    carryScores();
  }

  // Some browsers keep separate storage for each downloaded file, so links carry the scores.
  function carryScores() {
    if (location.protocol !== 'file:') return;
    document.querySelectorAll('a[href]').forEach(a => {
      a.href = a.getAttribute('href').split('#')[0] + '#' + encodeURIComponent(JSON.stringify(data));
    });
  }

  // ---- Progress of one game, kept while the tab is open ----
  const progress = name => ({
    load: fresh => { try { return JSON.parse(sessionStorage.getItem('cbm-game-' + name)) || fresh(); } catch (e) { return fresh(); } },
    save: state => { try { sessionStorage.setItem('cbm-game-' + name, JSON.stringify(state)); } catch (e) { /* play on */ } }
  });

  // ---- Team buttons: press to give the points, press again to take them back ----
  function award(points, chosen, { single = false, only, onChange }) {
    const row = el('div', { className: 'award' });
    const buttons = teams().filter(t => only === undefined || t.i === only).map(t => {
      const b = el('button', { type: 'button', textContent: t.name });
      b.setAttribute('aria-label', `${points} points for ${t.name}`);
      b.dataset.team = t.i;
      b.onclick = () => {
        const on = chosen.includes(t.i);
        if (single) chosen.filter(i => i !== t.i).forEach(i => give(i, -points));
        const next = on ? chosen.filter(i => i !== t.i) : single ? [t.i] : [...chosen, t.i];
        chosen.splice(0, chosen.length, ...next);
        give(t.i, on ? -points : points);
        mark();
        onChange();
      };
      return b;
    });
    const mark = () => buttons.forEach(b => b.setAttribute('aria-pressed', chosen.includes(+b.dataset.team)));
    mark();
    row.append(...buttons);
    return row;
  }

  // ---- Sound and drops ----
  let audio;
  function beep(frequency = 660, seconds = .8) {
    try {
      audio = audio || new AudioContext();
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = frequency;
      g.gain.value = .2;
      o.connect(g).connect(audio.destination);
      o.start();
      o.stop(audio.currentTime + seconds);
    } catch (e) { /* no sound */ }
  }
  function splash() {
    for (let i = 0; i < 36; i++) {
      const d = el('i', { className: 'drop' });
      d.style.cssText = `left:${Math.random() * 100}vw;background:${COLOURS[i % 3]};animation-delay:${Math.random() * .6}s`;
      d.onanimationend = () => d.remove();
      document.body.append(d);
    }
  }

  // ---- Timer: one button that starts, pauses, and resets after the end ----
  function timer(seconds) {
    const b = document.getElementById('timer');
    let left = seconds * 1000, end = 0, running = false, done = false;
    const draw = () => {
      const s = Math.max(0, Math.ceil(left / 1000));
      const clock = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      b.textContent = done ? 'Time is up' : clock + (running ? ' Pause' : ' Start');
      b.className = done ? 'btn end' : 'btn';
    };
    const reset = (newSeconds = seconds) => { seconds = newSeconds; left = seconds * 1000; running = done = false; draw(); };
    b.onclick = () => {
      if (done) return reset();
      running = !running;
      if (running) end = Date.now() + left; else left = end - Date.now();
      draw();
    };
    setInterval(() => {
      if (!running) return;
      left = end - Date.now();
      if (left <= 0) { running = false; done = true; beep(); }
      draw();
    }, 200);
    draw();
    return { reset };
  }

  // ---- End screen ----
  function endScreen(points, again) {
    const list = el('ul', {}, ...teams().map(t => {
      const li = el('li', {}, t.name, el('b', { textContent: points[t.i] || 0 }));
      li.style.background = t.colour;
      return li;
    }));
    return el('section', { className: 'end' },
      el('h2', { textContent: 'Points from this game' }), list,
      el('p', { className: 'rule', textContent: 'They are already on the scoreboard.' }),
      el('div', { className: 'actions' },
        el('a', { className: 'btn go', href: 'scoreboard.html', textContent: 'See the scoreboard' }),
        el('a', { className: 'btn nav', href: 'index.html', textContent: 'Choose another game' }),
        el('button', { className: 'btn', type: 'button', textContent: 'Play again', onclick: again })));
  }

  readStored();
  take(() => decodeURIComponent(location.hash.slice(1)));
  if (data.at) store();
  addEventListener('storage', e => { if (e.key === KEY) { readStored(); drawStrip(); } });
  addEventListener('pageshow', e => { if (e.persisted) { readStored(); drawStrip(); } });
  addEventListener('DOMContentLoaded', () => drawStrip());

  return { el, teams, award, progress, timer, beep, splash, endScreen, carryScores };
})();
