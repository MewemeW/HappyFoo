/**
 * Time source for the engine. The real app uses wall-clock time; the web simulator swaps in a
 * clock that can jump, pause and run faster (the "time machine").
 */
export interface Clock {
  now(): number;
}

/** Wall-clock time, for the desktop app. */
export class RealClock implements Clock {
  now() {
    return Date.now();
  }
}

export class SimClock implements Clock {
  private sim: number;
  private lastReal: number;
  speed = 1;
  paused = false;

  constructor(start: number) {
    this.sim = start;
    this.lastReal = performance.now();
  }

  private advance() {
    const r = performance.now();
    const dt = r - this.lastReal;
    this.lastReal = r;
    if (!this.paused) this.sim += dt * this.speed;
  }

  now() {
    this.advance();
    return this.sim;
  }

  set(t: number) {
    this.advance();
    this.sim = t;
  }

  setSpeed(s: number) {
    this.advance();
    this.speed = s;
  }

  setPaused(p: boolean) {
    this.advance();
    this.paused = p;
  }
}
