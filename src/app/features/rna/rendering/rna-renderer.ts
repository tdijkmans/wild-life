import { SeededRandom } from '../../../shared/simulation/seeded-random';
import { LivingCanvas } from '../../../shared/world-experience/living-canvas';
import type { InteractiveWorld } from '../../../shared/world-experience/world-protocol';
import { complement, type Base } from '../domain/rna-sequence';
import type { Molecule, Point, RnaWorld } from '../domain/rna-world';
import { foldedLayout } from './rna-layout';

const W = 1200;
const H = 720;
const TAU = Math.PI * 2;
// Stable sequence palette: A amber, U turquoise, G coral, C periwinkle.
const BASE_COLORS = ['#ffcc7b', '#68e2e3', '#f691bd', '#a7b3ff'] as const;
const BASE_HUES = [39, 183, 334, 231] as const;
interface Drawing {
  m: Molecule;
  rail: Point[];
  scale: number;
}

export class RnaRenderer extends LivingCanvas<RnaWorld> {
  private plate = document.createElement('canvas');
  private beads = BASE_COLORS.map((_, i) => this.bead(i as Base));
  private folded = new WeakMap<Molecule, Point[]>();

  constructor(canvas: HTMLCanvasElement, world: RnaWorld) {
    super(canvas, world);
    this.paintPlate();
  }

  override setWorld(world: InteractiveWorld): void {
    super.setWorld(world);
    this.folded = new WeakMap();
    this.paintPlate();
  }

