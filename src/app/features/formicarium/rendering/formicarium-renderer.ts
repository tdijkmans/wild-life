import { SeededRandom } from '../../../shared/simulation/seeded-random';
import type {
  InteractiveWorld,
  WorldCanvasRenderer,
} from '../../../shared/world-experience/world-protocol';
import {
  type Chamber,
  type FoodPatch,
  FormicariumWorld,
  HEIGHT,
  SURFACE,
  tunnelPoint,
  WIDTH,
} from '../domain/formicarium-world';

const TAU = Math.PI * 2;
const GRAIN = 1.5;
const COLORS = ['#e7ab69', '#a8c0b9'];
const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));

function layer(w = WIDTH * GRAIN, h = HEIGHT * GRAIN): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  return c;
}

function worldContext(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')!;
  c.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
  return c;
}

/** Optical treatment is independent of the model stream and cached by seed. */
function soilPlate(seed: number) {
  const canvas = layer();
  const c = worldContext(canvas);
  const rng = new SeededRandom((seed ^ 0x7f39a1bd) >>> 0);
  const atmosphere = c.createLinearGradient(0, 0, WIDTH, SURFACE);
  atmosphere.addColorStop(0, '#14231f');
  atmosphere.addColorStop(0.47, '#212820');
  atmosphere.addColorStop(1, '#121c1b');
  c.fillStyle = atmosphere;
  c.fillRect(0, 0, WIDTH, SURFACE + 4);
  const light = c.createRadialGradient(WIDTH * 0.32, 0, 1, WIDTH * 0.32, 0, 500);
  light.addColorStop(0, '#a6a57336');
  light.addColorStop(1, '#a6a57300');
  c.fillStyle = light;
  c.fillRect(0, 0, WIDTH, SURFACE);
  for (let i = 0; i < 9800; i++) {
    c.fillStyle = i % 3 === 0 ? '#a4a37614' : '#07161225';
    c.fillRect(
      rng.range(0, WIDTH),
      rng.range(0, SURFACE),
      rng.range(0.5, 2.2),
      rng.range(0.5, 1.5),
    );
  }

  const strata = c.createLinearGradient(0, SURFACE, 0, HEIGHT);
  strata.addColorStop(0, '#48392b');
  strata.addColorStop(0.1, '#604734');
  strata.addColorStop(0.34, '#463426');
  strata.addColorStop(0.59, '#514033');
  strata.addColorStop(0.82, '#392d26');
  strata.addColorStop(1, '#282420');
  c.fillStyle = strata;
  c.fillRect(0, SURFACE, WIDTH, HEIGHT - SURFACE);

  // Broad irregular geological bands behind a finer mineral texture.
  for (let i = 0; i < 80; i++) {
    const y = rng.range(SURFACE, HEIGHT);
    const amplitude = rng.range(3, 25);
    c.beginPath();
    c.moveTo(-20, y);
    const phase = rng.range(0, TAU);
    for (let x = 0; x <= WIDTH + 40; x += 16) {
      c.lineTo(x, y + Math.sin(x * 0.005 + phase) * amplitude + Math.sin(x * 0.023 + phase) * 3);
    }
    c.strokeStyle = i % 2 ? '#0e0e0b12' : '#c08c5820';
    c.lineWidth = rng.range(0.8, 6);
    c.stroke();
  }
  for (let i = 0; i < 40500; i++) {
    const x = rng.range(0, WIDTH);
    const y = rng.range(SURFACE, HEIGHT);
    const size = rng.range(0.35, 1.7);
    c.fillStyle = ['#e2af6e26', '#17140f5a', '#8a694335', '#c19c7232', '#30271956'][i % 5];
    c.fillRect(x, y, size * rng.range(0.8, 2), size);
  }
  // Aggregate particles and mineral inclusions: every one has a small cast shadow and highlight.
  for (let i = 0; i < 1200; i++) {
    const x = rng.range(0, WIDTH);
    const y = rng.range(SURFACE + 4, HEIGHT);
    const r = rng.range(0.8, 5.2) ** 1.1;
    const theta = rng.range(0, TAU);
    c.save();
    c.translate(x, y);
    c.rotate(theta);
    c.fillStyle = '#100d0b59';
    c.beginPath();
    c.ellipse(1, 1.2, r * 1.3, r * 0.75, 0, 0, TAU);
    c.fill();
    c.fillStyle = ['#7c6347', '#745740', '#8f7657', '#55483b'][i % 4];
    c.globalAlpha = 0.38;
    c.beginPath();
    c.moveTo(-r, 0);
    c.lineTo(-r * 0.48, -r * 0.65);
    c.lineTo(r * 0.73, -r * 0.54);
    c.lineTo(r, r * 0.25);
    c.lineTo(r * 0.25, r * 0.7);
    c.closePath();
    c.fill();
    c.strokeStyle = '#c9ac7b80';
    c.lineWidth = 0.55;
    c.beginPath();
    c.moveTo(-r, 0);
    c.lineTo(-r * 0.48, -r * 0.65);
    c.lineTo(r * 0.73, -r * 0.54);
    c.stroke();
    c.restore();
  }

  // Fine, irregular rootlets descend from the litter layer.
  const root = (x: number, y: number, dx: number, length: number, width: number, depth: number) => {
    const endX = clamp(x + dx, 5, WIDTH - 5);
    const endY = Math.min(HEIGHT - 10, y + length);
    c.beginPath();
    c.moveTo(x, y);
    c.bezierCurveTo(
      x + dx * 0.3,
      y + length * 0.35,
      endX - dx * 0.3,
      endY - length * 0.3,
      endX,
      endY,
    );
    c.strokeStyle = '#211b13a0';
    c.lineWidth = width + 1.3;
    c.stroke();
    c.strokeStyle = '#a48a5b88';
    c.lineWidth = width;
    c.stroke();
    if (depth > 0) {
      const px = x + dx * 0.48;
      const py = y + length * 0.48;
      root(px, py, rng.range(-45, 45), length * 0.43, width * 0.55, depth - 1);
      root(endX, endY, rng.range(-32, 32), length * 0.57, width * 0.6, depth - 1);
    }
  };
  for (let i = 0; i < 20; i++)
    root(
      rng.range(0, WIDTH),
      SURFACE,
      rng.range(-55, 55),
      rng.range(38, 135),
      rng.range(0.9, 2.4),
      2,
    );

  // Crumbly cross-section edge, dried leaf litter and slender grass silhouettes.
  c.beginPath();
  c.moveTo(0, SURFACE + 3);
  for (let x = 0; x <= WIDTH; x += 4) c.lineTo(x, SURFACE + rng.range(-3, 5));
  c.strokeStyle = '#af8d536f';
  c.lineWidth = 3;
  c.stroke();
  for (let i = 0; i < 195; i++) {
    const x = rng.range(0, WIDTH);
    const y = rng.range(SURFACE - 9, SURFACE + 2);
    c.save();
    c.translate(x, y);
    c.rotate(rng.range(-0.8, 0.8));
    c.fillStyle = ['#956943', '#a88a50', '#564d2b', '#a2a06b', '#453c24'][i % 5];
    c.beginPath();
    c.ellipse(0, 0, rng.range(2, 9), rng.range(0.6, 2.3), 0, 0, TAU);
    c.fill();
    c.restore();
  }
  for (let i = 0; i < 25; i++) {
    const x = rng.range(0, WIDTH);
    for (let b = 0; b < 4; b++) {
      const h = rng.range(7, 37);
      const bend = rng.range(-15, 15);
      c.beginPath();
      c.moveTo(x + b * 1.2, SURFACE);
      c.quadraticCurveTo(x + bend * 0.18, SURFACE - h * 0.63, x + bend, SURFACE - h);
      c.strokeStyle = '#8c9a5d72';
      c.lineWidth = rng.range(0.7, 1.8);
      c.stroke();
    }
  }
  const shade = c.createRadialGradient(
    WIDTH / 2,
    HEIGHT * 0.43,
    220,
    WIDTH / 2,
    HEIGHT * 0.43,
    745,
  );
  shade.addColorStop(0, '#0b0c0b00');
  shade.addColorStop(1, '#0a0a09b0');
  c.fillStyle = shade;
  c.fillRect(0, 0, WIDTH, HEIGHT);
  return canvas;
}

