import { LivingCanvas } from '../../../shared/world-experience/living-canvas';
import type { InteractiveWorld } from '../../../shared/world-experience/world-protocol';
import { CRYSTAL_COLUMNS, CRYSTAL_ROWS, CrystallineWorld } from '../domain/crystalline-world';
import {
  crystalProfiles,
  opticalHash,
  type CrystalProfile,
  type Point,
  type Rib,
} from './crystalline-geometry';

const TAU = Math.PI * 2;
const mix = (a: Point, b: Point, t: number): Point => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});
const color = (h: number, s: number, l: number, a = 1): string =>
  `hsla(${h},${s}%,${Math.max(0, Math.min(100, l))}%,${a})`;
const hash = opticalHash;
const hueOf = ({ grain }: CrystalProfile): number =>
  grain.habit === 'dendritic'
    ? 182 + grain.hue * 28
    : grain.habit === 'hopper'
      ? 245 + grain.hue * 19
      : grain.hue < 0.5
        ? 187 + grain.hue * 56
        : 27 + (grain.hue - 0.5) * 24;

function polygon(points: readonly Point[]): Path2D {
  const path = new Path2D();
  if (points.length) {
    path.moveTo(points[0].x, points[0].y);
    for (const p of points.slice(1)) path.lineTo(p.x, p.y);
    path.closePath();
  }
  return path;
}

function silhouette(p: CrystalProfile): Path2D {
  const path = new Path2D();
  for (const outline of p.outlines) path.addPath(polygon(outline));
  return path;
}

/**
 * Native-resolution optical reconstruction of the occupied lattice. Geometry is
 * cached per model revision; all facets and highlights are vector paths, not
 * magnified pixels. Nothing in this layer modifies the growth simulation.
 */
export class CrystallineRenderer extends LivingCanvas<CrystallineWorld> {
  private revision = -1;
  private needsPaint = true;
  private profiles: CrystalProfile[] = [];

  override setWorld(world: InteractiveWorld): void {
    super.setWorld(world);
    this.revision = -1;
  }

  override resize(): void {
    super.resize();
    this.needsPaint = true;
  }

  render(): void {
    if (this.revision !== this.world.revision) {
      this.profiles = crystalProfiles(this.world);
      this.revision = this.world.revision;
      this.needsPaint = true;
    }
    if (!this.needsPaint) return;
    this.needsPaint = false;
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#050a13';
    c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const scale = Math.min(this.canvas.width / 1200, this.canvas.height / 720);
    c.setTransform(
      scale,
      0,
      0,
      scale,
      (this.canvas.width - 1200 * scale) / 2,
      (this.canvas.height - 720 * scale) / 2,
    );
    this.background();
    this.ctx.lineJoin = 'round';
    this.ctx.lineCap = 'round';
    for (const profile of this.profiles) this.castShadow(profile);
    for (const profile of this.profiles) this.crystal(profile);
  }

  private background(): void {
    const c = this.ctx;
    const field = c.createLinearGradient(130, 0, 1000, 720);
    field.addColorStop(0, '#111e2a');
    field.addColorStop(0.42, '#070e18');
    field.addColorStop(1, '#020509');
    c.fillStyle = field;
    c.fillRect(0, 0, 1200, 720);
    // Diffuse transmitted illumination: sampled chemistry, never a competing grid.
    for (const p of this.profiles) {
      const hue = hueOf(p);
      const r = Math.min(350, p.radius * 1.65 + 56);
      const g = c.createRadialGradient(p.center.x, p.center.y, 0, p.center.x, p.center.y, r);
      g.addColorStop(0, color(hue, 75, 43, 0.12));
      g.addColorStop(0.48, color(hue, 62, 32, 0.055));
      g.addColorStop(1, color(hue, 65, 24, 0));
      c.fillStyle = g;
      c.fillRect(p.center.x - r, p.center.y - r, r * 2, r * 2);
    }
    // Batch the suspended particles by optical density instead of issuing
    // thousands of tiny draw calls on every chemistry update.
    const dust = Array.from({ length: 12 }, () => new Path2D());
    for (let i = 0; i < 1550; i++) {
      const x = hash(i * 5 + 7) * 1200;
      const y = hash(i * 5 + 8) * 720;
      const cell =
        Math.min(CRYSTAL_ROWS - 1, Math.floor((y / 720) * CRYSTAL_ROWS)) * CRYSTAL_COLUMNS +
        Math.min(CRYSTAL_COLUMNS - 1, Math.floor((x / 1200) * CRYSTAL_COLUMNS));
      const concentration = Math.min(1, this.world.solute[cell] / 1.8);
      const r = 0.26 + Math.pow(hash(i * 5 + 9), 4) * 1.85;
      const impurity = Math.min(2, Math.floor(this.world.impurities[cell] * 3));
      const density = Math.min(3, Math.floor(concentration * hash(i * 5 + 10) * 4));
      const path = dust[impurity * 4 + density];
      path.moveTo(x + r, y);
      path.arc(x, y, r, 0, TAU);
    }
    for (let i = 0; i < dust.length; i++) {
      c.fillStyle = color(200 + Math.floor(i / 4) * 42, 35, 75, 0.03 + (i % 4) * 0.047);
      c.fill(dust[i]);
    }
    const vignette = c.createRadialGradient(590, 335, 130, 590, 335, 725);
    vignette.addColorStop(0, '#00000000');
    vignette.addColorStop(0.6, '#00000010');
    vignette.addColorStop(1, '#000000b5');
    c.fillStyle = vignette;
    c.fillRect(0, 0, 1200, 720);
  }

