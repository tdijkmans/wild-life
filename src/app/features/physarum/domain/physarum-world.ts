import { LivingWorld, clamp } from '../../../shared/simulation/living-world';
import type { WorldMetric } from '../../../shared/world-experience/world-protocol';

export interface TissueNode {
  x: number;
  y: number;
  mass: number;
  phase: number;
}
export interface Vein {
  a: number;
  b: number;
  conductance: number;
  flow: number;
}
export interface Food {
  x: number;
  y: number;
  amount: number;
}

export class PhysarumWorld extends LivingWorld {
  readonly nodes: TissueNode[] = [{ x: 600, y: 360, mass: 1, phase: 0 }];
  readonly veins: Vein[] = [];
  readonly food: Food[] = [];
  private elapsed = 0;
  constructor(seed: number) {
    super(seed);
    for (let i = 0; i < 12; i++) {
      const angle = i * 2.399963;
      const radius = 130 + (i % 4) * 65;
      this.food.push({
        x: 600 + Math.cos(angle) * radius,
        y: 360 + Math.sin(angle) * radius * 0.8,
        amount: 1,
      });
    }
  }

  step(dt: number): void {
    if (!this.advance(dt)) return;
    this.elapsed += dt;
    if (this.elapsed < 0.2) return;
    const tick = this.elapsed;
    this.elapsed = 0;
    const pressure = this.nodes.map((n) => n.mass + 0.15 * Math.sin(this.time * 0.8 + n.phase));
    const delta = new Float64Array(this.nodes.length);
    for (const v of this.veins) {
      const a = this.nodes[v.a];
      const b = this.nodes[v.b];
      v.flow = (pressure[v.a] - pressure[v.b]) * v.conductance / Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      const transfer = v.flow * tick;
      delta[v.a] -= transfer;
      delta[v.b] += transfer;
      v.conductance = clamp(v.conductance + tick * (Math.abs(v.flow) * 2 - 0.012 * v.conductance), 0.01, 2);
    }
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      n.mass = clamp(n.mass + delta[i] - tick * 0.002, 0, 2);
      for (const f of this.food) {
        if (f.amount <= 0 || Math.hypot(n.x - f.x, n.y - f.y) > 18) continue;
        if (f.amount === 1) this.cue('bloom', 0.3, f.x);
        const eaten = Math.min(f.amount, tick * 0.025);
        f.amount -= eaten;
        n.mass = clamp(n.mass + eaten * 4, 0, 2);
      }
    }
    if (this.nodes.length < 600) {
      const candidates = this.nodes.map((n, i) => ({ n, i })).filter(({ n }) => n.mass > 0.12);
      if (candidates.length) {
        const { n, i } = candidates[Math.floor(this.random.next() * candidates.length)];
        let angle = this.random.next() * Math.PI * 2;
        const target = this.food.filter((f) => f.amount > 0).sort((a, b) => Math.hypot(a.x - n.x, a.y - n.y) - Math.hypot(b.x - n.x, b.y - n.y))[0];
        if (target && this.random.next() < 0.75) angle = Math.atan2(target.y - n.y, target.x - n.x) + (this.random.next() - 0.5) * 1.8;
        const x = clamp(n.x + Math.cos(angle) * 13, 10, 1190);
        const y = clamp(n.y + Math.sin(angle) * 13, 10, 710);
        if (this.fieldAt('light', x, y) < 0.2 && this.fieldAt('barrier', x, y) < 0.2) {
          const existing = this.nodes.findIndex((p) => Math.hypot(p.x - x, p.y - y) < 8);
          if (existing < 0) {
            n.mass -= 0.025;
            this.nodes.push({ x, y, mass: 0.14, phase: n.phase + 0.12 });
            this.veins.push({ a: i, b: this.nodes.length - 1, conductance: 0.25, flow: 0 });
          } else if (existing !== i && this.veins.length < 1800 && !this.veins.some((v) => (v.a === i && v.b === existing) || (v.b === i && v.a === existing))) {
            this.veins.push({ a: i, b: existing, conductance: 0.12, flow: 0 });
          }
        }
      }
    }
    this.sample(this.nodes.length, this.veins.length);
  }

  influence(kind: string, x: number, y: number, dx: number, dy: number): void {
    if (!this.field(kind, x, y, ['nutrient', 'light', 'barrier', 'sever', 'remove'], dx, dy)) return;
    if (kind === 'nutrient' && this.food.length < 40) this.food.push({ x, y, amount: 1 });
    if (kind === 'remove') {
      for (const f of this.food) if (Math.hypot(f.x - x, f.y - y) < 40) f.amount = 0;
    }
    if (kind === 'sever') {
      for (let i = this.veins.length - 1; i >= 0; i--) {
        const v = this.veins[i];
        const a = this.nodes[v.a];
        const b = this.nodes[v.b];
        if (Math.hypot((a.x + b.x) / 2 - x, (a.y + b.y) / 2 - y) < 45) this.veins.splice(i, 1);
      }
    }
  }

  metrics(): readonly WorldMetric[] {
    return [
      { label: 'TISSUE', value: String(this.nodes.length), note: 'Growth sites', tone: 'gold' },
      { label: 'VEINS', value: String(this.veins.length), note: 'Transport connections', tone: 'mint' },
      { label: 'FOOD FOUND', value: String(this.food.filter((f) => f.amount < 1).length), note: 'Contacted nutrients', tone: 'blue' },
    ];
  }
}
