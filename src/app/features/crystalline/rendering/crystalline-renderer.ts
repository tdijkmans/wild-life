import { LivingCanvas } from '../../../shared/world-experience/living-canvas';
import type { InteractiveWorld } from '../../../shared/world-experience/world-protocol';
import { CRYSTAL_COLUMNS, CRYSTAL_ROWS, CrystallineWorld } from '../domain/crystalline-world';
import { fragmentShader, vertexShader } from './crystalline-shaders';

const SIZE = CRYSTAL_COLUMNS * CRYSTAL_ROWS;
const TAU = Math.PI * 2;
const byte = (value: number): number => Math.round(Math.max(0, Math.min(1, value)) * 255);

interface CrystalGpu {
  readonly gl: WebGL2RenderingContext;
  readonly program: WebGLProgram;
  readonly fields: readonly WebGLTexture[];
  readonly time: WebGLUniformLocation | null;
}

function shader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const result = gl.createShader(type);
  if (!result) return null;
  gl.shaderSource(result, source);
  gl.compileShader(result);
  if (gl.getShaderParameter(result, gl.COMPILE_STATUS)) return result;
  gl.deleteShader(result);
  return null;
}

function setup(canvas: HTMLCanvasElement): CrystalGpu | null {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });
  if (!gl) return null;
  const vertex = shader(gl, gl.VERTEX_SHADER, vertexShader);
  const fragment = shader(gl, gl.FRAGMENT_SHADER, fragmentShader);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  const fields: WebGLTexture[] = [];
  for (const [index, name] of ['solidField', 'chemistry'].entries()) {
    const texture = gl.createTexture();
    if (!texture) return null;
    fields.push(texture);
    gl.activeTexture(gl.TEXTURE0 + index);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      CRYSTAL_COLUMNS,
      CRYSTAL_ROWS,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null,
    );
    gl.uniform1i(gl.getUniformLocation(program, name), index);
  }
  gl.uniform2f(gl.getUniformLocation(program, 'grid'), CRYSTAL_COLUMNS, CRYSTAL_ROWS);
  return { gl, program, fields, time: gl.getUniformLocation(program, 'time') };
}

/** The GPU only shades the two model fields. Canvas 2D remains usable without WebGL2. */
export class CrystallineRenderer extends LivingCanvas<CrystallineWorld> {
  private readonly surface = document.createElement('canvas');
  private readonly fallback = document.createElement('canvas');
  private readonly fallbackContext: CanvasRenderingContext2D;
  private gpu: CrystalGpu | null;
  private readonly crystalData = new Uint8Array(SIZE * 4);
  private readonly chemistryData = new Uint8Array(SIZE * 4);
  private readonly pixels: ImageData;
  private revision = -1;
  private needsPaint = true;

  constructor(canvas: HTMLCanvasElement, world: CrystallineWorld) {
    super(canvas, world);
    this.fallback.width = CRYSTAL_COLUMNS;
    this.fallback.height = CRYSTAL_ROWS;
    const context = this.fallback.getContext('2d');
    if (!context) throw new Error('Crystal field requires Canvas 2D');
    this.fallbackContext = context;
    this.pixels = context.createImageData(CRYSTAL_COLUMNS, CRYSTAL_ROWS);
    this.surface.width = 1200;
    this.surface.height = 720;
    this.gpu = setup(this.surface);
  }

  override setWorld(world: InteractiveWorld): void {
    super.setWorld(world);
    this.revision = -1;
  }

  override resize(): void {
    super.resize();
    this.needsPaint = true;
  }

  dispose(): void {
    if (this.gpu) {
      const { gl, program, fields } = this.gpu;
      for (const field of fields) gl.deleteTexture(field);
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      this.gpu = null;
    }
  }

