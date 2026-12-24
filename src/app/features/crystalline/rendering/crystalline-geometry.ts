import {
  CRYSTAL_COLUMNS,
  CRYSTAL_ROWS,
  type CrystalGrain,
  type CrystallineWorld,
} from '../domain/crystalline-world';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Rib {
  readonly start: Point;
  readonly end: Point;
  readonly width: number;
  readonly primary: boolean;
  readonly tier: number;
}

export interface SurfaceMark {
  readonly point: Point;
  readonly angle: number;
  readonly relief: number;
  readonly band: boolean;
}

// Integer avalanche: neighboring cells must not generate correlated patterns.
export function opticalHash(i: number): number {
  let n = Math.imul(i ^ (i >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export interface CrystalProfile {
  readonly grain: CrystalGrain;
  readonly center: Point;
  readonly outlines: readonly Point[][];
  readonly facets: readonly Point[];
  readonly ribs: readonly Rib[];
  readonly radius: number;
  readonly area: number;
  readonly fresh: readonly Point[];
  readonly inclusions: readonly Point[];
  readonly surface: readonly SurfaceMark[];
}

const X = 1200 / CRYSTAL_COLUMNS;
const Y = 720 / CRYSTAL_ROWS;
const TAU = Math.PI * 2;
const CELL = 1200 / 192;

type Lattice = Pick<CrystallineWorld, 'owner' | 'grains' | 'depositedAt' | 'time' | 'relief'>;
interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}
interface Vertex extends Point {
  readonly key: number;
}

const distanceToSegment = (p: Point, a: Point, b: Point): number => {
  const x = b.x - a.x;
  const y = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1)));
  return Math.hypot(p.x - a.x - t * x, p.y - a.y - t * y);
};

function simplify(points: readonly Point[], tolerance: number): Point[] {
  if (points.length <= 2) return [...points];
  let far = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = distanceToSegment(points[i], points[0], points[points.length - 1]);
    if (d > far) {
      far = d;
      index = i;
    }
  }
  if (far <= tolerance) return [points[0], points[points.length - 1]];
  return [
    ...simplify(points.slice(0, index + 1), tolerance).slice(0, -1),
    ...simplify(points.slice(index), tolerance),
  ];
}

function area(points: readonly Point[]): number {
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    total += a.x * b.y - a.y * b.x;
  }
  return Math.abs(total * 0.5);
}

/**
 * March a locally filtered occupancy field, not the rectangular cells themselves.
 * Shared edge keys join the intersections into closed, sub-cell polygons; holes
 * and grain contacts therefore remain part of the silhouette.
 */
function contours(
  owner: Uint8Array,
  id: number,
  bounds: Bounds,
  minArea: number,
  tolerance: number,
): Point[][] {
  const occupied = (x: number, y: number): number =>
    x >= 0 &&
    x < CRYSTAL_COLUMNS &&
    y >= 0 &&
    y < CRYSTAL_ROWS &&
    owner[y * CRYSTAL_COLUMNS + x] === id
      ? 1
      : 0;
  const left = bounds.minX - 2;
  const top = bounds.minY - 2;
  const w = bounds.maxX - left + 3;
  const h = bounds.maxY - top + 3;
  const density = new Float32Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = i + left;
      const y = j + top;
      density[j * w + i] =
        occupied(x, y) * 0.52 +
        (occupied(x - 1, y) + occupied(x + 1, y) + occupied(x, y - 1) + occupied(x, y + 1)) * 0.09 +
        (occupied(x - 1, y - 1) +
          occupied(x + 1, y - 1) +
          occupied(x - 1, y + 1) +
          occupied(x + 1, y + 1)) *
          0.03;
    }
  }
  const threshold = 0.43;
  const vertices = new Map<number, Vertex>();
  const links = new Map<number, number[]>();
  const edgeVertex = (i: number, j: number, edge: number): number => {
    const horizontal = edge === 0 || edge === 2;
    const ex = i + Number(edge === 1);
    const ey = j + Number(edge === 2);
    const at = ey * w + ex;
    const key = at * 2 + Number(!horizontal);
    if (!vertices.has(key)) {
      const a = density[at];
      const b = density[at + (horizontal ? 1 : w)];
      const t = Math.max(0, Math.min(1, (threshold - a) / (b - a || 1)));
      vertices.set(key, {
        key,
        x: (ex + left + 0.5 + (horizontal ? t : 0)) * X,
        y: (ey + top + 0.5 + (horizontal ? 0 : t)) * Y,
      });
    }
    return key;
  };
  const connect = (a: number, b: number): void => {
    if (!links.has(a)) links.set(a, []);
    if (!links.has(b)) links.set(b, []);
    links.get(a)!.push(b);
    links.get(b)!.push(a);
  };
  for (let j = 0; j < h - 1; j++) {
    for (let i = 0; i < w - 1; i++) {
      const at = j * w + i;
      const values = [density[at], density[at + 1], density[at + w + 1], density[at + w]];
      const inside = values.map((value) => value >= threshold);
      const edges: number[] = [];
      for (let e = 0; e < 4; e++) if (inside[e] !== inside[(e + 1) % 4]) edges.push(e);
      if (edges.length === 2) connect(edgeVertex(i, j, edges[0]), edgeVertex(i, j, edges[1]));
      if (edges.length === 4) {
        const center = values.reduce((sum, value) => sum + value, 0) * 0.25 >= threshold;
        const pairs =
          center === inside[0]
            ? [
                [0, 1],
                [2, 3],
              ]
            : [
                [0, 3],
                [1, 2],
              ];
        for (const [a, b] of pairs) connect(edgeVertex(i, j, a), edgeVertex(i, j, b));
      }
    }
  }
  const visited = new Set<number>();
  const outlines: Point[][] = [];
  for (const first of links.keys()) {
    if (visited.has(first)) continue;
    const loop: Point[] = [];
    let previous = -1;
    let current = first;
    while (!visited.has(current)) {
      visited.add(current);
      loop.push(vertices.get(current)!);
      const next = links.get(current)?.find((key) => key !== previous);
      if (next === undefined) break;
      previous = current;
      current = next;
    }
    if (current !== first || loop.length < 3 || area(loop) < minArea) continue;
    // Keep straight crystal edges and significant pits, remove sampling stair steps.
    const mid = Math.floor(loop.length / 2);
    const simplified = [
      ...simplify(loop.slice(0, mid + 1), tolerance).slice(0, -1),
      ...simplify([...loop.slice(mid), loop[0]], tolerance).slice(0, -1),
    ];
    if (simplified.length >= 3) outlines.push(simplified);
    else outlines.push(loop);
  }
  return outlines;
}