function floorGrit(seed: number) {
  const canvas = layer();
  const c = worldContext(canvas);
  const rng = new SeededRandom((seed ^ 0x8c1f1a31) >>> 0);
  for (let i = 0; i < 12800; i++) {
    c.fillStyle = i % 3 === 0 ? '#bea17631' : '#120e0b40';
    c.fillRect(
      rng.range(0, WIDTH),
      rng.range(SURFACE, HEIGHT),
      rng.range(0.45, 1.4),
      rng.range(0.35, 1.3),
    );
  }
  return canvas;
}

/** A full ant silhouette, rendered once per color and gait phase at high resolution. */
function antSprite(colony: number, phase: number): HTMLCanvasElement {
  const canvas = layer(180, 122);
  const c = canvas.getContext('2d')!;
  c.translate(90, 61);
  c.scale(7, 7);
  const bright = colony === 0 ? '#de9a53' : '#a6c1b8';
  const medium = colony === 0 ? '#a45228' : '#526866';
  const dark = colony === 0 ? '#492319' : '#222d2c';
  const limb = colony === 0 ? '#be8148' : '#8baca1';
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.ellipse(0, 1, 8.4, 3.65, 0, 0, TAU);
  c.fillStyle = '#08090866';
  c.fill();

  for (const sign of [-1, 1]) {
    for (let leg = 0; leg < 3; leg++) {
      const base = 1.2 - leg * 1.6;
      const t = Math.sin((phase * TAU) / 4 + leg * Math.PI + (sign > 0 ? Math.PI : 0));
      const knee = base + (1 - leg) * 1.8 + t * 1.15;
      const end = knee + (1 - leg) * 2.6 + t * 1.3;
      c.beginPath();
      c.moveTo(base, sign * 0.7);
      c.lineTo(knee, sign * 3.3);
      c.lineTo(end, sign * (5.0 + t * 0.28));
      c.strokeStyle = '#211b15';
      c.lineWidth = 0.72;
      c.stroke();
      c.strokeStyle = limb;
      c.lineWidth = 0.36;
      c.stroke();
      c.fillStyle = bright;
      c.beginPath();
      c.arc(knee, sign * 3.3, 0.23, 0, TAU);
      c.fill();
    }
  }
  const segment = (x: number, rx: number, ry: number) => {
    const shade = c.createRadialGradient(x - rx * 0.3, -ry * 0.48, 0.2, x, 0, rx * 1.15);
    shade.addColorStop(0, bright);
    shade.addColorStop(0.37, medium);
    shade.addColorStop(1, dark);
    c.beginPath();
    c.ellipse(x, 0, rx, ry, 0, 0, TAU);
    c.fillStyle = shade;
    c.fill();
    c.strokeStyle = '#1a1814b0';
    c.lineWidth = 0.36;
    c.stroke();
    c.beginPath();
    c.ellipse(x - rx * 0.18, -ry * 0.38, rx * 0.58, ry * 0.24, -0.07, 0, Math.PI);
    c.strokeStyle = '#fff1c960';
    c.lineWidth = 0.24;
    c.stroke();
  };
  segment(-4.6, 3.1, 2.4);
  segment(-0.65, 1.65, 1.48);
  segment(2.4, 1.85, 1.68);
  for (const sign of [-1, 1]) {
    c.beginPath();
    c.moveTo(3.2, sign * 0.65);
    c.quadraticCurveTo(5.2, sign * 2.65, 7.6, sign * (2.5 + Math.sin(phase + sign) * 0.6));
    c.strokeStyle = limb;
    c.lineWidth = 0.37;
    c.stroke();
    c.fillStyle = '#171d19';
    c.beginPath();
    c.arc(3.1, sign * 1.18, 0.53, 0, TAU);
    c.fill();
    c.fillStyle = '#fff5cb99';
    c.beginPath();
    c.arc(3.19, sign * 1.32, 0.16, 0, TAU);
    c.fill();
  }
  return canvas;
}

