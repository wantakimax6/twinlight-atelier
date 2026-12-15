// Deterministic seeded randomness for TWINLIGHT ATELIER.
//
// Every painting pair is generated from a numeric seed, so the original
// and the forgery are reproducible frame-for-frame: the same seed always
// composes the same scene, and the forger's mutations are data applied on
// top. That is what makes the differences provably real — a self-test can
// regenerate a level and check that every declared difference renders
// differently in the two panels.

/** Hash a string into a 32-bit unsigned seed (FNV-1a). */
export function seedFromString(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * A small fast PRNG (mulberry32) with the helpers scene composition needs.
 * `fork(label)` derives an independent stream, so adding one prop to a
 * scene never reshuffles every other prop.
 */
export class SeededRandom {
  constructor(seed) {
    this.state = (typeof seed === 'string' ? seedFromString(seed) : seed) >>> 0;
    if (this.state === 0) this.state = 0x9e3779b9;
  }

  /** Next float in [0, 1). */
  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Float in [min, max). */
  range(min, max) {
    return min + this.next() * (max - min);
  }

  /** Integer in [min, max], both ends included. */
  int(min, max) {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** True with probability p. */
  chance(p) {
    return this.next() < p;
  }

  /** One element of a non-empty array. */
  pick(items) {
    return items[Math.floor(this.next() * items.length)];
  }

  /** A shuffled copy; the input is left untouched. */
  shuffled(items) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  /** An independent stream derived from this seed plus a label. */
  fork(label) {
    return new SeededRandom((this.state ^ seedFromString(label)) >>> 0);
  }
}

/** Clamp `value` into [min, max]. */
export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/** Linear interpolation between a and b by t in [0, 1]. */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