  private castShadow(p: CrystalProfile): void {
    const c = this.ctx;
    const path = silhouette(p);
    // Layered translucent occlusion avoids an expensive large-canvas blur and
    // keeps the mineral suspended in the bath rather than looking like a cutout.
    c.save();
    const depth = p.grain.habit === 'dendritic' ? 0.48 : 1;
    for (let i = 3; i > 0; i--) {
      c.translate(depth * 0.9, depth * 1.4);
      c.fillStyle = i === 1 ? '#00030b65' : '#00030b39';
      c.fill(path, 'evenodd');
    }
    c.restore();
  }

  private crystal(p: CrystalProfile): void {
    const c = this.ctx;
    const hue = hueOf(p);
    const path = silhouette(p);

    c.save();
    c.clip(path, 'evenodd');
    const g = c.createLinearGradient(
      p.center.x - p.radius,
      p.center.y - p.radius,
      p.center.x + p.radius,
      p.center.y + p.radius,
    );
    g.addColorStop(0, color(hue - 18, 75, 35));
    g.addColorStop(0.42, color(hue, 68, 16));
    g.addColorStop(0.75, color(hue + 24, 69, 26));
    g.addColorStop(1, color(hue, 70, 9));
    c.fillStyle = g;
    c.fill(path, 'evenodd');

    if (p.radius > 4) {
      if (p.grain.habit === 'faceted') this.faceted(p, hue);
      else if (p.grain.habit === 'hopper') this.hopper(p, hue);
      else this.dendritic(p, hue);
      this.microstructure(p, hue);
      this.inclusions(p, hue);
    }
    // A very fine, nonuniform rim plus a darker internal bevel. The silhouette
    // remains the deposited material, including dissolution and hollow regions.
    const edge = c.createLinearGradient(
      p.center.x - p.radius,
      p.center.y - p.radius,
      p.center.x + p.radius,
      p.center.y + p.radius,
    );
    edge.addColorStop(0, color(hue - 13, 65, 97, 0.93));
    edge.addColorStop(0.25, color(hue, 82, 78, 0.75));
    edge.addColorStop(0.53, color(hue + 19, 62, 40, 0.38));
    edge.addColorStop(0.79, color(hue + 43, 75, 80, 0.72));
    edge.addColorStop(1, color(hue, 75, 91, 0.78));
    c.strokeStyle = '#000a1499';
    c.lineWidth = 3.4;
    c.stroke(path);
    c.strokeStyle = edge;
    c.lineWidth = 1.55;
    c.stroke(path);
    c.restore();

    // Depositing cells give tiny, localized specular points, never a general haze.
    for (let i = 0; i < p.fresh.length; i++) {
      const q = p.fresh[i];
      c.fillStyle = color(hue - 7, 70, 91, 0.45 + hash(i + p.grain.id) * 0.45);
      c.beginPath();
      c.arc(q.x, q.y, 0.45 + hash(i * 3 + 19) * 0.65, 0, TAU);
      c.fill();
    }
  }

  private fill(points: readonly Point[], style: string | CanvasGradient): void {
    this.ctx.fillStyle = style;
    this.ctx.fill(polygon(points));
  }

