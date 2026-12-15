export type Touch = 'head' | 'chin' | 'tail' | 'enough';

// Pointer coordinates relative to the feet of the seated pet, in stage pixels.
export function zone(cat: boolean, x: number, y: number): Touch | undefined {
  if ((cat ? x < -27 : x > 26) && Math.abs(x) < 74 && y > 5 && y < (cat ? 86 : 50)) return 'tail';
  if (Math.abs(x + (cat ? 0 : 7)) > 34) return;
  if (y > 83 && y < 134) return 'head';
  if (y > 55 && y <= 83) return 'chin';
}

// Require a deliberate reversal. A straight pass across the pet is just a glance.
export class Stroke {
  private zone?: Touch;
  private last = -Infinity;
  private start = 0;
  private far = 0;
  private turns = 0;
  private restUntil = 0;

  move(part: Touch | undefined, x: number, now: number): Touch | undefined {
    if (now < this.restUntil) return;
    if (!part || part !== this.zone || now - this.last > 520) {
      this.zone = part;
      this.start = this.far = x;
      if (!part || now - this.last > 1200) this.turns = 0;
      this.last = now;
      return;
    }
    this.last = now;
    const direction = Math.sign(this.far - this.start);
    if (!direction || (x - this.far) * direction > 0) this.far = x;
    else if (Math.abs(this.far - this.start) >= 10 && (this.far - x) * direction >= 8) {
      this.start = this.far;
      this.far = x;
      if (++this.turns >= 8) {
        this.turns = 0;
        this.restUntil = now + 5000;
        return 'enough';
      }
      return part;
    } else if (Math.abs(this.far - this.start) < 10 && (x - this.start) * direction < 0) {
      this.start = this.far;
      this.far = x;
    }
  }
}
