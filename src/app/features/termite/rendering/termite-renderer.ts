import { LivingCanvas } from '../../../shared/world-experience/living-canvas';
import { CELL, COLS, type TermiteWorld } from '../domain/termite-world';

export class TermiteRenderer extends LivingCanvas<TermiteWorld> {
  render(): void {
    this.begin(36);
    const c = this.ctx;
    const { soil, trail, moisture, air, workers, fields } = this.world;
    for (let i = 0; i < soil.length; i++) {
      const x = (i % COLS) * CELL;
      const y = Math.floor(i / COLS) * CELL;
      if (soil[i]) {
        c.fillStyle = `hsl(32, ${30 + moisture[i] * 20}%, ${19 + (i % 7) * 1.1}%)`;
        c.fillRect(x, y, CELL, CELL);
        this.dot(x + 4 + (i % 11), y + 5 + (i % 9), 1.2, 38, 0.25);
      } else if (y >= 160) {
        c.fillStyle = `rgb(${12 + air[i] * 15}, ${12 + air[i] * 25}, ${16 + air[i] * 22})`;
        c.fillRect(x, y, CELL, CELL);
        if (trail[i] > 0.05) this.dot(x + 10, y + 10, 2, 42, trail[i] * 0.45);
      }
    }
    for (const field of fields) {
      this.glow(field.x, field.y, field.radius, field.kind === 'mist' ? 190 : 42, 0.12);
    }
    for (const worker of workers) {
      const x = ((worker.cell % COLS) + 0.5) * CELL;
      const y = (Math.floor(worker.cell / COLS) + 0.5) * CELL;
      const angle =
        worker.previous < 0
          ? 0
          : Math.atan2(
              Math.floor(worker.cell / COLS) - Math.floor(worker.previous / COLS),
              (worker.cell % COLS) - (worker.previous % COLS),
            );
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.strokeStyle = '#bfa17a';
      c.lineWidth = 0.8;
      for (const offset of [-3, 0, 3]) {
        c.beginPath();
        c.moveTo(offset - 2, -5);
        c.lineTo(offset, 0);
        c.lineTo(offset - 2, 5);
        c.stroke();
      }
      this.dot(-3, 0, 3.2, 42, 0.9);
      this.dot(2, 0, 2.4, 38, 0.95);
      if (worker.carrying) this.dot(6, 0, 2.4, 27, 0.9);
      c.restore();
    }
  }
}