function supportPolygon(center: Point, normals: Point[], supports: number[]): Point[] {
  return normals.map((a, i) => {
    const j = (i + 1) % normals.length;
    const b = normals[j];
    const u = Math.max(1.5, supports[i]) + 3;
    const v = Math.max(1.5, supports[j]) + 3;
    const determinant = a.x * b.y - a.y * b.x;
    return {
      x: center.x + (u * b.y - a.y * v) / determinant,
      y: center.y + (a.x * v - u * b.x) / determinant,
    };
  });
}

function extractRibs(grain: CrystalGrain, center: Point, cells: readonly number[]): Rib[] {
  interface Extent {
    min: number;
    max: number;
    count: number;
    origin: Point;
    direction: Point;
    primary: boolean;
    tier: number;
  }
  const extents = new Map<string, Extent>();
  const span = TAU / grain.symmetry;
  const spacing = (4.7 + grain.hue * 1.8) * CELL;
  const twigSpacing = (2.7 + grain.hue * 0.4) * CELL;
  for (const i of cells) {
    const x = ((i % CRYSTAL_COLUMNS) + 0.5) * X - center.x;
    const y = (Math.floor(i / CRYSTAL_COLUMNS) + 0.5) * Y - center.y;
    const rawArm = Math.round((Math.atan2(y, x) - grain.angle) / span);
    const arm = ((rawArm % grain.symmetry) + grain.symmetry) % grain.symmetry;
    const angle = grain.angle + arm * span;
    const direction = { x: Math.cos(angle), y: Math.sin(angle) };
    const normal = { x: -direction.y, y: direction.x };
    const along = x * direction.x + y * direction.y;
    const cross = x * normal.x + y * normal.y;
    const primary = Math.abs(cross) < 1.55 * CELL;
    const branchOffset = along - Math.abs(cross) * 0.58;
    const band = Math.max(0, Math.round(branchOffset / spacing));
    const side = Math.sign(cross) || 1;
    const twigIndex = Math.round(Math.abs(cross) / twigSpacing);
    const twigCross = twigIndex * twigSpacing;
    const tertiary =
      !primary &&
      twigIndex > 0 &&
      branchOffset - band * spacing > 0.85 * CELL &&
      Math.abs(Math.abs(cross) - twigCross) < 0.72 * CELL;
    const tier = primary ? 0 : tertiary ? 2 : 1;
    const key = primary
      ? String(arm)
      : arm + ':' + side + ':' + band + (tertiary ? ':' + twigIndex : '');
    const from = band * spacing + (tertiary ? twigCross * 0.58 : 0);
    const lateral = tertiary ? twigCross * side : 0;
    const origin = primary
      ? center
      : {
          x: center.x + direction.x * from + normal.x * lateral,
          y: center.y + direction.y * from + normal.y * lateral,
        };
    const axis =
      primary || tertiary
        ? direction
        : {
            x: (direction.x * 0.58 + normal.x * side) / Math.hypot(0.58, 1),
            y: (direction.y * 0.58 + normal.y * side) / Math.hypot(0.58, 1),
          };
    const d = (x + center.x - origin.x) * axis.x + (y + center.y - origin.y) * axis.y;
    let extent = extents.get(key);
    if (!extent) {
      extent = { min: d, max: d, count: 0, origin, direction: axis, primary, tier };
      extents.set(key, extent);
    }
    extent.min = Math.min(extent.min, d);
    extent.max = Math.max(extent.max, d);
    extent.count++;
  }
  return [...extents.values()]
    .filter((r) => r.count >= 2 && r.max - r.min > 2)
    .map((r) => {
      const from = Math.max(0, r.min - X / 2);
      const to = r.max + X / 2;
      return {
        start: { x: r.origin.x + r.direction.x * from, y: r.origin.y + r.direction.y * from },
        end: { x: r.origin.x + r.direction.x * to, y: r.origin.y + r.direction.y * to },
        width: Math.max(
          2.2,
          Math.min(
            r.primary ? 13 : r.tier === 2 ? 3.6 : 7,
            (r.count * X * Y) / Math.max(4, to - from) / 2,
          ),
        ),
        primary: r.primary,
        tier: r.tier,
      };
    })
    .sort((a, b) => b.tier - a.tier);
}