  private line(a: Point, b: Point, style: string | CanvasGradient, width = 0.7): void {
    const c = this.ctx;
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.strokeStyle = style;
    c.lineWidth = width;
    c.stroke();
  }

  private ring(p: CrystalProfile, scale: number, ox = 0, oy = 0): Point[] {
    return p.facets.map((q) => ({
      x: p.center.x + (q.x - p.center.x) * scale + ox,
      y: p.center.y + (q.y - p.center.y) * scale + oy,
    }));
  }

  private edgeLight(a: Point, b: Point): number {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    return (1 + (0.68 * dy - 0.73 * dx) / (Math.hypot(dx, dy) || 1)) * 0.5;
  }

  private bevel(outer: readonly Point[], inner: readonly Point[], hue: number, depth = 1): void {
    const c = this.ctx;
    for (let i = 0; i < outer.length; i++) {
      const j = (i + 1) % outer.length;
      const a = outer[i],
        b = outer[j],
        d = inner[i],
        e = inner[j];
      const m = mix(a, b, 0.5);
      const n = mix(d, e, 0.5);
      const light = this.edgeLight(a, b);
      const h = hue + (light - 0.5) * 37 + (i % 2) * 7;
      const gradient = c.createLinearGradient(m.x, m.y, n.x, n.y);
      gradient.addColorStop(0, color(h, 56, 23 + light * 48));
      gradient.addColorStop(0.07, color(h - 12, 46, 47 + light * 49));
      gradient.addColorStop(0.22, color(h, 56, 18 + light * 44));
      gradient.addColorStop(0.73, color(h + 14, 59, 9 + light * 29));
      gradient.addColorStop(0.95, color(h + 18, 55, 24 + light * 44));
      gradient.addColorStop(1, color(h, 70, 11 + light * 20));
      this.fill([a, b, e, d], gradient);
      const width = Math.hypot(m.x - n.x, m.y - n.y);
      const lines = Math.min(22, Math.floor(width / 3.8));
      for (let k = 1; k < lines; k++) {
        const t = k / lines;
        const alpha = (k % 5 === 0 ? 0.3 : 0.09) * depth;
        this.line(
          mix(a, d, t),
          mix(b, e, t),
          color(h - 8, 53, 89, alpha),
          k % 5 === 0 ? 0.9 : 0.42,
        );
        if (k % 5 === 0) {
          this.line(mix(a, d, t + 0.035), mix(b, e, t + 0.035), color(h, 66, 5, 0.39), 0.7);
        }
      }
      this.line(a, d, color(h, 46, 93, 0.22 + 0.54 * light), 0.75);
      this.line(d, e, color(h - 11, 77, 95, 0.24 + 0.45 * light), 0.9);
      this.line(a, b, color(h, 73, 91, 0.48 + 0.38 * light), 0.9);
      if (light > 0.68) {
        this.line(mix(a, b, 0.12), mix(a, b, 0.43), '#efffffdf', 1.25);
      }
    }
  }

