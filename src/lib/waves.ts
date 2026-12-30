// 五線譜の波の形。組み立てのときにSVGとして書き出す。
const round = (value: number) => value.toFixed(1);
const wave = (width: number, step: number, y: (x: number) => number) => {
  let path = `M0 ${round(y(0))}`;
  for (let x = step; x <= width; x += step) path += `L${x} ${round(y(x))}`;
  return path;
};

// セクションの境目の波。fill は下の面の色、line は五線の色。
export function edgeWave(fill: string, line: string, phase = 0.4) {
  const y = (offset: number) => (x: number) => offset + Math.sin((x / 1440) * Math.PI * 2.6 + phase) * 13;
  const lines = [0, 1, 2, 3, 4].map((i) => `<path d="${wave(1440, 24, y(22 + i * 12))}" fill="none" stroke="${line}" stroke-width="1.5"/>`);
  return `<path d="${wave(1440, 24, y(22))}V91H0Z" fill="${fill}"/>${lines.join("")}`;
}
export const NEXT_PHASE = 0.4 + Math.PI * 2.6;

// 活動実績の下の、紺色の海の波。
export function seaWave() {
  const y = (offset: number) => (x: number) =>
    offset - 6 + Math.sin((x / 1440) * Math.PI * 4) * 12 + Math.sin((x / 1440) * Math.PI * 2.2 + 1) * 7;
  const lines = [0, 1, 2, 3, 4].map((i) => `<path d="${wave(1440, 24, y(26 + i * 11))}" fill="none" stroke="#8fd6cb" stroke-width="1.5"/>`);
  return `<path d="${wave(1440, 24, y(26))}V91H0Z" fill="#07244c"/>${lines.join("")}`;
}

// こどものうたの五線。
export function kidsStaff(color: string) {
  const y = (i: number) => (x: number) => 30 + i * 26 + Math.sin((x / 600) * Math.PI * 2 + 0.6) * 12;
  return [0, 1, 2, 3, 4].map((i) => `<path d="${wave(600, 12, y(i))}" fill="none" stroke="${color}" stroke-width="2.5"/>`).join("");
}