  render(): void {
    if (this.gpu?.gl.isContextLost()) {
      this.gpu = null;
      this.revision = -1;
    }
    const changed = this.revision !== this.world.revision;
    if (!changed && !this.needsPaint) return;
    this.needsPaint = false;
    if (changed) {
      this.pack();
      this.revision = this.world.revision;
    }
    this.begin(220);
    if (this.gpu) {
      const { gl, program, fields, time } = this.gpu;
      gl.viewport(0, 0, this.surface.width, this.surface.height);
      gl.useProgram(program);
      if (changed) {
        for (const [index, field] of fields.entries()) {
          gl.activeTexture(gl.TEXTURE0 + index);
          gl.bindTexture(gl.TEXTURE_2D, field);
          gl.texSubImage2D(
            gl.TEXTURE_2D,
            0,
            0,
            0,
            CRYSTAL_COLUMNS,
            CRYSTAL_ROWS,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            index === 0 ? this.crystalData : this.chemistryData,
          );
        }
      }
      gl.uniform1f(time, this.world.time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.ctx.drawImage(this.surface, 0, 0, 1200, 720);
    } else {
      if (changed) this.drawFallback();
      this.ctx.imageSmoothingEnabled = true;
      this.ctx.drawImage(this.fallback, 0, 0, 1200, 720);
    }
  }

  private pack(): void {
    const { owner, relief, depositedAt, solute, temperature, impurities, grains } = this.world;
    for (let i = 0; i < SIZE; i++) {
      const at = i * 4;
      this.chemistryData[at] = byte(solute[i] / 2.4);
      this.chemistryData[at + 1] = byte((temperature[i] + 0.2) / 3);
      this.chemistryData[at + 2] = byte(impurities[i]);
      const grain = grains[owner[i] - 1];
      if (!grain) {
        this.crystalData.fill(0, at, at + 4);
        this.chemistryData[at + 3] = 0;
        continue;
      }
      const x = (i % CRYSTAL_COLUMNS) - grain.x;
      const y = Math.floor(i / CRYSTAL_COLUMNS) - grain.y;
      const span = TAU / grain.symmetry;
      const face = Math.round((Math.atan2(y, x) - grain.angle) / span) * span + grain.angle;
      this.crystalData[at] = 255;
      this.crystalData[at + 1] = byte(relief[i]);
      this.crystalData[at + 2] = byte((((face % TAU) + TAU) % TAU) / TAU);
      this.crystalData[at + 3] = byte((this.world.time * 12 - depositedAt[i]) / 220);
      this.chemistryData[at + 3] = byte(grain.hue);
    }
  }

  private drawFallback(): void {
    const pixels = this.pixels.data;
    const field = this.crystalData;
    for (let i = 0; i < SIZE; i++) {
      const at = 4 * i;
      const h = field[at + 1] / 255;
      const x = i % CRYSTAL_COLUMNS;
      const y = Math.floor(i / CRYSTAL_COLUMNS);
      const left = x > 0 ? field[at - 3] / 255 : 0;
      const above = y > 0 ? field[at - CRYSTAL_COLUMNS * 4 + 1] / 255 : 0;
      const light = Math.max(0, h - left + h - above);
      const hue = this.chemistryData[at + 3] / 255 + h * 0.7;
      const edge = Math.min(1, Math.abs(h - left) + Math.abs(h - above));
      const facet = 0.5 + 0.5 * Math.cos((field[at + 2] / 255) * TAU + 0.8);
      for (let channel = 0; channel < 3; channel++) {
        const spectral = 0.5 + 0.5 * Math.cos(TAU * (hue + channel / 3));
        pixels[at + channel] = field[at]
          ? Math.min(255, 13 + channel * 8 + spectral * (50 + facet * 70) + light * 66 + edge * 50)
          : 4 +
            channel * 5 +
            this.chemistryData[at] * 0.035 +
            (channel === 0 ? this.chemistryData[at + 1] * 0.07 : 0);
      }
      pixels[at + 3] = 255;
    }
    this.fallbackContext.putImageData(this.pixels, 0, 0);
  }
}
