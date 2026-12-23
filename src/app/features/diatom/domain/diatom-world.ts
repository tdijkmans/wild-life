import { clamp, LivingWorld } from '../../../shared/simulation/living-world';
import type { WorldMetric } from '../../../shared/world-experience/world-protocol';

interface Diatom {
  x: number;
  y: number;
  angle: number;
  size: number;
  energy: number;
  silica: number;
  form: number;
  chain: number;
}

export class DiatomWorld extends LivingWorld {
  readonly cells: Diatom[] = [];
  divisions = 0;
  losses = 0;
  private nextChain = 0;

  constructor(seed: number) {
    super(seed);
    for (let i = 0; i < 32; i++) {
      this.cells.push({
        x: this.random.range(60, 1140),
        y: this.random.range(60, 660),
        angle: this.random.range(0, Math.PI * 2),
        size: this.random.range(12, 24),
        energy: this.random.range(0.2, 0.8),
        silica: 0.5,
        form: i % 3,
        chain: this.nextChain++,
      });
    }
  }

  influence(kind: string, x: number, y: number, dx: number, dy: number): void {
    if (!this.field(kind, x, y, ['light', 'silica', 'nutrient', 'current'], dx, dy)) return;
    this.cue(kind === 'current' ? 'flow' : 'shimmer', 0.4, x);
  }

  step(dt: number): void {
    if (!this.advance(dt)) return;
    const count = this.cells.length;
    const crowding = count / 180;
    for (let i = count - 1; i >= 0; i--) {
      const cell = this.cells[i];
      const light = clamp(0.5 + this.fieldAt('light', cell.x, cell.y) * 0.5);
      const nutrient = clamp(0.55 - crowding * 0.4 + this.fieldAt('nutrient', cell.x, cell.y));
      const silica = clamp(0.4 - crowding * 0.25 + this.fieldAt('silica', cell.x, cell.y));
      const current = clamp(this.fieldAt('current', cell.x, cell.y));
      cell.energy = clamp(cell.energy + dt * (light * nutrient * 0.14 - 0.018), 0, 1.2);
      cell.silica = clamp(cell.silica + dt * silica * 0.065);
      cell.angle += dt * (0.025 + current * 0.12) * (cell.form === 1 ? -1 : 1);
      cell.x = clamp(cell.x + Math.cos(cell.angle) * dt * (2 + current * 15), 30, 1170);
      cell.y = clamp(cell.y + Math.sin(cell.angle) * dt * (2 + current * 15), 30, 690);
      if (cell.energy >= 1 && cell.silica >= 0.65 && this.cells.length < 180) {
        cell.energy = 0.4;
        cell.silica -= 0.5;
        const daughterSize = cell.size * 0.91;
        this.cells.push({
          ...cell,
          x: clamp(cell.x + Math.cos(cell.angle) * cell.size * 1.6, 30, 1170),
          y: clamp(cell.y + Math.sin(cell.angle) * cell.size * 1.6, 30, 690),
          size: daughterSize,
          chain: cell.form === 2 ? cell.chain : this.nextChain++,
        });
        this.divisions++;
        this.cue('division', 0.38, cell.x, { depth: 1 - cell.y / this.height });
      }
      if (cell.size < 7 || (cell.energy < 0.01 && count > 12)) {
        this.cells.splice(i, 1);
        this.losses++;
      }
    }
    // Chain-forming cells retain flexible links to nearby relatives.
    const tails = new Map<number, Diatom>();
    for (const cell of this.cells) {
      if (cell.form !== 2) continue;
      const previous = tails.get(cell.chain);
      if (previous) {
        const dx = previous.x - cell.x;
        const dy = previous.y - cell.y;
        const distance = Math.max(0.01, Math.hypot(dx, dy));
        const spacing = previous.size + cell.size;
        const correction = (distance - spacing) * Math.min(1, dt * 2);
        cell.x = clamp(cell.x + (dx / distance) * correction, 30, 1170);
        cell.y = clamp(cell.y + (dy / distance) * correction, 30, 690);
      }
      tails.set(cell.chain, cell);
    }
    this.sample(this.cells.length, this.divisions);
  }

  metrics(): readonly WorldMetric[] {
    return [
      {
        label: 'DIATOMS',
        value: String(this.cells.length),
        note: 'Living silica-shelled cells',
        tone: 'mint',
      },
      {
        label: 'DIVISIONS',
        value: String(this.divisions),
        note: 'New daughter cells',
        tone: 'gold',
      },
      {
        label: 'COLONIES',
        value: String(
          new Set(this.cells.filter((cell) => cell.form === 2).map((cell) => cell.chain)).size,
        ),
        note: 'Chain-forming lineages',
        tone: 'blue',
      },
      {
        label: 'MEAN SIZE',
        value: (
          this.cells.reduce((sum, cell) => sum + cell.size, 0) / Math.max(1, this.cells.length)
        ).toFixed(1),
        note: 'Model units',
        tone: 'coral',
      },
    ];
  }
}
