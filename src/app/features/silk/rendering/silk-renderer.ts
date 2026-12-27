import { SeededRandom } from '../../../shared/simulation/seeded-random';
import { LivingCanvas } from '../../../shared/world-experience/living-canvas';
import type { InteractiveWorld } from '../../../shared/world-experience/world-protocol';
import { interpolate, type Point, type SilkWeb, type Strand } from '../domain/silk-web';
import type { Insect, SilkWorld, Spider } from '../domain/silk-world';

const TAU = Math.PI * 2;
const W = 1200;
const H = 720;

/** No biological updates: an oblique, backlit macro view of actual model strands.
 * The atmospheric plate is cached; fine silk and anatomically articulated animals
 * are drawn at display resolution, without screen-wide additive blur.
 */
export class SilkRenderer extends LivingCanvas<SilkWorld> {
  private plate = document.createElement('canvas');

  constructor(canvas: HTMLCanvasElement, world: SilkWorld) {
    super(canvas, world);
    this.paintPlate();
  }

  override setWorld(world: InteractiveWorld): void {
    super.setWorld(world);
    this.paintPlate();
  }

  private paintPlate(): void {
    const plate = this.plate;
    plate.width = W * 2;
    plate.height = H * 2;
    const c = plate.getContext('2d')!;
    c.scale(2, 2);
    const rand = new SeededRandom((this.world.seed ^ 0x31f15a74) >>> 0);
    c.fillStyle = '#070d13';
    c.fillRect(0, 0, W, H);
    const wash = (x: number, y: number, radius: number, color: string) => {
      const g = c.createRadialGradient(x, y, 0, x, y, radius);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    };
    wash(340, 250, 550, '#172d32');
    wash(920, 420, 470, '#15242b');
    wash(760, 70, 430, '#222a32');
    wash(140, 690, 500, '#182821');
    // Defocused foliage, photographed at night in the abstract. Larger silhouettes
    // are kept at the edges so individual filament cores remain the brightest lines.
    for (let i = 0; i < 53; i++) {
      const x = rand.range(-100, W + 100);
      const y = rand.next() < 0.52 ? rand.range(-45, 98) : rand.range(635, 790);
      const radius = rand.range(25, 115);
      wash(x, y, radius, i % 4 === 0 ? 'rgba(68,93,76,.13)' : 'rgba(2,8,11,.42)');
    }
    for (let i = 0; i < 32; i++) {
      const x = rand.range(0, W);
      const y = rand.range(0, H);
      const radius = rand.range(7, 42);
      wash(x, y, radius, 'rgba(133,167,151,.055)');
    }
    // Continuous, low-contrast film grain (not foreground particles).
    for (let i = 0; i < 18500; i++) {
      const light = rand.next() > 0.53;
      c.fillStyle = light ? 'rgba(206,226,217,.025)' : 'rgba(0,0,0,.045)';
      c.fillRect(rand.range(0, W), rand.range(0, H), rand.range(0.35, 1.2), rand.range(0.35, 1.2));
    }
    const vignette = c.createRadialGradient(600, 345, 160, 600, 345, 690);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(0.75, 'rgba(3,8,13,.13)');
    vignette.addColorStop(1, 'rgba(2,5,9,.84)');
    c.fillStyle = vignette;
    c.fillRect(0, 0, W, H);
    // Keep portrait aspect-fit margins continuous with the habitat, rather than a hard letterbox.
    const vertical = c.createLinearGradient(0, 0, 0, H);
    vertical.addColorStop(0, '#070d13');
    vertical.addColorStop(0.055, 'rgba(7,13,19,0)');
    vertical.addColorStop(0.945, 'rgba(7,13,19,0)');
    vertical.addColorStop(1, '#070d13');
    c.fillStyle = vertical;
    c.fillRect(0, 0, W, H);
    const horizontal = c.createLinearGradient(0, 0, W, 0);
    horizontal.addColorStop(0, '#070d13');
    horizontal.addColorStop(0.035, 'rgba(7,13,19,0)');
    horizontal.addColorStop(0.965, 'rgba(7,13,19,0)');
    horizontal.addColorStop(1, '#070d13');
    c.fillStyle = horizontal;
    c.fillRect(0, 0, W, H);
  }

