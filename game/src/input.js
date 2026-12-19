// input.js — keyboard + mouse flight controls. Keys are tracked as a set so
// combinations (bank while climbing, throttle while braking) just work; the
// mouse steers like a stick when it moves away from screen centre.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouseX = 0; // -1..1 stick deflection
    this.mouseY = 0;
    this.mouseActive = false;
    this.pressed = new Set(); // edge-triggered, cleared each frame
    window.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener("blur", () => this.keys.clear());
    canvas.addEventListener("mousemove", (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width - 0.5) * 2;
      this.mouseY = ((e.clientY - r.top) / r.height - 0.5) * 2;
      this.mouseActive = true;
    });
    canvas.addEventListener("mousedown", () => this.pressed.add("mouse"));
    canvas.addEventListener("wheel", (e) => {
      this.pressed.add(e.deltaY < 0 ? "wheelup" : "wheeldown");
    }, { passive: true });
  }
  down(...names) { return names.some((n) => this.keys.has(n)); }
  hit(...names) { return names.some((n) => this.pressed.has(n)); }
  endFrame() { this.pressed.clear(); }

  // Combined stick: keyboard wins, mouse fills in when keys are quiet.
  stick() {
    let roll = 0, pitch = 0;
    if (this.down("a", "arrowleft")) roll -= 1;
    if (this.down("d", "arrowright")) roll += 1;
    if (this.down("w", "arrowup")) pitch += 1;    // pull back = climb
    if (this.down("s", "arrowdown")) pitch -= 1;
    if (roll === 0 && this.mouseActive && Math.abs(this.mouseX) > 0.14) {
      roll = Math.max(-1, Math.min(1, this.mouseX * 1.25));
    }
    if (pitch === 0 && this.mouseActive && Math.abs(this.mouseY) > 0.16) {
      pitch = Math.max(-1, Math.min(1, -this.mouseY * 1.15));
    }
    return { roll, pitch };
  }
}
