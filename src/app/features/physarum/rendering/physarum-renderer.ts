import { LivingCanvas } from '../../../shared/world-experience/living-canvas';
import type { PhysarumWorld } from '../domain/physarum-world';

export class PhysarumRenderer extends LivingCanvas<PhysarumWorld> {
  render(): void {
    this.begin(42);
    const c = this.ctx;
    c.fillStyle = '#080907';
    c.fillRect(0, 0, 1200, 720);
    for (let i = 0; i < 1800; i++) {
      c.fillStyle = '#20221a';
      c.fillRect((i * 173.21) % 1200, (i * 97.71) % 720, 1, 1);
    }
    for (const f of this.world.food) {
      if (f.amount <= 0) continue;
      for (let i = 0; i < 5; i++) {
        c.save();
        c.translate(f.x + Math.cos(i * 2.4) * 8, f.y + Math.sin(i * 2.4) * 8);
        c.rotate(i * 2.4);
        c.fillStyle = '#cbb58a';
        c.beginPath();
        c.ellipse(0, 0, 6 * f.amount, 3 * f.amount, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }
    for (const n of this.world.nodes) {
      if (n.mass < 0.01) continue;
      this.glow(n.x, n.y, 10 + n.mass * 18, 43, Math.min(0.35, n.mass));
    }
    c.lineCap = 'round';
    for (const v of this.world.veins) {
      const a = this.world.nodes[v.a];
      const b = this.world.nodes[v.b];
      const pulse = 1 + 0.06 * Math.sin(this.world.time * 0.8 + a.phase);
      const width = Math.sqrt(v.conductance) * 7 * pulse;
      for (const [color, scale, offset] of [
        ['#30200a', 1.5, 2],
        ['#91530e', 1, 0],
        ['#f2c33e', 0.55, -0.5],
      ] as const) {
        c.strokeStyle = color;
        c.lineWidth = Math.max(0.4, width * scale);
        c.beginPath();
        c.moveTo(a.x, a.y + offset);
        c.lineTo(b.x, b.y + offset);
        c.stroke();
      }
      const t = 0.5 + 0.45 * Math.sin(this.world.time * 0.8 + a.phase);
      this.dot(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 0.9, 48, 0.8);
    }
    for (const f of this.world.fields) {
      if (f.kind === 'light' || f.kind === 'barrier') this.glow(f.x, f.y, f.radius, 55, 0.08);
    }
  }
}