  render(): void {
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#070d13';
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

    const w = this.world;
    for (const field of w.fields) {
      const life = Math.min(1, field.life / 3);
      this.glow(
        field.x,
        field.y,
        field.radius,
        field.kind === 'blossom' ? 43 : field.kind === 'dew' ? 184 : 207,
        0.075 * life,
      );
    }
    for (const relic of w.relics) {
      const elapsed = w.time - relic.start;
      this.drawWeb(relic.web, (1 - elapsed / 16) * 0.52, false);
    }
    for (const spider of w.spiders) this.drawAnchors(spider.web);
    for (const spider of w.spiders) this.drawWeb(spider.web, 1, true);
    for (const insect of w.insects) this.drawInsect(insect);
    for (const spider of w.spiders) {
      if (spider.broodAt !== undefined) this.drawBrood(spider);
      this.drawSpider(spider);
    }
    for (const event of w.events) {
      const elapsed = w.time - event.time;
      if (elapsed < 1.1) {
        const hue = event.kind === 'capture' ? 43 : event.kind === 'hatch' ? 163 : 190;
        this.glow(event.x, event.y, 13 + elapsed * 13, hue, 0.22 * (1 - elapsed / 1.1));
      }
    }
    c.restore();
  }

  private trace(strand: Strand): void {
    const c = this.ctx;
    c.moveTo(strand.a.x, strand.a.y);
    // Failing thread is a faint broken end, not a fully visible trapping line.
    const end = interpolate(
      strand.a,
      strand.b,
      strand.built * (strand.integrity < 0.25 ? 0.34 : 1),
    );
    c.lineTo(end.x, end.y);
  }