function chamberPath(c: CanvasRenderingContext2D, node: Chamber, pad: number, offset: number) {
  const r = Math.max(1, node.radius + pad);
  c.beginPath();
  for (let i = 0; i <= 56; i++) {
    const angle = (i * TAU) / 56;
    const rough =
      1 +
      Math.sin(angle * 3 + node.phase) * 0.09 +
      Math.sin(angle * 5 - node.phase) * 0.045 +
      Math.sin(angle * 9 + node.phase * 2) * 0.025;
    const x = node.x + Math.cos(angle) * r * rough * (node.chamber ? 1.18 : 1);
    const y = node.y + offset + Math.sin(angle) * r * rough * (node.chamber ? 0.77 : 0.86);
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
  c.fill();
}

export class FormicariumRenderer implements WorldCanvasRenderer {
  private readonly c: CanvasRenderingContext2D;
  private plate: HTMLCanvasElement;
  private grit: HTMLCanvasElement;
  private readonly cavities = layer();
  private readonly cave = worldContext(this.cavities);
  private readonly sprites = [0, 1].map((id) => [0, 1, 2, 3].map((phase) => antSprite(id, phase)));
  private geometry = -1;
  private lastGeometryTime = -Infinity;
  private lastRevision = -1;
  private scale = 1;
  private ox = 0;
  private oy = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private world: FormicariumWorld,
  ) {
    this.c = canvas.getContext('2d', { alpha: false })!;
    this.plate = soilPlate(world.seed);
    this.grit = floorGrit(world.seed);
    this.resize();
  }

  setWorld(world: InteractiveWorld): void {
    this.world = world as FormicariumWorld;
    this.plate = soilPlate(world.seed);
    this.grit = floorGrit(world.seed);
    this.geometry = -1;
    this.lastRevision = -1;
  }

  resize(): void {
    const ratio = Math.min(window.devicePixelRatio || 1, 2.5);
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.max(1, Math.round(rect.width * ratio));
    this.canvas.height = Math.max(1, Math.round(rect.height * ratio));
    this.scale = Math.min(this.canvas.width / WIDTH, this.canvas.height / HEIGHT);
    this.ox = (this.canvas.width - WIDTH * this.scale) * 0.5;
    this.oy = (this.canvas.height - HEIGHT * this.scale) * 0.5;
    this.lastRevision = -1;
  }

  render(nowMs: number): void {
    const w = this.world;
    if (w.revision === this.lastRevision && this.geometry === w.architectureRevision) return;
    if (
      this.geometry !== w.architectureRevision &&
      (this.geometry < 0 || nowMs - this.lastGeometryTime > 85)
    ) {
      this.paintCavities();
      this.geometry = w.architectureRevision;
      this.lastGeometryTime = nowMs;
    }
    this.lastRevision = w.revision;
    const c = this.c;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#121713';
    c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    c.setTransform(this.scale, 0, 0, this.scale, this.ox, this.oy);
    c.save();
    c.beginPath();
    c.rect(0, 0, WIDTH, HEIGHT);
    c.clip();
    c.drawImage(this.plate, 0, 0, WIDTH, HEIGHT);
    c.drawImage(this.cavities, 0, 0, WIDTH, HEIGHT);
    this.paintSoilPatches();
    this.paintTrails();
    for (const food of w.food) this.paintFood(food);
    for (const colony of w.colonies) {
      const nursery = colony.nodes[1];
      // The stationary egg-laying queen and all brood are rendered from colony state.
      if (colony.workers.length || colony.brood.length) {
        this.paintAnt(colony.id, nursery.x - 6, nursery.y - 11, -0.3 + colony.id * 0.5, 2.3, 0, 0);
      }
      for (let i = 0; i < Math.min(42, Math.floor(colony.food / 6)); i++) {
        const angle = i * 2.399;
        const radius = Math.sqrt(i) * 2.15;
        const x = nursery.x + 14 + Math.cos(angle) * radius;
        const y = nursery.y + 13 + Math.sin(angle) * radius * 0.57;
        c.fillStyle = '#211c1299';
        c.beginPath();
        c.ellipse(x + 0.7, y + 0.7, 2.3, 1.3, angle, 0, TAU);
        c.fill();
        c.fillStyle = i % 3 === 0 ? '#9ea463' : '#a98550';
        c.beginPath();
        c.ellipse(x, y, 2.1, 1.2, angle, 0, TAU);
        c.fill();
      }
      for (const b of colony.brood) {
        const larva = b.age > 7 && b.age < 19;
        const pupa = b.age >= 19;
        c.save();
        c.translate(b.x, b.y + 5);
        c.rotate(b.id * 2.399);
        const rx = larva || pupa ? 2.9 : 1.7;
        const ry = larva ? 1.8 : 1.2;
        c.fillStyle = '#100f0a75';
        c.beginPath();
        c.ellipse(0.7, 0.8, rx + 0.5, ry + 0.4, 0, 0, TAU);
        c.fill();
        c.fillStyle = pupa ? '#c1a17a' : '#e5d6b3';
        c.beginPath();
        c.ellipse(0, 0, rx, ry, 0, 0, TAU);
        c.fill();
        c.fillStyle = '#fff2ceac';
        c.beginPath();
        c.ellipse(-0.55, -0.48, rx * 0.52, ry * 0.37, 0, 0, TAU);
        c.fill();
        if (larva) {
          c.strokeStyle = '#ab9872a0';
          c.lineWidth = 0.4;
          for (let i = -1; i < 2; i++) {
            c.beginPath();
            c.moveTo(i, -1.15);
            c.lineTo(i + 0.5, 1.2);
            c.stroke();
          }
        }
        c.restore();
      }
      for (const ant of colony.workers) {
        this.paintAnt(
          colony.id,
          ant.x,
          ant.y,
          ant.angle,
          ant.size,
          Math.floor(w.revision * 0.52 + ant.id) % 4,
          ant.soilLoad ? -1 : ant.carried,
        );
      }
      this.paintEntrance(colony.nodes[0], colony.id);
    }
    c.restore();
  }

  private paintCavities() {
    const c = this.cave;
    c.clearRect(0, 0, WIDTH, HEIGHT);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    // Multiple union passes keep overlapping chamber and tunnel joins seamless.
    const all = (pad: number, offset: number, color: string) => {
      c.fillStyle = color;
      c.strokeStyle = color;
      for (const colony of this.world.colonies) {
        for (const node of colony.nodes) {
          if (node.parent < 0 || node.progress < 0.008) continue;
          const parent = colony.nodes[node.parent];
          c.beginPath();
          c.moveTo(parent.x, parent.y + offset);
          const segments = Math.max(3, Math.ceil(node.progress * 14));
          for (let i = 1; i <= segments; i++) {
            const point = tunnelPoint(parent, node, (node.progress * i) / segments);
            c.lineTo(point.x, point.y + offset);
          }
          c.lineWidth = Math.max(2, node.width * 2 + pad * 2);
          c.stroke();
        }
      }
      for (const colony of this.world.colonies) {
        for (const node of colony.nodes) {
          if (node.progress >= 0.55 || node.parent < 0) {
            const point =
              node.progress < 1
                ? tunnelPoint(colony.nodes[node.parent], node, node.progress)
                : node;
            chamberPath(c, { ...node, x: point.x, y: point.y }, pad, offset);
          }
        }
      }
    };
    all(6, 3, '#201a15a0');
    all(4.3, -0.8, '#90704e');
    all(3.6, 1.2, '#73543a');
    all(1.7, 0.4, '#58402c');
    all(0.2, -0.6, '#1a1511');
    all(-1.5, 2.6, '#2c221b');
    all(-3.1, 2.2, '#30271f');

    // Cache the seeded mineral grain, then clip it to the evolving cavity silhouette.
    c.globalCompositeOperation = 'source-atop';
    c.drawImage(this.grit, 0, 0, WIDTH, HEIGHT);
    c.globalCompositeOperation = 'source-over';

    // Small spoil grains at the actual advancing excavation fronts.
    for (const colony of this.world.colonies) {
      for (const n of colony.nodes) {
        if (n.parent < 0 || n.progress >= 1 || n.progress < 0.02) continue;
        const point = tunnelPoint(colony.nodes[n.parent], n, n.progress);
        for (let i = 0; i < 14; i++) {
          const angle = i * 2.399 + n.phase;
          const size = 0.65 + (i % 4) * 0.22;
          const d = 3 + (i % 6) * 1.65;
          c.fillStyle = i % 2 ? '#c19a647a' : '#9a704d';
          c.beginPath();
          c.arc(point.x + Math.cos(angle) * d, point.y + Math.sin(angle) * d, size, 0, TAU);
          c.fill();
        }
      }
    }
  }

  private paintAnt(
    colony: number,
    x: number,
    y: number,
    angle: number,
    size: number,
    gait: number,
    carried: number,
  ) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    const length = 22 * size;
    const height = (length * 122) / 180;
    c.drawImage(this.sprites[colony][gait], -length / 2, -height / 2, length, height);
    if (carried !== 0) {
      c.fillStyle = '#1b2314a0';
      c.beginPath();
      c.ellipse(size * 6.8, 0.4, size * 3.2, size * 1.8, 0.2, 0, TAU);
      c.fill();
      c.fillStyle = carried < 0 ? '#b49770' : '#b2bd6d';
      c.beginPath();
      c.ellipse(size * 6.5, 0, size * 3, size * 1.45, 0.2, 0, TAU);
      c.fill();
      c.strokeStyle = carried < 0 ? '#e1c49a' : '#e2e4a5';
      c.lineWidth = 0.45;
      c.beginPath();
      c.moveTo(size * 4.4, -0.3);
      c.lineTo(size * 8.4, 0.3);
      c.stroke();
    }
    c.restore();
  }

  private paintEntrance(root: Chamber, colony: number) {
    const c = this.c;
    c.beginPath();
    c.ellipse(root.x, SURFACE - 1, 14, 5.3, 0, 0, TAU);
    c.strokeStyle = '#c5a06c80';
    c.lineWidth = 1.7;
    c.stroke();
    c.strokeStyle = COLORS[colony];
    c.globalAlpha = 0.48;
    c.beginPath();
    c.ellipse(root.x, SURFACE - 1, 9.5, 2, 0, Math.PI, TAU);
    c.stroke();
    c.globalAlpha = 1;
  }

  private paintFood(f: FoodPatch) {
    if (f.amount < 0.6) return;
    const c = this.c;
    const count = Math.ceil(f.amount / 4);
    for (let i = 0; i < count; i++) {
      const angle = i * 2.399 + f.phase;
      const radius = Math.sqrt(i) * 4.4;
      const x = f.x + Math.cos(angle) * radius;
      const y = f.y + Math.sin(angle) * radius * 0.72;
      c.save();
      c.translate(x, y);
      c.rotate(angle * 0.8);
      const s = 3 + (i % 5) * 0.6;
      c.fillStyle = '#111a0ec0';
      c.beginPath();
      c.ellipse(0.8, 1.2, s + 0.5, s * 0.65, 0, 0, TAU);
      c.fill();
      c.fillStyle = ['#9ca15a', '#bcc379', '#707e47', '#d2bc75'][i % 4];
      c.beginPath();
      c.moveTo(-s, 0);
      c.quadraticCurveTo(0, -s * 1.1, s, 0);
      c.quadraticCurveTo(0, s, -s, 0);
      c.fill();
      c.strokeStyle = '#e3d99e90';
      c.lineWidth = 0.55;
      c.beginPath();
      c.moveTo(-s, 0);
      c.lineTo(s, 0);
      c.stroke();
      c.restore();
    }
  }

  private paintTrails() {
    const c = this.c;
    for (const colony of this.world.colonies) {
      c.fillStyle = COLORS[colony.id];
      for (let i = 0; i < colony.trail.length; i++) {
        const strength = colony.trail[i];
        if (strength < 0.62) continue;
        c.globalAlpha = Math.min(0.23, strength * 0.047);
        c.beginPath();
        c.ellipse(
          (((i % 120) + 0.5) * WIDTH) / 120,
          ((Math.floor(i / 120) + 0.5) * SURFACE) / 16,
          4.6,
          2.5,
          0,
          0,
          TAU,
        );
        c.fill();
      }
    }
    c.globalAlpha = 1;
  }

  private paintSoilPatches() {
    const c = this.c;
    for (const patch of this.world.soil) {
      const tint = c.createRadialGradient(patch.x, patch.y, 0, patch.x, patch.y, patch.radius);
      tint.addColorStop(0, patch.type === 'moisture' ? '#409d9b40' : '#0a090897');
      tint.addColorStop(1, '#00000000');
      c.globalAlpha = patch.strength;
      c.fillStyle = tint;
      c.fillRect(
        patch.x - patch.radius,
        patch.y - patch.radius,
        patch.radius * 2,
        patch.radius * 2,
      );
    }
    c.globalAlpha = 1;
  }
}