  private paintPlate(): void {
    const c = this.plate.getContext('2d')!;
    this.plate.width = W * 2;
    this.plate.height = H * 2;
    c.scale(2, 2);
    c.fillStyle = '#070912';
    c.fillRect(0, 0, W, H);
    const wash = (x: number, y: number, r: number, color: string) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    };
    wash(320, 180, 510, 'rgba(40,39,85,.64)');
    wash(900, 410, 540, 'rgba(19,54,76,.58)');
    wash(330, 670, 420, 'rgba(57,26,63,.37)');
    for (const [i, source] of this.world.sources.entries()) {
      wash(
        source.x,
        source.y,
        150 + (i % 3) * 25,
        i % 2 ? 'rgba(20,83,98,.12)' : 'rgba(89,65,123,.12)',
      );
    }
    const r = new SeededRandom((this.world.seed ^ 0x87a9f103) >>> 0);
    for (let i = 0; i < 100; i++)
      wash(r.range(0, W), r.range(0, H), r.range(8, 63), 'rgba(134,159,209,.025)');
    for (let i = 0; i < 19500; i++) {
      c.fillStyle = i % 2 ? 'rgba(211,219,255,.025)' : 'rgba(0,0,0,.066)';
      c.fillRect(r.range(0, W), r.range(0, H), r.range(0.35, 1.3), r.range(0.35, 1.3));
    }
    const vignette = c.createRadialGradient(W / 2, H / 2, 180, W / 2, H / 2, 700);
    vignette.addColorStop(0, 'rgba(7,9,18,0)');
    vignette.addColorStop(1, '#070912');
    c.fillStyle = vignette;
    c.fillRect(0, 0, W, H);
    for (const vertical of [true, false]) {
      const g = c.createLinearGradient(0, 0, vertical ? 0 : W, vertical ? H : 0);
      g.addColorStop(0, '#070912');
      g.addColorStop(0.065, 'rgba(7,9,18,0)');
      g.addColorStop(0.935, 'rgba(7,9,18,0)');
      g.addColorStop(1, '#070912');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    }
  }

  private bead(base: Base): HTMLCanvasElement {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 36;
    const c = sprite.getContext('2d')!;
    const hue = BASE_HUES[base];
    const g = c.createRadialGradient(13, 11, 0, 18, 18, 13);
    g.addColorStop(0, '#fffdf9');
    g.addColorStop(0.24, BASE_COLORS[base]);
    g.addColorStop(0.64, `hsl(${hue},70%,60%)`);
    g.addColorStop(1, `hsl(${hue},65%,24%)`);
    c.fillStyle = g;
    c.strokeStyle = `hsla(${hue},60%,84%,.72)`;
    c.lineWidth = 0.9;
    c.beginPath();
    if (base === 0) c.ellipse(18, 18, 12, 12, 0, 0, TAU);
    else if (base === 1) c.roundRect(7, 7, 22, 22, 7);
    else if (base === 2) c.ellipse(18, 18, 10.5, 13, -0.5, 0, TAU);
    else {
      c.moveTo(18, 4);
      c.quadraticCurveTo(22, 4, 30, 18);
      c.quadraticCurveTo(30, 22, 18, 31);
      c.quadraticCurveTo(10, 28, 5, 18);
      c.quadraticCurveTo(6, 12, 18, 4);
    }
    c.fill();
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,.9)';
    c.beginPath();
    c.ellipse(13.5, 11.6, 2.8, 1.8, -0.5, 0, TAU);
    c.fill();
    return sprite;
  }

  render(): void {
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#070912';
    c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const scale = Math.min(this.canvas.width / W, this.canvas.height / H);
    c.setTransform(
      scale,
      0,
      0,
      scale,
      (this.canvas.width - W * scale) / 2,
      (this.canvas.height - H * scale) / 2,
    );
    c.save();
    c.beginPath();
    c.rect(0, 0, W, H);
    c.clip();
    c.drawImage(this.plate, 0, 0, W, H);
    for (const f of this.world.fields)
      this.glow(
        f.x,
        f.y,
        f.radius,
        f.kind === 'warm' ? 23 : f.kind === 'cool' ? 194 : f.kind === 'feed' ? 49 : 238,
        0.13 * Math.min(1, f.life / 3),
      );

    // Individual free monomers, not arbitrary ornamental dust.
    for (const p of this.world.nucleotides) {
      c.globalAlpha = 0.32 + (p.id % 5) * 0.09;
      const r = 2.6 + (p.id % 4) * 0.48;
      c.drawImage(this.beads[p.base], p.x - r, p.y - r, r * 2, r * 2);
    }
    c.globalAlpha = 1;

    const drawings = new Map<number, Drawing>();
    for (const m of this.world.molecules) {
      const drawing = this.drawMolecule(m);
      drawings.set(m.id, drawing);
    }
    // A real captured monomer travels into the growing complement/daughter rail.
    for (const event of this.world.incorporations) {
      const d = drawings.get(event.targetId);
      if (!d || d.rail.length === 0) continue;
      const u = Math.min(1, (this.world.time - event.time) / 0.42);
      const index =
        event.stage === 'complement'
          ? d.rail.length - 1 - event.targetIndex
          : (d.m.copy?.daughterPositions[event.targetIndex] ?? event.targetIndex);
      const dest = this.localToWorld(
        d,
        this.offset(d.rail, index, event.stage === 'complement' ? 8.8 : 17.6),
      );
      const x = event.x * (1 - u) + dest.x * u;
      const y = event.y * (1 - u) + dest.y * u;
      c.strokeStyle = `hsla(${BASE_HUES[event.base]},86%,69%,${0.27 * (1 - u)})`;
      c.lineWidth = 0.85;
      c.beginPath();
      c.moveTo(event.x, event.y);
      c.lineTo(x, y);
      c.stroke();
      c.globalAlpha = 1 - u * 0.45;
      c.drawImage(this.beads[event.base], x - 4.1, y - 4.1, 8.2, 8.2);
      c.globalAlpha = 1;
    }
    for (const event of this.world.events) {
      const t = (this.world.time - event.time) / 2;
      if (t >= 1) continue;
      const hue = event.kind === 'mutation' ? 330 : event.kind === 'birth' ? 185 : 236;
      this.glow(event.x, event.y, 26 + t * 32, hue, 0.2 * (1 - t));
      c.strokeStyle = `hsla(${hue},78%,75%,${(1 - t) * 0.24})`;
      c.lineWidth = 0.8;
      c.beginPath();
      c.arc(event.x, event.y, 10 + t * 39, 0, TAU);
      c.stroke();
    }
    c.restore();
  }

  private localToWorld(d: Drawing, p: Point): Point {
    const a = d.m.angle;
    return {
      x: d.m.x + (Math.cos(a) * p.x - Math.sin(a) * p.y) * d.scale,
      y: d.m.y + (Math.sin(a) * p.x + Math.cos(a) * p.y) * d.scale,
    };
  }

  private offset(points: readonly Point[], index: number, amount: number): Point {
    const fractional = Math.max(0, Math.min(points.length - 1, index));
    const i = Math.floor(fractional);
    const next = points[Math.min(i + 1, points.length - 1)];
    const f = fractional - i;
    const center = {
      x: points[i].x + (next.x - points[i].x) * f,
      y: points[i].y + (next.y - points[i].y) * f,
    };
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const length = Math.max(1, Math.hypot(dx, dy));
    return { x: center.x - (dy / length) * amount, y: center.y + (dx / length) * amount };
  }

  private drawMolecule(m: Molecule): Drawing {
    const c = this.ctx;
    const time = this.world.time;
    const scale = 0.94 + (m.id % 5) * 0.018;
    c.save();
    c.translate(m.x, m.y);
    c.rotate(m.angle);
    c.scale(scale, scale);
    const alpha = Math.min(1, 0.45 + m.integrity * 0.75);
    if (m.fold.activity > 0.4) {
      this.glow(0, 0, 58, 181, 0.1 * Math.min(1, m.fold.activity) * alpha * (m.copy ? 0.5 : 1));
    }
    let folded = this.folded.get(m);
    if (!folded) {
      folded = foldedLayout(m.fold);
      this.folded.set(m, folded);
    }
    const r = m.copy;
    const open = r ? Math.min(1, (time - r.startedAt) * 1.5) : m.heat * 0.55;
    // A flexible, curved template rather than a straight barcode.
    const curve: Point[] = [{ x: 0, y: 0 }];
    for (let i = 1; i < folded.length; i++) {
      const t = i / (folded.length - 1);
      const bend = Math.sin(t * TAU + m.id * 0.57 + time * 0.09) * 0.9 + (t - 0.5) * 0.55;
      const last = curve[i - 1];
      curve.push({ x: last.x + Math.cos(bend) * 6.7, y: last.y + Math.sin(bend) * 6.7 });
    }
    const center = curve[Math.floor(curve.length / 2)];
    const points = folded.map((p, i) => ({
      x:
        p.x * (1 - open) +
        (curve[i].x - center.x) * open +
        Math.sin(time * 1.2 + i * 0.45 + m.id) * 0.6,
      y:
        p.y * (1 - open) +
        (curve[i].y - center.y) * open +
        Math.cos(time * 1.1 + i * 0.38 + m.id) * 0.65,
    }));
    c.globalAlpha = alpha;
    const drawPairing = (layout: readonly Point[], intensity: number) => {
      for (let i = 0; i < m.fold.partners.length; i++) {
        const partner = m.fold.partners[i];
        if (partner > i) this.bridge(layout[i], layout[partner], intensity, false);
      }
    };
    if (!r || r.stage === 'complement') {
      if (open < 0.72) drawPairing(points, (1 - open) * 0.57);
      this.strand(points, m.sequence, 1);
    } else {
      // The parent refolds beside the second copying pass: no triple helix.
      const parent = folded.map((p) => ({ x: p.x * 0.85 - 14, y: p.y * 0.85 - 38 }));
      drawPairing(parent, 0.52);
      this.strand(parent, m.sequence, 0.82);
    }

    if (r) {
      const negative = r.complement.map((_, i) => this.offset(points, points.length - 1 - i, 8.8));
      for (let i = 0; i < negative.length; i++) {
        const j = points.length - 1 - i;
        if (r.stage === 'complement')
          this.bridge(points[j], negative[i], 0.64, complement(m.sequence[j]) !== r.complement[i]);
      }
      this.strand(negative, r.complement, 0.96);
      if (r.stage === 'daughter') {
        const daughter = r.daughterPositions.map((position) => this.offset(points, position, 17.6));
        for (let i = 0; i < daughter.length; i++) {
          const j = negative.length - 1 - r.daughterPositions[i];
          if (Number.isInteger(j) && j >= 0 && j < negative.length)
            this.bridge(
              negative[j],
              daughter[i],
              0.65,
              complement(r.complement[j]) !== r.daughter[i],
            );
        }
        this.strand(daughter, r.daughter, 1);
      }
      const growing =
        r.stage === 'complement'
          ? negative
          : r.daughterPositions.map((position) => this.offset(points, position, 17.6));
      const end = growing.at(-1);
      if (end) this.glow(end.x, end.y, 13, 45, 0.17 + r.credit * 0.14);
    }
    c.globalAlpha = 1;
    c.restore();
    return { m, rail: points, scale };
  }

  private bridge(a: Point, b: Point, alpha: number, mismatch: boolean): void {
    const c = this.ctx;
    c.strokeStyle = mismatch ? `rgba(255,155,100,${alpha})` : `rgba(180,220,239,${alpha})`;
    c.lineWidth = mismatch ? 1.5 : 0.95;
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.stroke();
  }

  private strand(points: readonly Point[], sequence: readonly Base[], opacity: number): void {
    if (!points.length) return;
    const c = this.ctx;
    c.save();
    c.globalAlpha *= opacity;
    const trace = () => {
      c.beginPath();
      c.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length - 1; i++) {
        const a = points[i],
          b = points[i + 1];
        c.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
      }
      c.lineTo(points[points.length - 1].x, points[points.length - 1].y);
    };
    c.lineCap = 'round';
    c.lineJoin = 'round';
    trace();
    c.strokeStyle = 'rgba(5,8,22,.86)';
    c.lineWidth = 5.1;
    c.stroke();
    c.strokeStyle = 'rgba(101,121,172,.75)';
    c.lineWidth = 3.1;
    c.stroke();
    c.strokeStyle = 'rgba(218,228,249,.83)';
    c.lineWidth = 0.9;
    c.stroke();
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      c.drawImage(this.beads[sequence[i]], p.x - 4.6, p.y - 4.6, 9.2, 9.2);
    }
    // 5' and 3' termini of each actual backbone, emphasized without UI labels.
    const start = points[0],
      end = points.at(-1)!;
    c.fillStyle = 'rgba(238,247,255,.75)';
    c.beginPath();
    c.arc(start.x, start.y, 0.82, 0, TAU);
    c.fill();
    c.beginPath();
    c.arc(end.x, end.y, 0.82, 0, TAU);
    c.fill();
    c.restore();
  }
}
