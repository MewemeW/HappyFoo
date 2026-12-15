export interface Target { x: number; y: number; at: number }
export interface Offset { r?: number; x?: number; y?: number; sy?: number }
export type Offsets = Record<string, Offset>;

// A short glance, not a permanent stare. Each joint follows at its own speed.
export class Attention {
  private last = 0;
  private eyes = 0;
  private up = 0;
  private ear = 0;
  private head = 0;
  private tail = 0;
  private weight = 0;

  sample(now: number, cat: boolean, target?: Target): Offsets {
    const dt = Math.max(0, Math.min(.1, now - this.last));
    this.last = now;
    const approach = (a: number, b: number, tau: number) => a + (b - a) * (1 - Math.exp(-dt / tau));
    const near = target && now - target.at < 2.6 ? 1 : 0;
    this.weight = approach(this.weight, near, .16);
    this.eyes = approach(this.eyes, near * (target?.x ?? 0), .055);
    this.up = approach(this.up, near * (target?.y ?? 0), .07);
    this.ear = approach(this.ear, this.eyes, .09);
    this.head = approach(this.head, this.ear, cat ? .20 : .12);
    this.tail = approach(this.tail, this.weight, .34);
    const direction = this.head;
    const tip = Math.sin(now * (cat ? 5 : 16));
    const twitch = Math.pow(Math.max(0, Math.cos(now * 1.42)), 38) * Math.sin(now * 23);
    const pupil = { x: this.eyes * 11, y: this.up * 4 };
    return {
      'pupil-left': pupil, 'pupil-right': pupil,
      'ear-left': { r: -this.ear * 7 + twitch * 6 },
      'ear-right': { r: -this.ear * 5 - twitch * 3 },
      head: { r: -direction * (cat ? 6 : 11), x: direction * 14, y: this.weight * (cat ? 7 : -9) },
      torso: { r: -direction * (cat ? .6 : 1.6) },
      [cat ? 'tail-3' : 'tail-2']: { r: tip * (cat ? 3 + 8 * this.tail : 15 * this.tail) },
    };
  }
}
