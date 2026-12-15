// TWINLIGHT ATELIER — spot the forgery.
//
// A master forger repainted the gallery's scenes overnight; you are the
// night inspector with a twin-lens loupe. Each level shows the original
// painting and the forgery side by side — two seeded procedural scenes
// of 70+ placed elements across five families (amber atelier, teal
// harbor, crimson theatre, emerald greenhouse, violet observatory) —
// with 5–9 real mutations hidden in the copy. Click either panel to mark
// a difference: rings bloom on both paintings, the checklist ticks, the
// combo climbs. Wrong clicks cost ten seconds and break the combo; three
// mistakes or an empty clock ends the inspection. Hints pulse a quadrant
// then narrow in, the loupe magnifies brushstrokes, and fifteen levels
// plus a Forgery of the Day and an endless gallery keep the forger busy.
//
// Everything is drawn as crisp vector shapes on canvas, every sound is
// synthesised with WebAudio, and progress is saved in localStorage.
// No libraries, no network requests: open game/index.html and play.

import { LEVELS, FAMILIES, composeLevel, forgeryOfTheDay, endlessLevel, paintBackdrop } from './level-catalogue.js';
import { paintElement, SCENE_W, SCENE_H } from './scene-painters.js';
import { InspectorAudio } from './inspector-audio.js';
import { Commentary } from './commentary-lines.js';
import { shotNameFromUrl, stageScreenshot } from './screenshot-staging.js';
import { clamp } from './seeded-random.js';

const $ = (id) => document.getElementById(id);
const PANEL_SCALE = 1040 / SCENE_W; // canvas pixels per logical unit
const STORAGE_KEY = 'twinlight-atelier-v1';
const MISTAKE_TIME_COST = 10;
const MAX_MISTAKES = 3;
const COMBO_WINDOW_SECONDS = 8;

/* ------------------------------------------------------------------ */
/* Progress                                                            */
/* ------------------------------------------------------------------ */

function loadProgress() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) return { stars: {}, unlocked: 0, totalScore: 0, muted: false, dailyDone: '', ...JSON.parse(raw) };
  } catch { /* private mode: play without saving */ }
  return { stars: {}, unlocked: 0, totalScore: 0, muted: false, dailyDone: '' };
}

const progress = loadProgress();
let stagedMode = false;

function saveProgress() {
  if (stagedMode) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch { /* storage unavailable: progress lives for this session */ }
}

/* ------------------------------------------------------------------ */
/* Game state                                                          */
/* ------------------------------------------------------------------ */

const audio = new InspectorAudio();
audio.setMuted(progress.muted);
const commentary = new Commentary($('ticker-text'));

const state = {
  mode: 'playing', // playing | paused | overlay | complete | failed
  levelIndex: 0,
  levelDef: LEVELS[0],
  composed: null,
  timeLeft: 0,
  timeTotal: 0,
  score: 0,
  combo: 1,
  streak: 0,
  bestCombo: 1,
  lastFindAt: -Infinity,
  elapsed: 0,
  mistakes: 0,
  clicks: 0,
  hintsLeft: 3,
  hint: null, // { diff, stage, until }
  hintStageByDiff: {},
  effects: [], // expanding rings, crosses, score popups
  loupeOn: false,
  loupePanel: 'forgery',
  loupePos: { x: 400, y: 300 },
  reticle: { panel: 'original', x: 400, y: 300, visible: false },
  clockFrozen: false,
  halfTimeAnnounced: false,
  lastTickSecond: -1,
  results: null,
};

const panels = {
  original: { canvas: $('panel-original'), fx: $('fx-original') },
  forgery: { canvas: $('panel-forgery'), fx: $('fx-forgery') },
};
for (const panel of Object.values(panels)) {
  panel.ctx = panel.canvas.getContext('2d');
  panel.fxCtx = panel.fx.getContext('2d');
}
const loupeCanvas = $('loupe');
const loupeCtx = loupeCanvas.getContext('2d');

/* ------------------------------------------------------------------ */
/* Rendering the twin paintings                                        */
/* ------------------------------------------------------------------ */

function renderPanel(panelName) {
  const { ctx } = panels[panelName];
  const { family, seed } = state.composed;
  ctx.setTransform(PANEL_SCALE, 0, 0, PANEL_SCALE, 0, 0);
  paintBackdrop(ctx, family, seed);
  const elements = panelName === 'original' ? state.composed.original : state.composed.forgery;
  for (const element of elements) paintElement(ctx, element);
  // gilt inner frame line
  ctx.strokeStyle = 'rgba(246,212,136,0.5)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, SCENE_W - 8, SCENE_H - 8);
  ctx.strokeStyle = 'rgba(10,8,26,0.55)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(10, 10, SCENE_W - 20, SCENE_H - 20);
}

function renderPanels() {
  renderPanel('original');
  renderPanel('forgery');
}

