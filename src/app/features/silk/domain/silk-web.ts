import { clamp } from '../../../shared/simulation/living-world';
import type { SeededRandom } from '../../../shared/simulation/seeded-random';

export interface Point {
  x: number;
  y: number;
}

export interface SilkGenes {
  /** Territory radius, capture spiral spacing and silk reinforcement, all normalized. */
  span: number;
  mesh: number;
  strength: number;
}

export type StrandKind = 'anchor' | 'frame' | 'radial' | 'spiral';

export interface Strand {
  readonly a: Point;
  readonly b: Point;
  readonly kind: StrandKind;
  readonly length: number;
  /** Fraction physically laid from a towards b. */
  built: number;
  /** A broken strand is no longer able to intercept prey. */
  integrity: number;
  hitAt: number;
}

export interface SilkWeb {
  readonly hub: Point;
  readonly radius: number;
  readonly rx: number;
  readonly ry: number;
  readonly genes: SilkGenes;
  readonly strands: Strand[];
  readonly buckets: Map<number, Strand[]>;
  readonly anchors: Point[];
  readonly totalLength: number;
}

const TILE = 32;
const CELL_COLUMNS = 64;
const TAU = Math.PI * 2;

export const webRadius = (genes: SilkGenes) => 83 + genes.span * 79;

export const interpolate = (a: Point, b: Point, t: number): Point => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

export function inheritGenes(parent: SilkGenes, random: SeededRandom): SilkGenes {
  const mutate = (trait: number) => clamp(trait + random.range(-0.15, 0.15));
  return {
    span: mutate(parent.span),
    mesh: mutate(parent.mesh),
    strength: mutate(parent.strength),
  };
}

/** A free sector of stretched frame silk, asymmetric radii, then one continuous capture spiral.
 * The same segments are used for rendering, material costs, maintenance and swept collision.
 */
export function createWeb(hub: Point, genes: SilkGenes, random: SeededRandom): SilkWeb {
  const radius = webRadius(genes);
  const rx = radius * random.range(0.94, 1.15);
  const ry = radius * random.range(0.78, 1.04);
  const rotation = random.range(0, TAU);
  const count = 18 + Math.round(genes.mesh * 15);
  const turns = 7 + Math.round(genes.mesh * 10);
  const phase = random.range(0, TAU);
  const rim: Point[] = [];
  const anchors: Point[] = [];
  const strands: Strand[] = [];
  const buckets = new Map<number, Strand[]>();
  let totalLength = 0;
  const add = (a: Point, b: Point, kind: StrandKind) => {
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const strand: Strand = { a, b, kind, length, built: 0, integrity: 1, hitAt: -100 };
    strands.push(strand);
    totalLength += length;
    if (kind !== 'spiral') return;
    // Small fixed spatial buckets keep interception proportional to local silk density.
    for (
      let y = Math.floor(Math.min(a.y, b.y) / TILE);
      y <= Math.floor(Math.max(a.y, b.y) / TILE);
      y++
    ) {
      for (
        let x = Math.floor(Math.min(a.x, b.x) / TILE);
        x <= Math.floor(Math.max(a.x, b.x) / TILE);
        x++
      ) {
        const key = y * CELL_COLUMNS + x;
        let bucket = buckets.get(key);
        if (!bucket) buckets.set(key, (bucket = []));
        bucket.push(strand);
      }
    }
  };
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * TAU + (random.range(-0.26, 0.26) * TAU) / count;
    const r = 0.88 + 0.1 * Math.sin(angle * 2 + phase) + random.range(-0.075, 0.075);
    const x = Math.cos(angle) * rx * r;
    const y = Math.sin(angle) * ry * r;
    rim.push({
      x: hub.x + x * Math.cos(rotation) - y * Math.sin(rotation),
      y: hub.y + x * Math.sin(rotation) + y * Math.cos(rotation),
    });
  }

  // Distinct load-bearing anchors extend irregularly away from the sticky spiral.
  for (let i = 0; i < count; i += Math.max(2, Math.floor(count / 7))) {
    const end = rim[i];
    const factor = random.range(1.13, 1.34);
    const support = interpolate(hub, end, factor);
    anchors.push(support);
    add(support, end, 'anchor');
  }
  for (let i = 0; i < count; i++) add(rim[i], rim[(i + 1) % count], 'frame');
  for (let i = 0; i < count; i++) {
    // Alternating direction gives the builder a visible route between rim and hub.
    if (i % 2 === 0) add(rim[i], hub, 'radial');
    else add(hub, rim[i], 'radial');
  }
  // Orb webs have an open hub and a variable-width capture spiral, not closed graphic rings.
  let previous = interpolate(hub, rim[0], 0.13);
  for (let i = 1; i <= count * turns; i++) {
    const fraction = i / (count * turns);
    const index = i % count;
    const r = 0.13 + 0.79 * Math.pow(fraction, 0.93 + 0.16 * genes.mesh);
    const next = interpolate(hub, rim[index], r);
    add(previous, next, 'spiral');
    previous = next;
  }
  return { hub, radius, rx, ry, genes, strands, buckets, anchors, totalLength };
}

/** Intersection of the moving insect's path with the *laid* part of a live sticky strand.
 * Non-sticky frame/radial strands do not capture. Returns the earliest contact along the sweep.
 */
export function firstContact(
  web: SilkWeb,
  from: Point,
  to: Point,
): { strand: Strand; t: number } | undefined {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  let closest: { strand: Strand; t: number } | undefined;
  for (
    let y = Math.floor(Math.min(from.y, to.y) / TILE);
    y <= Math.floor(Math.max(from.y, to.y) / TILE);
    y++
  ) {
    for (
      let x = Math.floor(Math.min(from.x, to.x) / TILE);
      x <= Math.floor(Math.max(from.x, to.x) / TILE);
      x++
    ) {
      for (const strand of web.buckets.get(y * CELL_COLUMNS + x) ?? []) {
        if (strand.built < 0.12 || strand.integrity < 0.25) continue;
        const sx = (strand.b.x - strand.a.x) * strand.built;
        const sy = (strand.b.y - strand.a.y) * strand.built;
        const determinant = dx * sy - dy * sx;
        if (Math.abs(determinant) < 1e-8) continue;
        const ax = strand.a.x - from.x;
        const ay = strand.a.y - from.y;
        const t = (ax * sy - ay * sx) / determinant;
        const u = (ax * dy - ay * dx) / determinant;
        if (t > 0 && t <= 1 && u >= 0 && u <= 1 && (!closest || t < closest.t))
          closest = { strand, t };
      }
    }
  }
  return closest;
}

export function webIntegrity(web: SilkWeb): number {
  let silk = 0;
  for (const strand of web.strands) silk += strand.length * strand.built * strand.integrity;
  return silk / web.totalLength;
}
