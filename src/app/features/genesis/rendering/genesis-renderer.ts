import type {
  InteractiveWorld,
  WorldCanvasRenderer,
} from '../../../shared/world-experience/world-protocol';
import {
  GENESIS_CELLS,
  GENESIS_COLUMNS,
  GENESIS_HEIGHT,
  GENESIS_ROWS,
  GENESIS_WIDTH,
  GenesisWorld,
} from '../domain/genesis-world';
import { cellFragment, cellVertex, fieldFragment, fieldVertex } from './genesis-shaders';

interface Optics {
  readonly gl: WebGL2RenderingContext;
  readonly fieldProgram: WebGLProgram;
  readonly cellProgram: WebGLProgram;
  readonly texture: WebGLTexture;
  readonly cellBuffer: WebGLBuffer;
  readonly vao: WebGLVertexArrayObject;
  readonly scale: WebGLUniformLocation | null;
}

function program(
  gl: WebGL2RenderingContext,
  vertex: string,
  fragment: string,
): WebGLProgram | null {
  const result = gl.createProgram();
  if (!result) return null;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(result);
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      gl.deleteProgram(result);
      return null;
    }
    gl.attachShader(result, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(result);
  if (!gl.getProgramParameter(result, gl.LINK_STATUS)) {
    gl.deleteProgram(result);
    return null;
  }
  return result;
}

function optics(surface: HTMLCanvasElement): Optics | null {
  const gl = surface.getContext('webgl2', {
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;
  const fieldProgram = program(gl, fieldVertex, fieldFragment);
  const cellProgram = program(gl, cellVertex, cellFragment);
  const texture = gl.createTexture();
  const cellBuffer = gl.createBuffer();
  const vao = gl.createVertexArray();
  if (!fieldProgram || !cellProgram || !texture || !cellBuffer || !vao) {
    if (fieldProgram) gl.deleteProgram(fieldProgram);
    if (cellProgram) gl.deleteProgram(cellProgram);
    if (texture) gl.deleteTexture(texture);
    if (cellBuffer) gl.deleteBuffer(cellBuffer);
    if (vao) gl.deleteVertexArray(vao);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return null;
  }
  gl.useProgram(fieldProgram);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    GENESIS_COLUMNS,
    GENESIS_ROWS,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null,
  );
  gl.uniform1i(gl.getUniformLocation(fieldProgram, 'field'), 0);
  gl.uniform2f(gl.getUniformLocation(fieldProgram, 'grid'), GENESIS_COLUMNS, GENESIS_ROWS);
  gl.useProgram(cellProgram);
  gl.uniform2f(gl.getUniformLocation(cellProgram, 'worldSize'), GENESIS_WIDTH, GENESIS_HEIGHT);
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, cellBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, GENESIS_CELLS * 7 * 4, gl.DYNAMIC_DRAW);
  for (const [location, count, offset] of [
    [0, 2, 0],
    [1, 2, 8],
    [2, 3, 16],
  ]) {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, count, gl.FLOAT, false, 28, offset);
  }
  gl.bindVertexArray(null);
  return {
    gl,
    fieldProgram,
    cellProgram,
    texture,
    cellBuffer,
    vao,
    scale: gl.getUniformLocation(cellProgram, 'scale'),
  };
}

const byte = (value: number): number => Math.round(Math.max(0, Math.min(1, value)) * 255);

/** Native-resolution fluorescence microscopy, with an independent Canvas fallback.
 * The visible canvas never owns a GPU context, allowing context loss to fall back
 * to the same live cells without resetting or changing the world. */
