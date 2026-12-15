// The inspector's commentary ticker for TWINLIGHT ATELIER.
//
// Broadcast-style lines that react to play: a find, a streak, a mistake,
// a hint, the last difference hiding, the clock running low. Lines are
// picked without repeating the previous one, and several name the actual
// difference just found so the ticker reads like live coverage of this
// exact inspection. All English, witty but clean.

const LINES = {
  start: [
    'The forger worked all night. Find every change before the gallery opens.',
    'Two paintings, one liar. Your loupe is ready, Inspector.',
    'The frames match. The varnish matches. Something inside does not.',
    'Coffee down, eyes up — the forgery is hiding in plain sight.',
  ],
  found: [
    'Found it — {label}. The forger\'s hand slipped there.',
    'Sharp eyes! {label} gives the game away.',
    'There it is: {label}. One less lie on the wall.',
    'Marked. {label} was never in the original.',
    'Excellent — {label}. The checklist grows shorter.',
  ],
  streak: [
    'Three in a row! The forger is sweating through the varnish.',
    'A streak! Combo climbing — keep the rhythm, Inspector.',
    'Relentless. The forgery is coming apart at the seams.',
    'That is a run the gallery will talk about. Combo ×{combo}!',
  ],
  mistake: [
    'Careful — that part is innocent. Ten seconds gone.',
    'A false accusation. The painting forgives you; the clock does not.',
    'Not there. The forger thanks you for the distraction.',
    'Wrong spot. Combo broken, but the hunt goes on.',
  ],
  hintQuadrant: [
    'The loupe glows toward one corner of the canvas…',
    'A whisper from the night watch: look over there.',
    'The hint narrows the gallery to a single quadrant.',
  ],
  hintNarrow: [
    'Closer now. The glow tightens around the lie.',
    'The circle shrinks — the difference is inside it.',
  ],
  hintExact: [
    'There. Even the frame is pointing at it now.',
    'The loupe has it. Mark it before it blushes.',
  ],
  lastOne: [
    'One difference left. The forger\'s last secret.',
    'Just one hiding now. Sweep the edges, Inspector.',
    'A single lie remains between you and the dawn.',
  ],
  halfTime: [
    'Half the clock gone. The gallery doors are warming up.',
    'Time check: half left, and the forgery still has secrets.',
  ],
  lowTime: [
    'Seconds bleeding away — trust your first glance!',
    'The clock is loud now. Mark what you see!',
    'Nearly out of time. The forger is reaching for the door…',
  ],
  loupe: [
    'Twin-lens loupe up. Every brushstroke under oath.',
    'Magnified. The forger hates this part.',
  ],
  pause: [
    'Inspection paused. The paintings hold their breath.',
  ],
  complete: [
    'Forgery exposed! The original can hang in peace.',
    'Every lie found. The night inspector wins again.',
    'Case closed — the forger leaves only footprints in the dust.',
  ],
  fail: [
    'The gallery opens and the forgery hangs another day…',
    'Out of time, out of luck. The forger bows and vanishes.',
  ],
};

export class Commentary {
  constructor(element) {
    this.element = element;
    this.lastLine = '';
  }

  say(event, vars = {}) {
    const pool = LINES[event] || LINES.start;
    let line = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1) {
      let guard = 0;
      while (line === this.lastLine && guard++ < 8) {
        line = pool[Math.floor(Math.random() * pool.length)];
      }
    }
    this.lastLine = line;
    const text = line.replace(/\{(\w+)\}/g, (_, key) => vars[key] ?? '');
    this.element.textContent = text;
    this.element.classList.remove('pop');
    void this.element.offsetWidth; // restart the pop animation
    this.element.classList.add('pop');
    return text;
  }
}