/** Effects layer: found rings, hint pulses, popups, keyboard reticle. */
function renderFx(now) {
  for (const [panelName, panel] of Object.entries(panels)) {
    const ctx = panel.fxCtx;
    ctx.setTransform(PANEL_SCALE, 0, 0, PANEL_SCALE, 0, 0);
    ctx.clearRect(0, 0, SCENE_W, SCENE_H);

    // hint pulse: quadrant first, then a narrowing circle
    if (state.hint && now < state.hint.until) {
      const { diff, stage } = state.hint;
      const pulse = 0.55 + 0.45 * Math.sin(now / 160);
      ctx.save();
      if (stage === 1) {
        const qx = diff.x < SCENE_W / 2 ? 8 : SCENE_W / 2;
        const qy = diff.y < SCENE_H / 2 ? 8 : SCENE_H / 2;
        ctx.fillStyle = `rgba(255,209,102,${0.1 + pulse * 0.08})`;
        ctx.fillRect(qx, qy, SCENE_W / 2 - 8, SCENE_H / 2 - 8);
        ctx.strokeStyle = `rgba(255,209,102,${0.5 + pulse * 0.5})`;
        ctx.lineWidth = 4;
        ctx.setLineDash([16, 10]);
        ctx.strokeRect(qx, qy, SCENE_W / 2 - 8, SCENE_H / 2 - 8);
      } else {
        const radius = stage === 2 ? 118 : 56;
        ctx.strokeStyle = `rgba(255,209,102,${0.55 + pulse * 0.45})`;
        ctx.lineWidth = 4.5;
        ctx.setLineDash([14, 9]);
        ctx.beginPath();
        ctx.arc(diff.x, diff.y, radius + pulse * 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = `rgba(255,209,102,${0.06 + pulse * 0.05})`;
        ctx.beginPath();
        ctx.arc(diff.x, diff.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // permanent rings on found differences, mirrored on both panels
    for (const diff of state.composed.differences) {
      if (!diff.found) continue;
      const ringR = Math.max(30, diff.r * 0.82);
      ctx.save();
      ctx.strokeStyle = 'rgba(20,14,40,0.65)';
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(diff.x, diff.y, ringR, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.arc(diff.x, diff.y, ringR, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,247,221,0.9)';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(diff.x, diff.y, ringR - 5, 0, Math.PI * 2); ctx.stroke();
      // tick badge at the ring's shoulder
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(diff.x + ringR * 0.72, diff.y - ringR * 0.72, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2b1d05';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(diff.x + ringR * 0.72 - 5.5, diff.y - ringR * 0.72);
      ctx.lineTo(diff.x + ringR * 0.72 - 1.5, diff.y - ringR * 0.72 + 4.5);
      ctx.lineTo(diff.x + ringR * 0.72 + 6, diff.y - ringR * 0.72 - 4.5);
      ctx.stroke();
      ctx.restore();
    }

    // transient effects (blooming rings, mistake crosses, popups)
    for (const fx of state.effects) {
      if (fx.panel !== panelName && fx.panel !== 'both') continue;
      const age = (now - fx.at) / 1000;
      if (age < 0 || age > fx.life) continue;
      const t = age / fx.life;
      ctx.save();
      if (fx.type === 'bloom') {
        ctx.strokeStyle = `rgba(255,209,102,${1 - t})`;
        ctx.lineWidth = 5 * (1 - t) + 1;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, 14 + t * 64, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(47,212,196,${0.8 * (1 - t)})`;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, 8 + t * 44, 0, Math.PI * 2);
        ctx.stroke();
      } else if (fx.type === 'cross') {
        ctx.strokeStyle = `rgba(255,90,110,${1 - t * 0.7})`;
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        const s = 17;
        ctx.beginPath();
        ctx.moveTo(fx.x - s, fx.y - s); ctx.lineTo(fx.x + s, fx.y + s);
        ctx.moveTo(fx.x + s, fx.y - s); ctx.lineTo(fx.x - s, fx.y + s);
        ctx.stroke();
      } else if (fx.type === 'popup') {
        ctx.font = '900 30px "Avenir Next", "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        const rise = t * 52;
        ctx.fillStyle = `rgba(20,14,40,${0.75 * (1 - t)})`;
        ctx.fillText(fx.text, fx.x + 2, fx.y - 34 - rise + 2);
        ctx.fillStyle = `rgba(255,209,102,${1 - t * 0.55})`;
        ctx.fillText(fx.text, fx.x, fx.y - 34 - rise);
      }
      ctx.restore();
    }

    // keyboard reticle
    if (state.reticle.visible && state.reticle.panel === panelName && state.mode === 'playing') {
      const { x, y } = state.reticle;
      ctx.save();
      ctx.strokeStyle = '#2fd4c4';
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 38, y); ctx.lineTo(x - 14, y);
      ctx.moveTo(x + 14, y); ctx.lineTo(x + 38, y);
      ctx.moveTo(x, y - 38); ctx.lineTo(x, y - 14);
      ctx.moveTo(x, y + 14); ctx.lineTo(x, y + 38);
      ctx.stroke();
      ctx.fillStyle = '#2fd4c4';
      ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  state.effects = state.effects.filter((fx) => (now - fx.at) / 1000 <= fx.life);
}

/** The twin-lens loupe: a circular magnifier over either panel. */
function renderLoupe() {
  if (!state.loupeOn) {
    loupeCanvas.classList.remove('on');
    return;
  }
  const panel = panels[state.loupePanel];
  const stage = $('stage');
  const panelRect = panel.canvas.getBoundingClientRect();
  const stageRect = stage.getBoundingClientRect();
  const displayScale = panelRect.width / SCENE_W;
  const centreX = panelRect.left - stageRect.left + state.loupePos.x * displayScale;
  const centreY = panelRect.top - stageRect.top + state.loupePos.y * displayScale;
  loupeCanvas.style.left = `${centreX - 120}px`;
  loupeCanvas.style.top = `${centreY - 120}px`;
  loupeCanvas.classList.add('on');

  const zoom = 2.3;
  const sourceSize = 340 / (PANEL_SCALE * zoom) * PANEL_SCALE; // canvas px
  const sx = state.loupePos.x * PANEL_SCALE - sourceSize / 2;
  const sy = state.loupePos.y * PANEL_SCALE - sourceSize / 2;
  loupeCtx.clearRect(0, 0, 340, 340);
  loupeCtx.imageSmoothingEnabled = true;
  loupeCtx.drawImage(panel.canvas, sx, sy, sourceSize, sourceSize, 0, 0, 340, 340);
  loupeCtx.drawImage(panel.fx, sx, sy, sourceSize, sourceSize, 0, 0, 340, 340);
  // crosshair + label inside the lens
  loupeCtx.strokeStyle = 'rgba(255,209,102,0.85)';
  loupeCtx.lineWidth = 2;
  loupeCtx.beginPath();
  loupeCtx.moveTo(170, 138); loupeCtx.lineTo(170, 202);
  loupeCtx.moveTo(138, 170); loupeCtx.lineTo(202, 170);
  loupeCtx.stroke();
  loupeCtx.font = '800 17px "Avenir Next", "Segoe UI", system-ui, sans-serif';
  loupeCtx.textAlign = 'center';
  loupeCtx.fillStyle = 'rgba(13,16,32,0.72)';
  const label = state.loupePanel === 'original' ? 'ORIGINAL ×2.3' : 'FORGERY ×2.3';
  const labelW = loupeCtx.measureText(label).width + 22;
  loupeCtx.beginPath();
  loupeCtx.roundRect(170 - labelW / 2, 282, labelW, 30, 8);
  loupeCtx.fill();
  loupeCtx.fillStyle = '#ffd166';
  loupeCtx.fillText(label, 170, 303);
}

/* ------------------------------------------------------------------ */
/* HUD                                                                 */
/* ------------------------------------------------------------------ */

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function predictedStars() {
  const timeFraction = state.timeTotal ? state.timeLeft / state.timeTotal : 0;
  if (state.mistakes === 0 && timeFraction > 0.22) return 3;
  if (state.mistakes <= 1 && timeFraction > 0.08) return 2;
  return 1;
}

function updateHud() {
  const diffs = state.composed.differences;
  const found = diffs.filter((d) => d.found).length;
  $('found-count').textContent = `${found} / ${diffs.length}`;
  $('found-pips').innerHTML = diffs
    .map((d) => `<span class="pip${d.found ? ' found' : ''}"></span>`).join('');
  const remaining = diffs.length - found;
  $('remaining-note').textContent = remaining === 0
    ? 'forgery exposed!'
    : remaining === 1 ? '1 hiding' : `${remaining} hiding`;
  $('score').textContent = state.score.toLocaleString('en-US');
  const comboEl = $('combo');
  comboEl.textContent = `×${state.combo}`;
  comboEl.classList.toggle('hot', state.combo >= 3);
  $('mistakes').innerHTML = Array.from({ length: MAX_MISTAKES }, (_, i) =>
    `<span class="slot${i < state.mistakes ? ' used' : ''}">✕</span>`).join('');
  $('hint-charges').innerHTML = Array.from({ length: 3 }, (_, i) =>
    `<span class="slot${i < state.hintsLeft ? '' : ' spent'}">◐</span>`).join('');
  $('btn-hint').disabled = state.hintsLeft <= 0 || state.mode !== 'playing';
  const stars = predictedStars();
  $('stars-at-stake').innerHTML = [1, 2, 3]
    .map((i) => (i <= stars ? '★' : '<span class="dim">★</span>')).join('');
  const accuracy = state.clicks ? Math.round((found / state.clicks) * 100) : null;
  $('stat-accuracy').textContent = accuracy === null ? '—' : `${accuracy}%`;
  $('stat-best-combo').textContent = `×${state.bestCombo}`;
  $('stat-time-bonus').textContent = `+${Math.ceil(Math.max(0, state.timeLeft)) * 5}`;
  const checklist = $('checklist');
  checklist.classList.toggle('compact', diffs.length > 7);
  checklist.innerHTML = diffs.map((d) => `
    <li class="${d.found ? 'found' : ''}" title="${d.category}${d.found ? ` — ${d.label}` : ''}">
      <span class="tick">✓</span>
      <span>${d.found ? d.label : d.category}</span>
      <span class="cat-icon" aria-hidden="true">${d.icon}</span>
    </li>`).join('');
  $('status').textContent = `${found} of ${diffs.length} differences found, ${remaining} remaining.`;
}

function updateClock() {
  const clockEl = $('clock');
  clockEl.textContent = formatClock(state.timeLeft);
  const low = state.timeLeft <= 20 && state.mode === 'playing';
  clockEl.classList.toggle('low', low);
  const fill = $('clock-fill');
  fill.style.width = `${clamp((state.timeLeft / state.timeTotal) * 100, 0, 100)}%`;
  fill.classList.toggle('low', low);
  const comboLeft = COMBO_WINDOW_SECONDS - (state.elapsed - state.lastFindAt);
  $('combo-fill').style.width = state.streak > 0
    ? `${clamp((comboLeft / COMBO_WINDOW_SECONDS) * 100, 0, 100)}%` : '0%';
}

/* ------------------------------------------------------------------ */
/* Level flow                                                          */
/* ------------------------------------------------------------------ */

function startLevel(def, levelIndex = -1) {
  state.levelDef = def;
  state.levelIndex = levelIndex;
  state.composed = composeLevel(def.family, def.seed, def.diffs);
  state.mode = 'playing';
  state.timeLeft = def.seconds;
  state.timeTotal = def.seconds;
  state.score = 0;
  state.combo = 1;
  state.streak = 0;
  state.bestCombo = 1;
  state.lastFindAt = -Infinity;
  state.elapsed = 0;
  state.mistakes = 0;
  state.clicks = 0;
  state.hintsLeft = 3;
  state.hint = null;
  state.hintStageByDiff = {};
  state.effects = [];
  state.halfTimeAnnounced = false;
  state.lastTickSecond = -1;
  state.results = null;
  hideOverlay();

  const family = FAMILIES[def.family];
  $('level-kicker').textContent = levelIndex >= 0
    ? `LEVEL ${levelIndex + 1} OF ${LEVELS.length} · ${family.name.toUpperCase()}`
    : `${family.name.toUpperCase()} · SPECIAL INSPECTION`;
  $('level-name').textContent = def.name;
  const chip = $('difficulty-chip');
  chip.textContent = def.difficulty;
  chip.className = `chip chip-${def.difficulty.toLowerCase() === 'apprentice' ? 'easy'
    : def.difficulty.toLowerCase() === 'inspector' ? 'medium'
    : def.difficulty.toLowerCase() === 'curator' ? 'hard' : 'master'}`;
  $('seed-chip').textContent = `SEED ${def.seed}`;
  $('caption-original').textContent = family.captions[0];
  $('caption-forgery').textContent = family.captions[1];
  document.title = `TWINLIGHT ATELIER — ${def.name}`;
  renderPanels();
  updateHud();
  updateClock();
  commentary.say('start');
}

function completeLevel() {
  state.mode = 'complete';
  const timeBonus = Math.ceil(Math.max(0, state.timeLeft)) * 5;
  const stars = predictedStars();
  const total = state.score + timeBonus;
  state.results = {
    stars, timeBonus, total,
    found: state.composed.differences.length,
    mistakes: state.mistakes,
    bestCombo: state.bestCombo,
    accuracy: state.clicks ? Math.round((state.composed.differences.length / state.clicks) * 100) : 100,
    timeLeft: state.timeLeft,
  };
  audio.complete(stars);
  commentary.say('complete');
  if (!stagedMode) {
    if (state.levelIndex >= 0) {
      const prev = progress.stars[state.levelIndex] || 0;
      progress.stars[state.levelIndex] = Math.max(prev, stars);
      progress.unlocked = Math.max(progress.unlocked, Math.min(state.levelIndex + 1, LEVELS.length - 1));
    }
    if (state.levelDef.dailyStamp) progress.dailyDone = state.levelDef.dailyStamp;
    progress.totalScore += total;
    saveProgress();
  }
  updateHud();
  showResults();
}

function failLevel(reason) {
  state.mode = 'failed';
  audio.fail();
  commentary.say('fail');
  const found = state.composed.differences.filter((d) => d.found).length;
  showOverlay(`
    <div class="fail-icon" aria-hidden="true">🖼️</div>
    <h2>The forgery <span class="accent">hangs on</span></h2>
    <p class="overlay-sub">${reason === 'mistakes'
      ? 'Three false accusations — the gallery guard escorts you out.'
      : 'The clock ran out and the gallery doors opened.'}<br>
      You found <strong>${found} of ${state.composed.differences.length}</strong> differences
      in “${state.levelDef.name}”. The forger bows and vanishes into the dawn.</p>
    <div class="overlay-actions">
      <button class="btn-primary" data-action="retry">INSPECT AGAIN</button>
      <button class="btn-big" data-action="map">LEVEL MAP</button>
    </div>`);
}

/* ------------------------------------------------------------------ */
/* Marking differences                                                 */
/* ------------------------------------------------------------------ */

function markAt(panelName, x, y) {
  if (state.mode !== 'playing') return 'ignored';
  audio.unlock();
  state.clicks++;
  const diff = state.composed.differences
    .filter((d) => !d.found)
    .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
    .find((d) => Math.hypot(d.x - x, d.y - y) <= d.r + 14);

  if (!diff) {
    state.mistakes++;
    state.streak = 0;
    state.combo = 1;
    state.timeLeft = Math.max(0, state.timeLeft - MISTAKE_TIME_COST);
    state.effects.push({ type: 'cross', panel: panelName, x, y, at: performance.now(), life: 0.9 });
    audio.mistake();
    commentary.say('mistake');
    updateHud();
    updateClock();
    if (state.mistakes >= MAX_MISTAKES) failLevel('mistakes');
    else if (state.timeLeft <= 0) failLevel('time');
    return 'mistake';
  }

  diff.found = true;
  const withinWindow = state.elapsed - state.lastFindAt <= COMBO_WINDOW_SECONDS;
  state.streak = withinWindow ? state.streak + 1 : 1;
  state.combo = Math.min(1 + state.streak - 1, 5);
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  state.lastFindAt = state.elapsed;
  const points = 100 * state.combo;
  state.score += points;
  if (state.hint && state.hint.diff === diff) state.hint = null;
  const now = performance.now();
  state.effects.push({ type: 'bloom', panel: 'both', x: diff.x, y: diff.y, at: now, life: 0.85 });
  state.effects.push({ type: 'popup', panel: panelName, x: diff.x, y: diff.y, text: `+${points}`, at: now, life: 1.15 });
  audio.found(state.combo);
  const remaining = state.composed.differences.filter((d) => !d.found).length;
  if (remaining === 1) commentary.say('lastOne');
  else if (state.streak >= 3) commentary.say('streak', { combo: state.combo });
  else commentary.say('found', { label: diff.label });
  updateHud();
  if (remaining === 0) completeLevel();
  return 'found';
}

function useHint() {
  if (state.mode !== 'playing' || state.hintsLeft <= 0) return false;
  audio.unlock();
  const target = state.composed.differences.find((d) => !d.found);
  if (!target) return false;
  state.hintsLeft--;
  const stage = Math.min((state.hintStageByDiff[target.id] || 0) + 1, 3);
  state.hintStageByDiff[target.id] = stage;
  state.hint = { diff: target, stage, until: performance.now() + 4200 };
  audio.hint(stage);
  commentary.say(stage === 1 ? 'hintQuadrant' : stage === 2 ? 'hintNarrow' : 'hintExact');
  updateHud();
  return true;
}

/* ------------------------------------------------------------------ */
/* Overlays: map, how-to, pause, results                               */
/* ------------------------------------------------------------------ */

function showOverlay(html) {
  $('overlay-body').innerHTML = html;
  $('overlay').hidden = false;
  if (state.mode === 'playing') state.mode = 'overlay';
}

function hideOverlay() {
  $('overlay').hidden = true;
  if (state.mode === 'overlay' || state.mode === 'paused') state.mode = 'playing';
}

function starRow(stars) {
  return [1, 2, 3].map((i) => (i <= stars ? '★' : '<span class="dim">★</span>')).join('');
}

function showMap() {
  const cards = LEVELS.map((level, i) => {
    const locked = i > progress.unlocked && !stagedMode;
    const stars = progress.stars[i] || 0;
    return `
      <button class="map-card${locked ? ' locked' : ''}${i === state.levelIndex ? ' current' : ''}"
        style="--family:${FAMILIES[level.family].colour}"
        data-action="level" data-index="${i}" ${locked ? 'disabled' : ''}>
        <span class="map-num">LEVEL ${i + 1}${locked ? ' · LOCKED' : ''}</span>
        <span class="map-name">${level.name}</span>
        <span class="map-family">${FAMILIES[level.family].name}</span>
        <span class="map-diff">${level.diffs} differences · ${level.difficulty.toLowerCase()}</span>
        <span class="map-stars">${starRow(stars)}</span>
      </button>`;
  }).join('');
  const daily = forgeryOfTheDay();
  const dailyDone = progress.dailyDone === daily.dailyStamp;
  showOverlay(`
    <h2>The <span class="accent">Gallery Map</span></h2>
    <p class="overlay-sub">Fifteen forgeries hang across five wings of the atelier.
      Earn stars for speed and a clean record; each inspection unlocks the next.</p>
    <div class="map-grid">${cards}</div>
    <div class="map-specials">
      <button class="special-card special-daily" data-action="daily">
        <strong>☀ Forgery of the Day ${dailyDone ? '✓' : ''}</strong>
        <span>One seeded forgery for every inspector today — ${FAMILIES[daily.family].name},
          ${daily.diffs} differences. ${dailyDone ? 'Already exposed. Inspect it again for pride.' : 'A fresh lie every midnight UTC.'}</span>
      </button>
      <button class="special-card special-endless" data-action="endless">
        <strong>∞ Endless Gallery</strong>
        <span>Round after round of forgeries: more differences, a tighter clock,
          until three mistakes or the bell ends your run.</span>
      </button>
    </div>
    <div class="map-footer">
      <span class="map-total">TOTAL SCORE <strong>${progress.totalScore.toLocaleString('en-US')}</strong>
        · STARS <strong>${Object.values(progress.stars).reduce((a, b) => a + b, 0)} / ${LEVELS.length * 3}</strong></span>
      <span>
        <button class="btn-big" data-action="howto">HOW TO INSPECT</button>
        <button class="btn-primary" data-action="close">BACK TO THE PAINTINGS</button>
      </span>
    </div>`);
}

function showHowTo() {
  showOverlay(`
    <h2>How to <span class="accent">Inspect</span></h2>
    <p class="overlay-sub">The original hangs on the left, the forgery on the right.
      The forger changed 5–9 things. Find them all before the gallery opens.</p>
    <div class="howto-grid">
      <div class="howto-item"><h3>◎ MARK A DIFFERENCE</h3>
        <p>Click or tap <strong>either panel</strong> where the two paintings disagree —
          a missing prop, a swapped colour, a moved object, a changed sign, an extra
          guest, a flipped pattern, a window light. Rings bloom on both panels and
          the checklist ticks itself off.</p></div>
      <div class="howto-item"><h3>✕ MISTAKES COST</h3>
        <p>A wrong click steals <strong>10 seconds</strong>, breaks your combo, and
          fills a mistake slot. <strong>Three mistakes</strong> — or an empty clock —
          and the forgery hangs another day.</p></div>
      <div class="howto-item"><h3>× COMBO &amp; SCORE</h3>
        <p>Finds within <strong>8 seconds</strong> of each other raise the combo
          multiplier up to ×5. Leftover time converts to a bonus, and clean, fast
          inspections earn up to <strong>three stars</strong>.</p></div>
      <div class="howto-item"><h3>◐ HINTS &amp; THE LOUPE</h3>
        <p>Three hint charges per level: the first pulses a <strong>quadrant</strong>,
          the next narrows to a circle, the last all but points. Press <strong>L</strong>
          or LOUPE for the twin-lens magnifier, <strong>H</strong> for a hint,
          <strong>P</strong> to pause, <strong>R</strong> to restart.</p></div>
      <div class="howto-item"><h3>⌨ KEYBOARD INSPECTION</h3>
        <p>Arrow keys move the teal reticle, <strong>Tab</strong> switches panels,
          <strong>Enter</strong> marks the spot. Hold <strong>Shift</strong> for
          longer strides across the canvas.</p></div>
      <div class="howto-item"><h3>☀ DAILY &amp; ENDLESS</h3>
        <p>The <strong>Forgery of the Day</strong> is one seeded lie for every
          inspector. The <strong>Endless Gallery</strong> escalates round by round —
          more differences, less time — until the forger finally wins.</p></div>
    </div>
    <div class="overlay-actions">
      <button class="btn-primary" data-action="close">START INSPECTING</button>
      <button class="btn-big" data-action="map">LEVEL MAP</button>
    </div>`);
}

function showPause() {
  if (state.mode !== 'playing') return;
  state.mode = 'paused';
  commentary.say('pause');
  showOverlay(`
    <h2>Inspection <span class="accent">Paused</span></h2>
    <p class="overlay-sub">“${state.levelDef.name}” — ${state.composed.differences.filter((d) => d.found).length}
      of ${state.composed.differences.length} differences found, ${formatClock(state.timeLeft)} on the clock.
      The paintings hold their breath.</p>
    <div class="overlay-actions">
      <button class="btn-primary" data-action="close">RESUME</button>
      <button class="btn-big" data-action="retry">RESTART LEVEL</button>
      <button class="btn-big" data-action="map">LEVEL MAP</button>
      <button class="btn-big" data-action="howto">HOW TO INSPECT</button>
    </div>`);
  state.mode = 'paused';
}

function showResults() {
  const r = state.results;
  if (!r) return;
  const isEndless = Boolean(state.levelDef.endlessRound);
  const nextIndex = state.levelIndex + 1;
  const hasNext = state.levelIndex >= 0 && nextIndex < LEVELS.length;
  showOverlay(`
    <h2>Forgery <span class="accent">Exposed!</span></h2>
    <div class="results-stars" aria-label="${r.stars} of 3 stars">${starRow(r.stars)}</div>
    <p class="overlay-sub">“${state.levelDef.name}” — every one of the ${r.found} differences found
      with ${formatClock(r.timeLeft)} to spare. The original hangs in peace tonight.</p>
    <div class="results-rows">
      <div><span>Inspection score</span><strong>${state.score.toLocaleString('en-US')}</strong></div>
      <div><span>Time bonus (${Math.ceil(r.timeLeft)}s × 5)</span><strong>+${r.timeBonus.toLocaleString('en-US')}</strong></div>
      <div><span>Best combo</span><strong>×${r.bestCombo}</strong></div>
      <div><span>Accuracy</span><strong>${r.accuracy}%</strong></div>
      <div><span>Mistakes</span><strong>${r.mistakes} / ${MAX_MISTAKES}</strong></div>
      <div class="total-row"><span>Level total</span><strong>${r.total.toLocaleString('en-US')}</strong></div>
    </div>
    <div class="overlay-actions">
      ${isEndless
        ? `<button class="btn-primary" data-action="endless-next">NEXT ROUND — ${Math.min(12, state.levelDef.diffs + 1)} DIFFERENCES</button>`
        : hasNext
          ? `<button class="btn-primary" data-action="next">NEXT FORGERY — ${LEVELS[nextIndex].name.toUpperCase()}</button>`
          : `<button class="btn-primary" data-action="map">THE GALLERY IS CLEAN — LEVEL MAP</button>`}
      <button class="btn-big" data-action="retry">INSPECT AGAIN</button>
      <button class="btn-big" data-action="map">LEVEL MAP</button>
    </div>`);
}

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

function panelPoint(event, canvas) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: clamp(((event.clientX - rect.left) / rect.width) * SCENE_W, 0, SCENE_W),
    y: clamp(((event.clientY - rect.top) / rect.height) * SCENE_H, 0, SCENE_H),
  };
}

for (const [panelName, panel] of Object.entries(panels)) {
  panel.canvas.addEventListener('pointerdown', (event) => {
    const point = panelPoint(event, panel.canvas);
    state.reticle.visible = false;
    markAt(panelName, point.x, point.y);
  });
  panel.canvas.addEventListener('pointermove', (event) => {
    if (!state.loupeOn) return;
    const point = panelPoint(event, panel.canvas);
    state.loupePanel = panelName;
    state.loupePos = point;
  });
}

function setLoupe(on) {
  state.loupeOn = on;
  $('btn-loupe').setAttribute('aria-pressed', String(on));
  if (on) {
    audio.unlock();
    audio.loupe(true);
    commentary.say('loupe');
  } else {
    audio.loupe(false);
  }
  renderLoupe();
}

function setSound(on) {
  progress.muted = !on;
  audio.setMuted(!on);
  $('btn-sound').setAttribute('aria-pressed', String(on));
  $('btn-sound').textContent = on ? '♪' : '∅';
  saveProgress();
}

$('btn-hint').addEventListener('click', () => useHint());
$('btn-loupe').addEventListener('click', () => setLoupe(!state.loupeOn));
$('btn-pause').addEventListener('click', () => { audio.unlock(); showPause(); });
$('btn-restart').addEventListener('click', () => { audio.unlock(); startLevel(state.levelDef, state.levelIndex); });
$('btn-sound').addEventListener('click', () => { audio.unlock(); setSound(progress.muted); });
$('btn-map').addEventListener('click', () => { audio.unlock(); audio.click(); showMap(); });
$('btn-howto').addEventListener('click', () => { audio.unlock(); audio.click(); showHowTo(); });

$('overlay-body').addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button || button.disabled) return;
  audio.unlock();
  audio.click();
  const action = button.dataset.action;
  if (action === 'close') hideOverlay();
  else if (action === 'map') showMap();
  else if (action === 'howto') showHowTo();
  else if (action === 'retry') startLevel(state.levelDef, state.levelIndex);
  else if (action === 'level') {
    const index = Number(button.dataset.index);
    startLevel(LEVELS[index], index);
  } else if (action === 'next') {
    const index = state.levelIndex + 1;
    startLevel(LEVELS[index], index);
  } else if (action === 'daily') startLevel(forgeryOfTheDay(), -1);
  else if (action === 'endless') startLevel(endlessLevel(1), -1);
  else if (action === 'endless-next') startLevel(endlessLevel(state.levelDef.endlessRound + 1), -1);
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'h') { useHint(); return; }
  if (key === 'l') { setLoupe(!state.loupeOn); return; }
  if (key === 'm') { audio.unlock(); setSound(progress.muted); return; }
  if (key === 'r' && state.mode !== 'overlay') { startLevel(state.levelDef, state.levelIndex); return; }
  if (key === 'p' || key === 'escape') {
    if (state.mode === 'playing') showPause();
    else if (!$('overlay').hidden) hideOverlay();
    return;
  }
  if (state.mode !== 'playing') return;
  const stride = event.shiftKey ? 52 : 19;
  const reticle = state.reticle;
  if (key === 'tab') {
    event.preventDefault();
    reticle.visible = true;
    reticle.panel = reticle.panel === 'original' ? 'forgery' : 'original';
  } else if (key === 'arrowleft') { event.preventDefault(); reticle.visible = true; reticle.x = clamp(reticle.x - stride, 16, SCENE_W - 16); }
  else if (key === 'arrowright') { event.preventDefault(); reticle.visible = true; reticle.x = clamp(reticle.x + stride, 16, SCENE_W - 16); }
  else if (key === 'arrowup') { event.preventDefault(); reticle.visible = true; reticle.y = clamp(reticle.y - stride, 16, SCENE_H - 16); }
  else if (key === 'arrowdown') { event.preventDefault(); reticle.visible = true; reticle.y = clamp(reticle.y + stride, 16, SCENE_H - 16); }
  else if (key === 'enter' || key === ' ') {
    event.preventDefault();
    reticle.visible = true;
    markAt(reticle.panel, reticle.x, reticle.y);
  }
  if (state.loupeOn && reticle.visible) {
    state.loupePanel = reticle.panel;
    state.loupePos = { x: reticle.x, y: reticle.y };
  }
});

window.addEventListener('resize', () => renderLoupe());

/* ------------------------------------------------------------------ */
/* Main loop                                                           */
/* ------------------------------------------------------------------ */

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (state.mode === 'playing' && !state.clockFrozen) {
    state.elapsed += dt;
    state.timeLeft -= dt;
    if (!state.halfTimeAnnounced && state.timeLeft <= state.timeTotal / 2) {
      state.halfTimeAnnounced = true;
      commentary.say('halfTime');
    }
    if (state.timeLeft <= 20 && state.timeLeft > 0) {
      const second = Math.ceil(state.timeLeft);
      if (second !== state.lastTickSecond) {
        state.lastTickSecond = second;
        audio.tick();
        if (second === 20) commentary.say('lowTime');
      }
    }
    if (state.streak > 0 && state.elapsed - state.lastFindAt > COMBO_WINDOW_SECONDS) {
      state.streak = 0;
      state.combo = 1;
      updateHud();
    }
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      updateClock();
      failLevel('time');
    } else {
      updateClock();
    }
  }
  renderFx(now);
  if (state.loupeOn) renderLoupe();
  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------ */
/* Boot + screenshot staging + self-test API                           */
/* ------------------------------------------------------------------ */

const api = {
  startLevel(index, opts = {}) {
    if (opts.staged) stagedMode = true;
    startLevel(LEVELS[index], index);
  },
  startCustom(def) { startLevel(def, -1); },
  markDifference(index, opts = {}) {
    const diff = state.composed.differences[index];
    if (!diff || diff.found) return false;
    // Stage through the real marking path, with a believable combo clock.
    state.elapsed += 2.4;
    state.lastFindAt = state.elapsed - 2.4;
    if (opts.silent) state.clicks = Math.max(0, state.clicks);
    return markAt('forgery', diff.x, diff.y) === 'found';
  },
  differences: () => state.composed.differences.map((d) => ({ ...d })),
  markAt: (panel, x, y) => markAt(panel, x, y),
  useHint: () => useHint(),
  setClock(seconds) { state.timeLeft = seconds; updateClock(); updateHud(); },
  setCombo(combo) {
    state.combo = combo;
    state.streak = combo;
    state.bestCombo = Math.max(state.bestCombo, combo);
    state.lastFindAt = state.elapsed;
    updateHud();
  },
  sayTicker(text) { $('ticker-text').textContent = text; },
  seedProgress(seed) {
    Object.assign(progress, seed);
    updateHud();
  },
  showMap: () => showMap(),
  showResults: () => {
    if (!state.results) {
      const timeBonus = Math.ceil(Math.max(0, state.timeLeft)) * 5;
      state.results = {
        stars: predictedStars(), timeBonus, total: state.score + timeBonus,
        found: state.composed.differences.length, mistakes: state.mistakes,
        bestCombo: state.bestCombo,
        accuracy: state.clicks ? Math.round((state.composed.differences.length / state.clicks) * 100) : 100,
        timeLeft: state.timeLeft,
      };
      state.mode = 'complete';
    }
    showResults();
  },
  placeLoupe(panel, x, y) {
    state.loupePanel = panel;
    state.loupePos = { x, y };
    setLoupe(true);
    renderLoupe();
  },
  freezeClock(frozen) { state.clockFrozen = frozen; },
  snapshot: () => ({
    mode: state.mode,
    levelIndex: state.levelIndex,
    family: state.composed.family,
    elementCount: state.composed.elementCount,
    differences: state.composed.differences.map((d) => ({
      kind: d.kind, label: d.label, x: d.x, y: d.y, r: d.r, found: d.found,
    })),
    found: state.composed.differences.filter((d) => d.found).length,
    mistakes: state.mistakes,
    hintsLeft: state.hintsLeft,
    score: state.score,
    combo: state.combo,
    timeLeft: state.timeLeft,
  }),
};
window.__twinlight = api;

setSound(!progress.muted);
const shot = shotNameFromUrl();
if (shot) {
  stagedMode = true;
  if (!stageScreenshot(api, shot)) startLevel(LEVELS[0], 0);
} else {
  startLevel(LEVELS[Math.min(progress.unlocked, LEVELS.length - 1)], Math.min(progress.unlocked, LEVELS.length - 1));
}
requestAnimationFrame(frame);