export class GenesisRenderer implements WorldCanvasRenderer {
  private readonly context: CanvasRenderingContext2D;
  private readonly surface = document.createElement('canvas');
  private readonly fieldSurface = document.createElement('canvas');
  private readonly fieldContext: CanvasRenderingContext2D;
  private readonly image: ImageData;
  private sprites?: HTMLCanvasElement;
  private readonly pixels = new Uint8Array(GENESIS_COLUMNS * GENESIS_ROWS * 4);
  private readonly vertices = new Float32Array(GENESIS_CELLS * 7);
  private gpu: Optics | null;
  private revision = -1;
  private dirty = true;
  private scale = 1;
  private offsetX = 0;
  private offsetY = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private world: GenesisWorld,
  ) {
    const context = canvas.getContext('2d', { alpha: false });
    const fieldContext = this.fieldSurface.getContext('2d');
    if (!context || !fieldContext) throw new Error('Genesis requires Canvas 2D');
    this.context = context;
    this.fieldContext = fieldContext;
    this.fieldSurface.width = GENESIS_COLUMNS;
    this.fieldSurface.height = GENESIS_ROWS;
    this.image = fieldContext.createImageData(GENESIS_COLUMNS, GENESIS_ROWS);
    try {
      this.gpu = optics(this.surface);
    } catch {
      this.gpu = null;
    }
  }

  resize(): void {
    const bounds = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.round(bounds.width * dpr));
    this.canvas.height = Math.max(1, Math.round(bounds.height * dpr));
    this.scale = Math.min(this.canvas.width / GENESIS_WIDTH, this.canvas.height / GENESIS_HEIGHT);
    this.surface.width = Math.max(1, Math.round(GENESIS_WIDTH * this.scale));
    this.surface.height = Math.max(1, Math.round(GENESIS_HEIGHT * this.scale));
    this.offsetX = (this.canvas.width - this.surface.width) * 0.5;
    this.offsetY = (this.canvas.height - this.surface.height) * 0.5;
    this.dirty = true;
  }

  setWorld(world: InteractiveWorld): void {
    this.world = world as GenesisWorld;
    this.revision = -1;
    this.dirty = true;
  }

  dispose(): void {
    if (!this.gpu) return;
    const { gl, fieldProgram, cellProgram, texture, cellBuffer, vao } = this.gpu;
    gl.deleteProgram(fieldProgram);
    gl.deleteProgram(cellProgram);
    gl.deleteTexture(texture);
    gl.deleteBuffer(cellBuffer);
    gl.deleteVertexArray(vao);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    this.gpu = null;
  }

  render(): void {
    if (this.gpu?.gl.isContextLost()) {
      this.gpu = null;
      this.dirty = true;
    }
    const changed = this.revision !== this.world.revision;
    if (!changed && !this.dirty) return;
    this.revision = this.world.revision;
    this.dirty = false;
    const c = this.context;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#03080d';
    c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    if (this.gpu) {
      this.pack();
      this.paintGpu(this.gpu);
      c.drawImage(this.surface, this.offsetX, this.offsetY);
    } else {
      this.paintFallback();
    }
  }

  private pack(): void {
    const w = this.world;
    for (let i = 0; i < w.signal.length; i++) {
      const k = i * 4;
      this.pixels[k] = byte(w.signal[i]);
      this.pixels[k + 1] = byte(w.recovery[i]);
      this.pixels[k + 2] = byte(w.density[i] / 3.2 + w.trail[i] * 0.32);
      this.pixels[k + 3] = byte(w.food[i]);
    }
    for (let i = 0; i < GENESIS_CELLS; i++) {
      const k = i * 7;
      this.vertices[k] = w.x[i];
      this.vertices[k + 1] = w.y[i];
      this.vertices[k + 2] = w.vx[i];
      this.vertices[k + 3] = w.vy[i];
      this.vertices[k + 4] = w.hunger[i];
      this.vertices[k + 5] = w.activation[i];
      this.vertices[k + 6] = w.adhesion[i];
    }
  }

  private paintGpu(opt: Optics): void {
    const { gl, fieldProgram, cellProgram, texture, cellBuffer, vao, scale } = opt;
    gl.viewport(0, 0, this.surface.width, this.surface.height);
    gl.disable(gl.BLEND);
    gl.useProgram(fieldProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      GENESIS_COLUMNS,
      GENESIS_ROWS,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      this.pixels,
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(cellProgram);
    gl.uniform1f(scale, this.scale);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, cellBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.vertices);
    gl.drawArrays(gl.POINTS, 0, GENESIS_CELLS);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }

  private paintFallback(): void {
    const w = this.world;
    const c = this.context;
    const data = this.image.data;
    for (let i = 0; i < w.signal.length; i++) {
      const u = w.signal[i],
        v = w.recovery[i],
        d = Math.min(1, w.density[i] / 1.8 + w.trail[i] * 0.55);
      const front = Math.exp(-(((u - 0.43) / 0.12) ** 2));
      const k = i * 4;
      data[k] = 3 + 18 * d + 45 * front;
      data[k + 1] = 9 + 45 * d + 15 * v + 80 * front;
      data[k + 2] = 17 + 38 * d + 22 * v + 75 * front;
      data[k + 3] = 255;
    }
    this.fieldContext.putImageData(this.image, 0, 0);
    c.setTransform(this.scale, 0, 0, this.scale, this.offsetX, this.offsetY);
    c.imageSmoothingEnabled = true;
    c.drawImage(this.fieldSurface, 0, 0, GENESIS_WIDTH, GENESIS_HEIGHT);
    c.save();
    c.beginPath();
    c.rect(0, 0, GENESIS_WIDTH, GENESIS_HEIGHT);
    c.clip();
    // Oversampled, pre-oriented membrane stamps keep the fallback bounded
    // even on browsers that rasterize large Path2D batches in software.
    const sprites = (this.sprites ??= this.createSprites());
    for (let i = 0; i < GENESIS_CELLS; i++) {
      const x = w.x[i],
        y = w.y[i];
      const angle = Math.atan2(w.vy[i], w.vx[i]);
      const direction = ((Math.round((angle / Math.PI) * 4) % 8) + 8) % 8;
      const excitation = Math.min(4, Math.floor(w.activation[i] * 5));
      const size = 8.2 + (i % 7) * 0.48 + w.adhesion[i] * 1.5;
      c.drawImage(
        sprites,
        direction * 24,
        excitation * 24,
        24,
        24,
        x - size / 2,
        y - size / 2,
        size,
        size,
      );
    }
    c.restore();
  }
  private createSprites(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = 8 * 24;
    canvas.height = 5 * 24;
    const c = canvas.getContext('2d')!;
    const colors = ['#408f81', '#6baa8d', '#b5c29b', '#eab66a', '#ffdc91'];
    for (let excitation = 0; excitation < 5; excitation++) {
      for (let angle = 0; angle < 8; angle++) {
        c.save();
        c.translate(angle * 24 + 12, excitation * 24 + 12);
        c.rotate((angle * Math.PI) / 4);
        const g = c.createRadialGradient(-2, -2, 0, 0, 0, 11);
        g.addColorStop(0, colors[excitation] + 'c0');
        g.addColorStop(0.65, colors[excitation] + 'a0');
        g.addColorStop(1, colors[excitation] + '00');
        c.fillStyle = g;
        c.fillRect(-12, -12, 24, 24);
        c.beginPath();
        c.ellipse(0, 0, 8.5, 6, 0, 0, Math.PI * 2);
        c.fillStyle = colors[excitation] + 'b5';
        c.fill();
        c.lineWidth = 0.9;
        c.strokeStyle = '#d1fff4aa';
        c.stroke();
        c.beginPath();
        c.ellipse(-1.6, 0.5, 2.4, 1.9, 0, 0, Math.PI * 2);
        c.fillStyle = '#142c37b5';
        c.fill();
        c.restore();
      }
    }
    return canvas;
  }
}
