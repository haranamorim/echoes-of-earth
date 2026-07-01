export class Input {
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private touchAxis = { x: 0, y: 0 };
  private touchId: number | null = null;
  private touchStartX = 0;
  private touchStartY = 0;
  private touchThreshold = 8;

  constructor() {
    // Keyboard input
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      this.pressed.add(e.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    // Touch input for mobile
    window.addEventListener('touchstart', (e) => this.handleTouchStart(e), { passive: false });
    window.addEventListener('touchmove', (e) => this.handleTouchMove(e), { passive: false });
    window.addEventListener('touchend', (e) => this.handleTouchEnd(e), { passive: false });
  }

  private handleTouchStart(e: TouchEvent): void {
    if (this.touchId !== null) return;

    const touch = e.touches[0];
    this.touchId = touch.identifier;
    this.touchStartX = touch.clientX;
    this.touchStartY = touch.clientY;

    // If touch is on right side of screen (menu area), trigger menu
    if (touch.clientX > window.innerWidth * 0.85) {
      this.pressed.add('Space');
    }

    e.preventDefault();
  }

  private handleTouchMove(e: TouchEvent): void {
    if (this.touchId === null) return;

    const touch = Array.from(e.touches).find((t) => t.identifier === this.touchId);
    if (!touch) return;

    const dx = touch.clientX - this.touchStartX;
    const dy = touch.clientY - this.touchStartY;
    const dist = Math.hypot(dx, dy);

    if (dist < this.touchThreshold) {
      this.touchAxis = { x: 0, y: 0 };
    } else {
      const sensitivity = 1.8;
      let x = (dx / dist) * sensitivity;
      let y = (dy / dist) * sensitivity;
      const len = Math.hypot(x, y);
      if (len > 1) {
        x /= len;
        y /= len;
      }
      this.touchAxis = { x, y };
    }

    e.preventDefault();
  }

  private handleTouchEnd(e: TouchEvent): void {
    const touch = Array.from(e.touches).find((t) => t.identifier === this.touchId);
    if (touch) return;

    this.touchId = null;
    this.touchAxis = { x: 0, y: 0 };

    e.preventDefault();
  }

  isDown(code: string): boolean {
    return this.keys.has(code);
  }

  wasPressed(code: string): boolean {
    if (!this.pressed.has(code)) return false;
    this.pressed.delete(code);
    return true;
  }

  getAxis(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.isDown('ArrowLeft')) x -= 1;
    if (this.isDown('ArrowRight')) x += 1;
    if (this.isDown('ArrowUp')) y -= 1;
    if (this.isDown('ArrowDown')) y += 1;

    // Blend keyboard and touch input
    x = Math.max(-1, Math.min(1, x + this.touchAxis.x));
    y = Math.max(-1, Math.min(1, y + this.touchAxis.y));

    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  isBoosting(): boolean {
    return this.isDown('ShiftLeft') || this.isDown('ShiftRight');
  }
}
