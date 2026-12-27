import type { RnaFold } from '../domain/rna-sequence';
import type { Point } from '../domain/rna-world';

interface Element {
  first: number;
  last: number;
}

function elements(partners: readonly number[], left: number, right: number): Element[] {
  const result: Element[] = [];
  for (let i = left; i <= right; i++) {
    const last = partners[i] > i && partners[i] <= right ? partners[i] : i;
    result.push({ first: i, last });
    i = last;
  }
  return result;
}

/** Lay out actual nested stems and bulges as open hairpin loops.
 * Pure presentation: no change to the sequence, pairs, or model kinetics.
 */
export function foldedLayout(fold: RnaFold): Point[] {
  const p = fold.partners;
  const positions = Array.from({ length: p.length }, () => ({ x: 0, y: 0 }));
  const place = (i: number, origin: Point, angle: number, along: number, lateral = 0) => {
    positions[i] = {
      x: origin.x + Math.cos(angle) * along - Math.sin(angle) * lateral,
      y: origin.y + Math.sin(angle) * along + Math.cos(angle) * lateral,
    };
  };
  function stem(i: number, j: number, origin: Point, angle: number): void {
    let count = 0;
    while (i < j && p[i] === j) {
      place(i++, origin, angle, count * 6.7, 5.2);
      place(j--, origin, angle, count * 6.7, -5.2);
      count++;
    }
    const inside = elements(p, i, j);
    if (!inside.length) return;
    const radius = Math.max(9, (inside.length + 1) * 2.9);
    const center = {
      x: origin.x + Math.cos(angle) * ((count - 1) * 6.7 + radius * 0.86),
      y: origin.y + Math.sin(angle) * ((count - 1) * 6.7 + radius * 0.86),
    };
    for (let k = 0; k < inside.length; k++) {
      const entry = inside[k];
      const theta = angle + 2.4 - (4.8 * (k + 1)) / (inside.length + 1);
      const at = { x: center.x + Math.cos(theta) * radius, y: center.y + Math.sin(theta) * radius };
      if (entry.first === entry.last) positions[entry.first] = at;
      else stem(entry.first, entry.last, at, theta);
    }
  }
  const roots = elements(p, 0, p.length - 1);
  let cursor = 0;
  for (const [i, e] of roots.entries()) {
    if (e.first === e.last) {
      positions[e.first] = { x: cursor, y: Math.sin(i * 0.83) * 6 };
      cursor += 6.7;
    } else {
      const span = 15 + Math.sqrt(e.last - e.first) * 3.9;
      cursor += span * 0.47;
      stem(e.first, e.last, { x: cursor, y: 0 }, -Math.PI / 2 + Math.sin(i * 2.2) * 0.45);
      cursor += span * 0.53;
    }
  }
  const xs = positions.map((point) => point.x);
  const ys = positions.map((point) => point.y);
  const mx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const my = (Math.min(...ys) + Math.max(...ys)) / 2;
  const dimension = Math.max(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys),
    1,
  );
  const scale = Math.min(1.24, 114 / dimension);
  return positions.map(({ x, y }) => ({ x: (x - mx) * scale, y: (y - my) * scale }));
}