  private drawWeb(web: SilkWeb, opacity: number, active: boolean): void {
    const c = this.ctx;
    const fade = Math.max(0, opacity);
    if (fade <= 0) return;
    const { hub, radius, genes, strands } = web;
    const hue = 197 - genes.strength * 18 - genes.span * 123;
    c.save();
    c.globalAlpha = fade;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    // Dark offset gives dense silk dimensionality without adding bloom to the entire orb.
    c.strokeStyle = 'rgba(1,6,9,.36)';
    c.lineWidth = 1.65;
    c.beginPath();
    for (const s of strands) if (s.built > 0.01 && s.integrity >= 0.25) this.trace(s);
    c.stroke();

    const gradient = (alpha: number, structure: boolean) => {
      const g = c.createLinearGradient(
        hub.x - radius,
        hub.y - radius * 0.8,
        hub.x + radius,
        hub.y + radius * 0.8,
      );
      g.addColorStop(0, `hsla(${hue + 10},16%,57%,${alpha * 0.56})`);
      g.addColorStop(0.32, `hsla(${hue + 6},24%,88%,${alpha})`);
      g.addColorStop(0.63, `hsla(${hue - 3},23%,73%,${alpha * 0.88})`);
      g.addColorStop(1, `hsla(${hue - 12},20%,49%,${alpha * (structure ? 0.87 : 0.57)})`);
      return g;
    };

    // Batch by actual strand quality: a torn or worn area loses contrast.
    for (const structural of [true, false]) {
      for (let quality = 0; quality < 4; quality++) {
        c.beginPath();
        for (const s of strands) {
          if (s.built <= 0.01 || (s.kind !== 'spiral') !== structural) continue;
          const q = Math.min(3, Math.floor(s.integrity * 4));
          if (q === quality) this.trace(s);
        }
        const alpha = [0.15, 0.37, 0.64, 0.86][quality];
        c.strokeStyle = gradient(alpha, structural);
        c.lineWidth = structural ? 0.7 + genes.strength * 0.33 : 0.47 + genes.strength * 0.24;
        c.stroke();
      }
    }
    // Minute glints sit on the model's real silk. Deposits grow under the Dew tool.
    const dew = Math.min(1, this.world.fieldAt('dew', hub.x, hub.y));
    for (let i = 0; i < strands.length; i++) {
      const s = strands[i];
      if (s.built < 0.98 || s.integrity < 0.4) continue;
      let hash =
        (Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(Math.round(hub.x * 17), 0x85ebca6b)) >>> 0;
      hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d) >>> 0;
      const fraction = (hash % 997) / 997;
      if (s.kind === 'spiral' && s.length > 3 && fraction < 0.39 + dew * 0.32) {
        const p = interpolate(s.a, s.b, 0.1 + ((hash >>> 12) % 80) / 100);
        const large = fraction < 0.075;
        const r = (large ? 1.05 + ((hash >>> 20) % 5) * 0.16 : 0.38 + fraction * 0.95) + dew * 0.85;
        if (large) {
          this.glow(p.x, p.y, r * 4, hue + 8, 0.14);
          const bead = c.createRadialGradient(p.x - r * 0.42, p.y - r * 0.46, 0, p.x, p.y, r);
          bead.addColorStop(0, 'rgba(255,255,245,.97)');
          bead.addColorStop(0.35, `hsla(${hue + 10},22%,83%,.91)`);
          bead.addColorStop(0.75, `hsla(${hue + 5},24%,57%,.70)`);
          bead.addColorStop(1, 'rgba(228,245,238,.36)');
          c.fillStyle = bead;
        } else {
          c.fillStyle = `hsla(${hue + 9},28%,88%,${0.38 + s.integrity * 0.39})`;
        }
        c.beginPath();
        c.ellipse(p.x, p.y, r, r * 0.86, 0, 0, TAU);
        c.fill();
      }
      const elapsed = this.world.time - s.hitAt;
      if (active && elapsed < 0.9) {
        c.strokeStyle = `rgba(249,218,156,${(1 - elapsed / 0.9) * 0.95})`;
        c.lineWidth = 1.45;
        c.beginPath();
        this.trace(s);
        c.stroke();
      }
    }
    c.restore();
  }

  private drawAnchors(web: SilkWeb): void {
    const c = this.ctx;
    for (let i = 0; i < web.anchors.length; i++) {
      if (web.strands[i].built < 0.01) continue;
      const p = web.anchors[i];
      const angle = Math.atan2(p.y - web.hub.y, p.x - web.hub.x);
      const side = i % 2 ? 1 : -1;
      c.save();
      c.translate(p.x, p.y);
      c.rotate(angle);
      // A tiny fragment of out-of-focus vegetation connects the tension point to its habitat.
      c.strokeStyle = 'rgba(17,29,25,.86)';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(-2, -2);
      c.bezierCurveTo(8, side * -7, 16, side * 8, 34, side * 13);
      c.stroke();
      c.strokeStyle = 'rgba(104,127,99,.29)';
      c.lineWidth = 0.85;
      c.beginPath();
      c.moveTo(-2, -2.7);
      c.bezierCurveTo(8, side * -7.7, 16, side * 7.3, 34, side * 12.3);
      c.stroke();
      if (i % 3 === 0) {
        c.fillStyle = 'rgba(40,61,44,.44)';
        c.beginPath();
        c.moveTo(14, side * 3);
        c.quadraticCurveTo(20, side * -9, 29, side * -4);
        c.quadraticCurveTo(27, side * 3, 14, side * 3);
        c.fill();
        c.strokeStyle = 'rgba(117,141,106,.17)';
        c.lineWidth = 0.6;
        c.beginPath();
        c.moveTo(14, side * 3);
        c.lineTo(27, side * -3);
        c.stroke();
      }
      c.fillStyle = 'rgba(201,215,193,.63)';
      c.beginPath();
      c.arc(0, 0, 0.8, 0, TAU);
      c.fill();
      c.restore();
    }
  }

  private drawInsect(insect: Insect): void {
    const c = this.ctx;
    const time = this.world.time;
    const trapped = insect.trapped !== undefined;
    const s = insect.size;
    const wing = 0.65 + 0.35 * Math.sin(time * (trapped ? 38 : 54) + insect.id);
    c.save();
    c.translate(insect.x, insect.y);
    c.rotate(insect.heading);
    c.scale(s, s);
    if (trapped) this.glow(0, 0, 12, 42, 0.26);
    else this.glow(-2, 0, 7, 50 + insect.color * 45, 0.08);
    for (const side of [-1, 1]) {
      c.fillStyle = trapped ? 'rgba(241,201,133,.48)' : 'rgba(190,219,206,.38)';
      c.strokeStyle = 'rgba(217,235,222,.41)';
      c.lineWidth = 0.5;
      c.beginPath();
      c.moveTo(0.5, 0);
      c.bezierCurveTo(1, side * 4 * wing, -2.7, side * 5.2 * wing, -4.1, side * 2.2 * wing);
      c.quadraticCurveTo(-3.1, side * 0.6, 0.5, 0);
      c.fill();
      c.stroke();
    }
    c.fillStyle = `hsl(${39 + insect.color * 44},53%,63%)`;
    c.beginPath();
    c.ellipse(-0.9, 0, 2.5, 1.15, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#e3dcaf';
    c.beginPath();
    c.arc(1.7, 0, 0.92, 0, TAU);
    c.fill();
    c.restore();
  }

  private drawBrood(spider: Spider): void {
    const c = this.ctx;
    const { x, y } = spider.web.hub;
    c.save();
    c.translate(x + 5, y - 9);
    this.glow(0, 0, 13, 47, 0.13);
    const g = c.createRadialGradient(-2, -2, 0, 0, 0, 6);
    g.addColorStop(0, '#f4e3b2');
    g.addColorStop(0.58, '#ad9670');
    g.addColorStop(1, '#5d5547');
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(0, 0, 5.3, 6.3, 0.4, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(247,237,210,.43)';
    c.lineWidth = 0.6;
    for (let i = -3; i <= 3; i += 2) {
      c.beginPath();
      c.moveTo(-4, i);
      c.quadraticCurveTo(0, i - 3, 4, i + 1);
      c.stroke();
    }
    c.restore();
  }

  private drawSpider(spider: Spider): void {
    const c = this.ctx;
    const size = 0.81 + spider.genes.span * 0.45;
    const moving = spider.action !== 'rest';
    const hue = 48 - spider.genes.strength * 14;
    c.save();
    c.translate(spider.x, spider.y);
    c.rotate(spider.heading);
    c.scale(size, size);
    // Eight jointed legs: femur, raised knee, tibia and tapered tarsus.
    const legs: Point[][] = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const stride = moving ? Math.sin(this.world.time * 17 + i * Math.PI + side * 0.8) * 2.6 : 0;
        const root = { x: 2.5 - i * 1.9, y: side * 1.8 };
        const knee = {
          x: 7.3 - i * 5.1 + stride,
          y: side * (6.6 + Math.sin((i / 3) * Math.PI) * 2.4),
        };
        const ankle = {
          x: 12.5 - i * 8.3 + stride * 0.65,
          y: side * (9.5 + Math.sin((i / 3) * Math.PI) * 4.9),
        };
        const toe = {
          x: 14.5 - i * 9.2 - stride * 0.55,
          y: side * (11.4 + Math.sin((i / 3) * Math.PI) * 4.8),
        };
        legs.push([root, knee, ankle, toe]);
      }
    }
    for (const leg of legs) {
      c.strokeStyle = '#17201e';
      c.lineWidth = 2.35;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(leg[0].x + 0.5, leg[0].y + 0.6);
      for (const p of leg.slice(1)) c.lineTo(p.x + 0.5, p.y + 0.6);
      c.stroke();
      c.strokeStyle = `hsl(${hue},32%,65%)`;
      c.lineWidth = 1.03;
      c.beginPath();
      c.moveTo(leg[0].x, leg[0].y);
      c.lineTo(leg[1].x, leg[1].y);
      c.lineTo(leg[2].x, leg[2].y);
      c.stroke();
      c.strokeStyle = '#b7b29a';
      c.lineWidth = 0.63;
      c.beginPath();
      c.moveTo(leg[2].x, leg[2].y);
      c.lineTo(leg[3].x, leg[3].y);
      c.stroke();
      c.fillStyle = '#d1bc8a';
      c.beginPath();
      c.arc(leg[1].x, leg[1].y, 0.65, 0, TAU);
      c.fill();
    }
    // Raised abdomen, cephalothorax, dorsal markings and tiny eye highlights.
    const abdomen = c.createRadialGradient(-5.4, -2.1, 0.2, -4.4, 0, 7);
    abdomen.addColorStop(0, `hsl(${hue},39%,66%)`);
    abdomen.addColorStop(0.46, `hsl(${hue - 3},38%,40%)`);
    abdomen.addColorStop(1, '#242620');
    c.fillStyle = '#101a19';
    c.beginPath();
    c.ellipse(-4.3, 0.9, 6.35, 4.5, 0, 0, TAU);
    c.fill();
    c.fillStyle = abdomen;
    c.beginPath();
    c.ellipse(-4.5, 0, 6.1, 4.1, 0, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(234,216,169,.7)';
    c.lineWidth = 0.53;
    c.beginPath();
    c.moveTo(-8.1, -1.65);
    c.quadraticCurveTo(-5.5, -3.2, -2.3, -1.65);
    c.stroke();
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(-7.6 + i * 1.7, -1.3);
      c.lineTo(-6.8 + i * 1.7, 0);
      c.lineTo(-7.6 + i * 1.7, 1.3);
      c.stroke();
    }
    const thorax = c.createRadialGradient(2, -1.3, 0, 2.8, 0, 4.1);
    thorax.addColorStop(0, '#cab68c');
    thorax.addColorStop(0.6, '#70614c');
    thorax.addColorStop(1, '#292924');
    c.fillStyle = thorax;
    c.beginPath();
    c.ellipse(2.5, 0, 3.8, 2.85, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#141b1a';
    for (const side of [-1, 1]) {
      c.beginPath();
      c.arc(4.55, side * 1.05, 0.82, 0, TAU);
      c.fill();
      c.fillStyle = '#ebdfb6';
      c.fillRect(4.55, side * 1.05 - 0.35, 0.45, 0.45);
      c.fillStyle = '#141b1a';
    }
    c.restore();
  }
}
