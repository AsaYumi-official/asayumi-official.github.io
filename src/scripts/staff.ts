// 波打つ五線譜と音符。ふれたところから波紋が広がる。
type Ripple = { x: number; t: number; a: number };
const ripples: Ripple[] = [];
let last = 0;
const poke = (event: PointerEvent) => {
  const now = performance.now();
  if (event.type === "pointermove" && now - last < 130) return;
  last = now;
  ripples.push({ x: event.clientX, t: now, a: event.type === "pointerdown" ? 30 : 9 });
  if (ripples.length > 9) ripples.shift();
};
export function listenRipples() {
  addEventListener("pointerdown", poke, { passive: true });
  addEventListener("pointermove", poke, { passive: true });
}

export const waveY = (x: number, line: number, time: number, height: number, length: number) => {
  let y = Math.sin((x / length) * 6.283 - time * 0.9 + line * 0.04) * height + Math.sin((x / length) * 2.9 + time * 0.55 + line * 0.06) * height * 0.55;
  for (const r of ripples) {
    const age = (performance.now() - r.t) / 1000;
    const d = Math.abs(x - r.x) - age * 320;
    y += Math.sin(d * 0.045) * Math.exp(-(d * d) / 9000 - age * 1.5) * r.a;
  }
  return y;
};

export type Wave = { y: number; gap: number; height: number; length: number; time: number };

export function drawStaff(c: CanvasRenderingContext2D, width: number, w: Wave, color: string, alpha: number, thickness: number) {
  c.strokeStyle = color;
  c.globalAlpha = alpha;
  c.lineWidth = thickness;
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    for (let x = -8; x <= width + 8; x += 8) {
      const y = w.y + i * w.gap + waveY(x, i, w.time, w.height, w.length);
      if (x < 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  }
  c.globalAlpha = 1;
}

// YouTubeのヘッダーと同じ「レラシラ」：付点四分・八分・八分・八分・四分休符。[形, 横の位置, 線の位置, 付点]
const NOTES: [string, number, number, boolean?][] = [["quarter", -15.5, 1, true], ["up", -6, 2.5], ["down", 1.2, 2], ["up", 7.8, 2.5], ["rest", 14.8, 2]];

export function createNotes() {
  const shape: Record<string, Path2D> = {
    up: new Path2D("M5.3-31C6.5-24 15-20.5 15-13 15-9.5 12.8-6.6 9.8-4.6 13-9 13.2-12 11.6-15 10-18.4 7.6-20.4 5.3-21.4Z"),
    down: new Path2D("M-5.3 31C-4.1 24 4.4 20.5 4.4 13 4.4 9.5 2.2 6.6-.8 4.6 2.4 9 2.6 12 1 15-.6 18.4-3 20.4-5.3 21.4Z"),
    rest: new Path2D("M-2.1-17.3L6.5-7.5C3-4.5.8-2.5 1.9-.2L6.1 11.5C3.4 10-.4 9.6-1.6 11.2-2.6 12.8-2 15-1.3 17.6-4.6 14.8-7.2 12-6 8.8-4.8 5.6-.6 6.2 2 7.6L-4.9.2C-2.2-2.6.8-5 1.6-7 2.2-9.4-.4-13.4-2.1-17.3Z"),
  };
  return (c: CanvasRenderingContext2D, center: number, w: Wave, scale: number, color: string) => {
    c.fillStyle = color;
    for (const [kind, at, line, dotted] of NOTES) {
      const x = center + at * w.gap;
      const wave = (dx: number) => waveY(x + dx, line, w.time, w.height, w.length);
      c.save();
      c.translate(x, w.y + line * w.gap + wave(0));
      c.rotate((wave(6) - wave(-6)) / 24);
      c.scale(scale, scale);
      if (shape[kind]) c.fill(shape[kind]);
      if (kind !== "rest") {
        if (kind === "up") c.fillRect(4.6, -31, 1.2, 30);
        else c.fillRect(-5.8, 1, 1.2, kind === "quarter" ? 29 : 30);
        c.beginPath();
        c.ellipse(0, 0, 5.9, 4.4, -0.42, 0, 7);
        c.fill();
      }
      if (dotted) {
        c.beginPath();
        c.arc(9.8, -4.7, 1.6, 0, 7);
        c.fill();
      }
      c.restore();
    }
  };
}
