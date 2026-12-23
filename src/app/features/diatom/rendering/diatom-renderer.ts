import { LivingCanvas } from '../../../shared/world-experience/living-canvas';
import type { DiatomWorld } from '../domain/diatom-world';

export class DiatomRenderer extends LivingCanvas<DiatomWorld> {
  render(): void {
    this.begin(175);
    const c = this.ctx;
    const { cells, fields } = this.world;
    for (const field of fields) {
      this.glow(field.x, field.y, field.radius, field.kind === 'light' ? 48 : 175, 0.14);
    }
    for (const cell of cells) {
      const r = cell.size;
      c.save();
      c.translate(cell.x, cell.y);
      c.rotate(cell.angle);
      const width = cell.form === 0 ? r : r * 0.55;
      const height = cell.form === 0 ? r : r * 1.4;
      c.beginPath();
      c.ellipse(0, 0, width, height, 0, 0, Math.PI * 2);
      c.fillStyle = 'rgba(125, 221, 201, 0.12)';
      c.fill();
      c.strokeStyle = 'rgba(192, 248, 235, 0.85)';
      c.lineWidth = 1.3;
      c.stroke();
      c.save();
      c.clip();
      this.glow(0, -height * 0.3, r, 58, 0.45);
      this.glow(0, height * 0.3, r, 77, 0.35);
      c.strokeStyle = 'rgba(178, 232, 224, 0.48)';
      c.lineWidth = 0.65;
      for (let i = 0; i < 18; i++) {
        const angle = (i * Math.PI) / 9;
        if (cell.form === 0) {
          c.beginPath();
          c.moveTo(Math.cos(angle) * r * 0.25, Math.sin(angle) * r * 0.25);
          c.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
          c.stroke();
        } else {
          const y = ((i / 17) * 2 - 1) * height;
          c.beginPath();
          c.moveTo(-width, y);
          c.lineTo(width, y);
          c.stroke();
        }
      }
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4;
        this.dot(Math.cos(a) * width * 0.7, Math.sin(a) * height * 0.7, 0.9, 165, 0.7);
      }
      c.restore();
      c.restore();
    }
  }
}