  private faceted(p: CrystalProfile, hue: number): void {
    const c = this.ctx;
    const table = this.ring(p, 0.66, -p.radius * 0.1, -p.radius * 0.12);
    this.bevel(p.facets, table, hue);
    const apex = { x: p.center.x - p.radius * 0.18, y: p.center.y - p.radius * 0.24 };
    // A subdued, asymmetrically lit table with internal prism reflections.
    for (let i = 0; i < table.length; i++) {
      const a = table[i],
        b = table[(i + 1) % table.length];
      const midpoint = mix(a, b, 0.5);
      const light = this.edgeLight(a, b);
      const h = hue + light * 20 - 10;
      const gradient = c.createLinearGradient(apex.x, apex.y, midpoint.x, midpoint.y);
      gradient.addColorStop(0, color(h + 8, 50, 27 + 22 * light));
      gradient.addColorStop(0.45, color(h, 48, 14 + 29 * light));
      gradient.addColorStop(0.74, color(h - 15, 52, 18 + 34 * light));
      gradient.addColorStop(0.94, color(h + 5, 51, 35 + 25 * light));
      gradient.addColorStop(1, color(h + 15, 58, 12 + 19 * light));
      this.fill([apex, a, b], gradient);
      this.line(apex, a, color(h - 15, 50, 88, 0.17 + light * 0.22), 0.7);
    }

    c.save();
    c.clip(polygon(table));
    const reflection = c.createLinearGradient(
      p.center.x - p.radius,
      p.center.y - p.radius,
      p.center.x + p.radius,
      p.center.y + p.radius,
    );
    reflection.addColorStop(0, '#f4ffff00');
    reflection.addColorStop(0.31, '#ebffff00');
    reflection.addColorStop(0.36, '#efffff10');
    reflection.addColorStop(0.405, '#efffff6b');
    reflection.addColorStop(0.425, '#eaffff0f');
    reflection.addColorStop(0.55, '#f4ffff00');
    reflection.addColorStop(0.69, color(hue + 45, 80, 82, 0.14));
    reflection.addColorStop(0.73, '#f4ffff00');
    reflection.addColorStop(1, '#ffffff00');
    c.fillStyle = reflection;
    c.fill(polygon(table));
    // Fine growth zoning, clipped to the actual facets and varied asymmetrically.
    const count = Math.min(18, Math.floor(p.radius / 4));
    for (let k = 2; k < count; k++) {
      const t = k / count;
      const band = table.map((v) => mix(apex, v, t));
      c.strokeStyle = color(hue + 8, 55, 85, k % 4 === 0 ? 0.19 : 0.075);
      c.lineWidth = k % 4 === 0 ? 0.75 : 0.4;
      c.stroke(polygon(band));
    }
    c.restore();
    for (let i = 0; i < table.length; i++) {
      const a = table[i],
        b = table[(i + 1) % table.length];
      if (this.edgeLight(a, b) > 0.53) this.line(a, b, color(hue, 70, 94, 0.68), 1.05);
    }
  }

  private hopper(p: CrystalProfile, hue: number): void {
    const c = this.ctx;
    const levels = Math.max(2, Math.min(9, Math.floor(p.radius / 12)));
    let outer = p.facets;
    for (let k = 0; k < levels; k++) {
      const t = (k + 1) / (levels + 0.7);
      const lip = this.ring(
        p,
        1 - t * 0.79 + 0.075 / levels,
        p.radius * t * 0.12,
        p.radius * t * 0.17,
      );
      const inset = this.ring(p, 1 - t * 0.87, p.radius * t * 0.12, p.radius * t * 0.17);
      this.bevel(outer, lip, hue + 18 * Math.sin(k * 1.1), 0.7);
      for (let i = 0; i < lip.length; i++) {
        const j = (i + 1) % lip.length;
        const a = lip[i],
          b = lip[j],
          d = inset[i],
          e = inset[j];
        const m = mix(a, b, 0.5),
          n = mix(d, e, 0.5);
        const light = 1 - this.edgeLight(a, b);
        const h = hue + Math.sin(k * 1.15 + i) * 24;
        const g = c.createLinearGradient(m.x, m.y, n.x, n.y);
        g.addColorStop(0, color(h, 65, 10 + 12 * light));
        g.addColorStop(0.3, color(h + 16, 75, 15 + 23 * light));
        g.addColorStop(0.86, color(h - 27, 73, 26 + 38 * light));
        g.addColorStop(1, color(h - 14, 65, 69 + 20 * light));
        this.fill([a, b, e, d], g);
        this.line(d, e, color(h - 15, 55, 94, 0.46 + light * 0.36), 0.8);
      }
      outer = inset;
    }
    this.fill(outer, color(hue + 16, 65, 7));
    c.strokeStyle = color(hue - 29, 68, 86, 0.48);
    c.lineWidth = 0.8;
    c.stroke(polygon(outer));
  }

  private dendritic(p: CrystalProfile, hue: number): void {
    for (const rib of p.ribs) this.prism(rib, hue);
    // Central nucleus joins the crystallographic axes, but remains small.
    const seed = this.ring(p, Math.min(0.18, 8 / p.radius));
    const center = p.center;
    for (let i = 0; i < seed.length; i++) {
      const a = seed[i],
        b = seed[(i + 1) % seed.length];
      this.fill([a, b, center], color(hue - 10, 64, 34 + this.edgeLight(a, b) * 41));
      this.line(a, center, color(hue, 53, 97, 0.64), 0.75);
    }
  }