/** Rendering geometry is a pure, read-only view of the current occupied sites. */
export function crystalProfiles(world: Lattice): CrystalProfile[] {
  const cells: number[][] = world.grains.map(() => []);
  for (let i = 0; i < world.owner.length; i++) {
    if (world.owner[i]) cells[world.owner[i] - 1]?.push(i);
  }
  const result: CrystalProfile[] = [];
  for (const grain of world.grains) {
    const sites = cells[grain.id - 1];
    if (!sites?.length) continue;
    const center = { x: (grain.x + 0.5) * X, y: (grain.y + 0.5) * Y };
    const normals = Array.from({ length: grain.symmetry }, (_, i) => ({
      x: Math.cos(grain.angle + (i * TAU) / grain.symmetry),
      y: Math.sin(grain.angle + (i * TAU) / grain.symmetry),
    }));
    const supports = normals.map(() => -Infinity);
    const bounds = { minX: CRYSTAL_COLUMNS, maxX: -1, minY: CRYSTAL_ROWS, maxY: -1 };
    const fresh: Point[] = [];
    const inclusions: Point[] = [];
    const surface: SurfaceMark[] = [];
    let radius = 0;
    for (const i of sites) {
      const ix = i % CRYSTAL_COLUMNS;
      const iy = Math.floor(i / CRYSTAL_COLUMNS);
      const x = (ix + 0.5) * X - center.x;
      const y = (iy + 0.5) * Y - center.y;
      bounds.minX = Math.min(bounds.minX, ix);
      bounds.maxX = Math.max(bounds.maxX, ix);
      bounds.minY = Math.min(bounds.minY, iy);
      bounds.maxY = Math.max(bounds.maxY, iy);
      radius = Math.max(radius, Math.hypot(x, y));
      normals.forEach((normal, index) => {
        supports[index] = Math.max(supports[index], normal.x * x + normal.y * y);
      });
      // Sample actual locations, with stable hashing instead of render-time randomness.
      const hash = opticalHash(i + 11);
      const exposed =
        ix === 0 ||
        ix === CRYSTAL_COLUMNS - 1 ||
        iy === 0 ||
        iy === CRYSTAL_ROWS - 1 ||
        world.owner[i - 1] !== grain.id ||
        world.owner[i + 1] !== grain.id ||
        world.owner[i - CRYSTAL_COLUMNS] !== grain.id ||
        world.owner[i + CRYSTAL_COLUMNS] !== grain.id;
      if (
        exposed &&
        world.time * 12 - world.depositedAt[i] < 14 &&
        hash < 0.13 &&
        fresh.length < 95
      )
        fresh.push({ x: x + center.x, y: y + center.y });
      if (hash < 0.029 && !exposed && inclusions.length < 250)
        inclusions.push({ x: x + center.x, y: y + center.y });
      if (!exposed && hash < 0.24 && surface.length < 1400) {
        const period = 9;
        const ageBand = Math.floor(world.depositedAt[i] / period);
        const band = [i - 1, i + 1, i - CRYSTAL_COLUMNS, i + CRYSTAL_COLUMNS].some(
          (j) => Math.floor(world.depositedAt[j] / period) !== ageBand,
        );
        const face = Math.round((Math.atan2(y, x) - grain.angle) / (TAU / grain.symmetry));
        surface.push({
          point: {
            x: x + center.x + (opticalHash(i * 3 + 17) - 0.5) * X,
            y: y + center.y + (opticalHash(i * 3 + 18) - 0.5) * Y,
          },
          angle: grain.angle + (face * TAU) / grain.symmetry + Math.PI / 2,
          relief: world.relief[i],
          band,
        });
      }
    }
    const outlines = contours(
      world.owner,
      grain.id,
      bounds,
      sites.length > 10 ? X * Y * 1.7 : 0,
      grain.habit === 'dendritic' ? 1.65 : 3.2,
    );
    if (!outlines.length) continue;
    result.push({
      grain,
      center,
      outlines,
      facets: supportPolygon(center, normals, supports),
      ribs: grain.habit === 'dendritic' ? extractRibs(grain, center, sites) : [],
      radius: Math.max(3, radius),
      area: sites.length * X * Y,
      fresh,
      inclusions,
      surface,
    });
  }
  return result;
}