  private prism(rib: Rib, hue: number): void {
    const c = this.ctx;
    const { start, end } = rib;
    const dx = end.x - start.x,
      dy = end.y - start.y;
    const length = Math.hypot(dx, dy);
    if (length < 2) return;
    const n = { x: -dy / length, y: dx / length };
    const width = rib.width;
    const move = (p: Point, w: number): Point => ({ x: p.x + n.x * w, y: p.y + n.y * w });
    const shoulder = mix(start, end, Math.max(0.6, 1 - width / length));
    const base = mix(start, end, Math.min(0.15, width / length));
    const a = move(base, width * 0.8),
      b = move(shoulder, width * 0.45);
    const d = move(base, -width),
      e = move(shoulder, -width * 0.57);
    const ridge = move(base, -width * 0.17);
    const tip = move(shoulder, -width * 0.11);
    const light = this.edgeLight(start, end);
    const g = c.createLinearGradient(a.x, a.y, d.x, d.y);
    g.addColorStop(0, color(hue + 15, 74, 16 + 32 * light));
    g.addColorStop(0.28, color(hue - 12, 70, 42 + 36 * light));
    g.addColorStop(0.49, color(hue - 8, 66, 76 + 20 * light));
    g.addColorStop(0.54, color(hue + 8, 72, 29 + 22 * (1 - light)));
    g.addColorStop(1, color(hue + 30, 65, 17 + 24 * (1 - light)));
    this.fill([start, a, b, end, e, d], g);
    this.line(ridge, tip, color(hue, 65, 98, 0.67), rib.primary ? 1.15 : 0.72);
    this.line(tip, end, color(hue, 58, 97, 0.63), 0.65);
    this.line(a, b, color(hue - 10, 56, 88, 0.39 + 0.45 * light), 0.65);
    this.line(d, e, color(hue + 11, 66, 56, 0.54), 0.56);
    const steps = Math.min(28, Math.floor(length / 5.2));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const mid = mix(ridge, tip, t);
      this.line(
        mix(a, b, Math.max(0, t - 0.07)),
        mid,
        color(hue - 10, 45, 96, i % 4 === 0 ? 0.39 : 0.16),
        0.5,
      );
      this.line(mid, mix(d, e, Math.max(0, t - 0.07)), color(hue + 15, 64, 89, 0.13), 0.5);
    }
  }

  private microstructure(p: CrystalProfile, hue: number): void {
    // Mineral microstructure follows model-derived age discontinuities and
    // relief, with fine deterministic variation inside the actual material.
    const c = this.ctx;
    for (let i = 0; i < p.surface.length; i++) {
      const m = p.surface[i];
      const chance = hash(
        Math.round(m.point.x * 17) + Math.round(m.point.y * 47) * 127 + p.grain.id * 1237,
      );
      const h = hue + (chance - 0.5) * 22;
      const length = m.band ? 3.4 + chance * 8.5 : 0.6 + chance * 2.2;
      const x = Math.cos(m.angle) * length * 0.5;
      const y = Math.sin(m.angle) * length * 0.5;
      if (m.band) {
        this.line(
          { x: m.point.x - x, y: m.point.y - y },
          { x: m.point.x + x, y: m.point.y + y },
          color(h - 10, 52, 94, 0.055 + m.relief * 0.19),
          0.46,
        );
        if (chance > 0.7) {
          this.line(
            { x: m.point.x - x + 0.6, y: m.point.y - y + 0.8 },
            { x: m.point.x + x + 0.6, y: m.point.y + y + 0.8 },
            color(h, 42, 4, 0.23),
            0.55,
          );
        }
      } else {
        c.fillStyle = color(h, 39, chance > 0.5 ? 90 : 5, 0.04 + chance * 0.11);
        c.beginPath();
        c.ellipse(m.point.x, m.point.y, length * 0.45, 0.34 + chance * 0.25, m.angle, 0, TAU);
        c.fill();
      }
    }
  }

  private inclusions(p: CrystalProfile, hue: number): void {
    const c = this.ctx;
    for (let i = 0; i < p.inclusions.length; i++) {
      const q = p.inclusions[i];
      const chance = hash(Math.round(q.x * 17) + Math.round(q.y * 47) * 127 + p.grain.id);
      const r = 0.35 + Math.pow(chance, 3) * 2.1;
      c.beginPath();
      c.arc(q.x, q.y, r, 0, TAU);
      c.fillStyle = color(hue + 18, 74, 8, 0.24);
      c.fill();
      c.strokeStyle = color(hue - 12, 49, 91, 0.2 + chance * 0.23);
      c.lineWidth = 0.5;
      c.stroke();
    }
  }
}
