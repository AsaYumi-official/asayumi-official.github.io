// 背景の空・太陽・五線譜と、上部メニューの動き。全ページで1回だけ動かす。
//   data-sky="morning"  そのセクションで空がこの色になる（色は data/sky.ts）
//   data-sun="sun"      太陽がこの場所・この大きさに来る
//   data-waves          通るときに、画面の下に五線譜の波が出る
//   data-ink="light"    紺色の面。上に来ると、上部メニューの文字が白くなる
//   data-ink="split"    PCでは片側だけが紺色の面
import { SKY, SUN, type SkyName } from "../data/sky";
import { createSky, css, hex, type RGB, type Sun } from "./sky";
import { createNotes, drawStaff, listenRipples, waveY, type Wave } from "./staff";

const $ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) => root.querySelector<T>(selector);
const $$ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) => [...root.querySelectorAll<T>(selector)];
const visible = <T extends Element = HTMLElement>(selector: string) => $$<T>(selector).filter((e) => e.getClientRects().length > 0);

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mixColor = (a: RGB, b: RGB, t: number) => a.map((v, i) => mix(v, b[i], t));
const mixAll = (a: RGB[], b: RGB[], t: number) => a.map((c, i) => mixColor(c, b[i], t));

const sky = Object.fromEntries(Object.entries(SKY).map(([name, colors]) => [name, colors.map(hex)])) as Record<SkyName, RGB[]>;
const suns = Object.fromEntries(Object.entries(SUN).map(([name, colors]) => [name, colors.map(hex)])) as Record<keyof typeof SUN, RGB[]>;
const NAVY = "#07244c";
const MINT = "#8fd6cb";
const STORE = "asayumi:sun";
const DAWN = "asayumi:dawn";
const WAVE = 260; // 画面の下に出る五線譜のcanvasの高さ
const RISE = 3000; // 朝日が昇りきるまでの時間（ミリ秒）

type Box = { x: number; y: number; r: number; top: number; height: number };
type Spot = Box & { color: RGB[]; focus: number; section: number };
type Range = [number, number];
type Hop = { sun: Sun; sky: RGB[]; t: number };

export function startScene() {
  const skyCanvas = $<HTMLCanvasElement>("#sky");
  const waveCanvas = $<HTMLCanvasElement>("#wave");
  const seaFloor = $<HTMLCanvasElement>("#fs");
  const header = $("#top");
  const wc = waveCanvas?.getContext("2d");
  const fc = seaFloor?.getContext("2d");
  if (!skyCanvas || !waveCanvas || !seaFloor || !header || !wc || !fc) return;

  const root = document.documentElement;
  // 端末の「動きを減らす」設定。朝日と、ページを移るときの太陽だけを動かし、ほかは止めておく
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const touch = matchMedia("(pointer:coarse)").matches;
  const paper = createSky(skyCanvas);
  const drawNotes = createNotes();

  /* ホームの冒頭だけにあるもの */
  const hero = (() => {
    const section = $(".hero"), stage = $(".stage"), duo = $(".duo"), photo = $<HTMLImageElement>(".duo img");
    const sea = $<HTMLCanvasElement>("#sea"), words = $(".tate");
    const sc = sea?.getContext("2d");
    if (!section || !stage || !duo || !photo || !sea || !sc || !words) return null;
    const letters: HTMLElement[] = [];
    for (const line of $$("span", words)) {
      const text = line.textContent || "";
      line.textContent = "";
      for (const letter of text) {
        const i = document.createElement("i");
        i.textContent = letter;
        line.append(i);
        letters.push(i);
      }
    }
    return { section, stage, duo, photo, sea, sc, words, letters, size: { height: 0, line: 0, sea: 0, words: 0, x: 0, y: 0, w: 0, h: 0 } };
  })();

  let W = 0, H = 0, density = 1, quality = 1, finest = touch ? 1.25 : 1.5, bottom = 1, pageHeight = 0, hideAsk = 1e9, stale = true;
  let spots: Spot[] = [], skies: { top: number; color: RGB[] }[] = [], waves: Range[] = [], inkLight: Range[] = [], inkRight: Range[] = [];
  let reveals: { box: HTMLElement; image: HTMLElement | null; top: number; height: number }[] = [];
  const opened = new WeakMap<HTMLElement, number>();
  let strings: { svg: SVGElement; paths: Element[]; link: Element | null; swing: number; top: number; width: number }[] = [];
  let hop: Hop | null = null, nowSun: Sun | null = null, nowSky: RGB[] | null = null;

  // canvasは大きさを入れ直すだけで消えて重くなるので、変わったときだけ入れる
  const fit = (canvas: HTMLCanvasElement, width: number, height: number) => {
    const w = Math.round(width * density), h = Math.round(height * density);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
  };
  // 同じ値のときは書き込まない
  const written = new WeakMap<HTMLElement, Record<string, string>>();
  const write = (e: HTMLElement, name: string, value: string) => {
    const old = written.get(e) || {};
    if (old[name] === value) return;
    written.set(e, { ...old, [name]: value });
    e.style.setProperty(name, value);
  };
  const box = (e: Element): Box => {
    const r = e.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + scrollY + r.height / 2, r: r.width / 2, top: r.top + scrollY, height: r.height };
  };

  /* 画面の大きさや中身が変わったら、太陽の行き先などを測り直す */
  const layout = () => {
    W = innerWidth;
    H = innerHeight;
    density = Math.min(devicePixelRatio || 1, 2);
    quality = Math.min(density, finest) * (W > 1500 ? 0.75 : 1);
    paper.resize(W, Math.max(H, skyCanvas.clientHeight || H), quality);
    fit(waveCanvas, W, WAVE);
    waveCanvas.style.top = `${Math.round(H * 0.8 - WAVE * 0.4)}px`;
    fit(seaFloor, W, 130);
    reveals = visible(".of figure,.rv").map((e) => { const b = box(e); return { box: e, image: $("img", e), top: b.top, height: b.height }; });
    strings = $$<SVGElement>(".song svg.pt").map((svg) => { const b = box(svg); return { svg, paths: [...svg.children], link: svg.closest("a"), swing: strings.find((s) => s.svg === svg)?.swing || 0, top: b.top, width: b.r * 2 }; });
    const request = $("#request");
    hideAsk = document.body.dataset.page === "request" ? -1e9 : request ? box(request).top : 1e9;
    pageHeight = root.scrollHeight;
    bottom = pageHeight - innerHeight;
    stale = true;
    if (hero) {
      const sea = hero.sea.clientHeight;
      fit(hero.sea, W, sea);
      const stage = hero.stage.getBoundingClientRect(), duo = hero.duo.getBoundingClientRect();
      hero.size = { height: hero.section.offsetHeight, line: hero.sea.getBoundingClientRect().top - stage.top + 64, sea, words: box(hero.words).top, x: duo.left + duo.width / 2, y: duo.top - stage.top, w: duo.width, h: duo.height };
    }
    spots = visible("[data-sun]").map((e) => {
      const b = box(e);
      return { ...b, color: suns[e.dataset.sun === "kids" ? "kids" : "sun"], focus: b.y - H / 2, section: box(e.closest("section") || e).top };
    });
    skies = visible("[data-sky]").map((e) => ({ top: box(e).top, color: sky[e.dataset.sky as SkyName] || sky.morning }));
    waves = visible("[data-waves]").map((e) => { const b = box(e); return [b.top, b.top + b.height]; });
    inkLight = [];
    inkRight = [];
    for (const e of visible("[data-ink]")) {
      const b = box(e), range: Range = [b.top, b.top + b.height];
      inkRight.push(range);
      if (e.dataset.ink === "light" || W <= 800) inkLight.push(range);
    }
  };

  /* 太陽の位置と色 */
  const place = (spot: Spot, scroll: number) => {
    let y = spot.y - scroll;
    if (spot.r > W) y = Math.min(y, H * 0.5);
    return { x: spot.x, y, r: spot.r };
  };
  const between = (a: { x: number; y: number; r: number }, b: { x: number; y: number; r: number }, from: RGB[], to: RGB[], t: number): Sun => ({
    x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), r: Math.exp(mix(Math.log(Math.max(a.r, 1)), Math.log(Math.max(b.r, 1)), t)), c: mixAll(from, to, t), g: 0.3,
  });
  const sunAt = (scroll: number, dawn: number): Sun => {
    let rising: Sun | null = null;
    if (hero) {
      const narrow = W <= 1000, radius = Math.min(hero.size.line * 0.58, narrow ? W * 0.42 : Math.min(H * 0.37, W * 0.27));
      rising = {
        x: hero.size.x + (narrow ? W * 0.03 : hero.size.w * 0.1),
        y: mix(H * 0.93 + radius * 0.55, hero.size.y + hero.size.h * (narrow ? 0.13 : 0.24), smooth(0.04, 0.62, dawn)) - scroll,
        r: mix(radius * 0.92, radius, smooth(0.04, 0.62, dawn)),
        c: mixAll(suns.low, suns.sun, smooth(0.42, 0.86, dawn)),
        g: mix(0.9, 0.35, smooth(0.3, 0.9, dawn)),
      };
      if (scroll <= 0) return rising;
    }
    if (!spots.length) return rising || { x: W * 0.7, y: -H, r: W * 0.2, c: suns.sun, g: 0.3 };
    const next = spots.findIndex((spot) => spot.focus > scroll);
    if (next === 0) {
      const spot = spots[0];
      if (!rising) return { ...place(spot, scroll), c: spot.color, g: 0.35 };
      return between(rising, place(spot, scroll), rising.c, spot.color, smooth(0.18, 0.86, scroll / spot.focus));
    }
    if (next < 0) {
      const spot = spots[spots.length - 1];
      return { ...place(spot, scroll), c: spot.color, g: 0.35 };
    }
    const a = spots[next - 1], b = spots[next], leave = a.focus;
    let t: number;
    if (b.r > W) t = smooth(b.section - H * 1.7, b.section - H * 1.02, scroll);
    else if (a.r > W) t = smooth(b.section - H * 0.86, b.section - H * 0.1, scroll);
    else if (b.focus - leave > H * 2.1) t = scroll < (leave + b.focus) / 2 ? 0 : 1;
    else t = smooth(0.26, 0.76, (scroll - a.focus) / (b.focus - a.focus));
    return between(place(a, scroll), place(b, scroll), a.color, b.color, t);
  };
  const skyAt = (scroll: number, dawn: number): RGB[] => {
    if (!skies.length) return sky.morning;
    let i = 0;
    while (i < skies.length - 1 && skies[i + 1].top - H * 0.5 < scroll) i++;
    const opening = dawn < 0.44 ? mixAll(sky.night, sky.dawn, smooth(0.05, 0.42, dawn)) : mixAll(sky.dawn, sky.morning, smooth(0.45, 0.82, dawn));
    const here = hero && !i ? opening : skies[i].color, next = skies[i + 1];
    return next ? mixAll(here, next.color, smooth(next.top - H * 1.05, next.top - H * 0.5, scroll)) : here;
  };
  // 今の太陽と空から、次の位置・次の色へなめらかに移す
  const startHop = () => {
    if (nowSun && nowSky) hop = { sun: nowSun, sky: nowSky, t: 0 };
  };
  // 読み込みで画面が止まっていた時間は数えない。数えると、動きが終わったところから見えてしまう
  const applyHop = (passed: number, sun: Sun, colors: RGB[]): [Sun, RGB[]] => {
    if (!hop) return [sun, colors];
    const from = hop, t = from.t = clamp(from.t + Math.min(passed, 50) / 1250), k = t * t * t * (t * (t * 6 - 15) + 10);
    if (t >= 1) hop = null;
    const moved = between(from.sun, sun, from.sun.c, sun.c, k);
    return [{ ...moved, y: moved.y - (still ? 0 : Math.sin(Math.PI * k) * H * 0.07), g: mix(from.sun.g, sun.g, k) }, mixAll(from.sky, colors, smooth(0, 0.75, t))];
  };

  /* 前のページの太陽と空を受け取る */
  const restore = () => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORE) || "null");
      if (!saved || Date.now() - saved.at > 15000) return;
      hop = { sun: { x: saved.sun.x * W, y: saved.sun.y * H, r: saved.sun.r * W, c: saved.sun.c, g: saved.sun.g }, sky: saved.sky, t: 0 };
    } catch { /* 使えない環境では、動きなしで始める */ }
  };
  const save = () => {
    if (!nowSun || !nowSky || !W || !H) return;
    try {
      sessionStorage.setItem(STORE, JSON.stringify({ at: Date.now(), sun: { x: nowSun.x / W, y: nowSun.y / H, r: nowSun.r / W, c: nowSun.c, g: nowSun.g }, sky: nowSky, css: nowSky.map((c) => css(c)) }));
      if (hero) sessionStorage.setItem(DAWN, "1");
    } catch { /* 保存できなくても、ページは普通に移る */ }
  };

  /* 1コマ */
  let sunrise = root.classList.contains("day") ? 1 : 0, canRise = false, started = false, lastScroll = -1, lastTime = 0, speed = 0, frameTime = 16, slow = 0, mark = 0, down = false, running = false, tick = 0, waved = true;
  const drawHero = (scroll: number, dawn: number, time: number, colors: RGB[], lift: number) => {
    if (!hero) return;
    write(hero.stage, "color", dawn < 0.54 ? "#fff" : NAVY);
    if (scroll < hero.size.height + H * 0.1) {
      const c = hero.sc, h = hero.size.sea, narrow = W < 700;
      const w: Wave = { y: 64, gap: narrow ? 10 : 15, height: 9 + lift * 0.8, length: narrow ? 400 : 820, time };
      c.setTransform(density, 0, 0, density, 0, 0);
      c.clearRect(0, 0, W, h);
      c.fillStyle = css(colors[3]);
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, w.y + waveY(x, 0, time, w.height, w.length));
      c.lineTo(W + 8, h);
      c.fill();
      drawStaff(c, W, w, css(mixColor([0.76, 0.93, 0.95], hex(MINT), smooth(0.3, 0.8, dawn))), mix(0.85, 1, dawn), narrow ? 1.4 : 1.8);
      drawNotes(c, W / 2, w, w.gap / 9.4, css(mixColor([1, 0.95, 0.7], hex(NAVY), smooth(0.53, 0.56, dawn))));
      write(hero.photo, "opacity", String(smooth(0.27, 0.56, dawn)));
      const warm = smooth(0.14, 0.4, dawn);
      write(hero.duo, "--s1", css(mixColor(hex("#0a2b55"), hex("#8c4638"), warm)));
      write(hero.duo, "--s2", css(mixColor(hex("#041733"), hex("#4a1f2a"), warm)));
      const erase = clamp(scroll / 14);
      if (erase > 0) {
        const f = Math.min(h * 0.26, 120), g = c.createLinearGradient(0, h - f, 0, h);
        g.addColorStop(0, "rgba(0,0,0,0)");
        g.addColorStop(1, `rgba(0,0,0,${erase})`);
        c.globalCompositeOperation = "destination-out";
        c.fillStyle = g;
        c.fillRect(0, h - f, W, f + 1);
        c.globalCompositeOperation = "source-over";
      }
    }
    // 歌うように、一字ずつ
    const top = hero.size.words - scroll;
    if (still) hero.letters.forEach((e) => e.classList.add("on"));
    else if (top < H * 1.2 && top > -H * 2) {
      const q = clamp((H * 0.8 - top) / (H * 0.54));
      hero.letters.forEach((e, i) => e.classList.toggle("on", i < q * hero.letters.length));
    }
  };
  // 写真が丸く開く。一度開いた写真は開いたままにする
  const drawReveals = (scroll: number) => {
    if (still) return;
    for (const { box: e, image, top, height } of reveals) {
      const y = top - scroll;
      if (y > H * 1.3 || y + height < -H * 0.3) continue;
      const q = Math.max(opened.get(e) || 0, smooth(0, 1, (H * 1.02 - y) / (H * 0.52)));
      opened.set(e, q);
      write(e, "clip-path", q > 0.995 ? "none" : `circle(${mix(12, 73, q).toFixed(1)}% at 50% 50%)`);
      write(e, "will-change", q > 0.995 ? "auto" : "transform");
      if (image && !touch) write(image, "translate", `0 ${(((y + height / 2 - H / 2) / H) * -3.4).toFixed(2)}%`);
    }
  };
  // 曲の声部の数だけ、線が揺れる
  const drawStrings = (now: number, scroll: number) => {
    const time = still ? 1 : now / 1000;
    for (const s of strings) {
      const y = s.top - scroll;
      if (!s.width || y < -100 || y > H + 100) continue;
      s.swing = mix(s.swing, Math.max(s.link?.matches(":hover") ? 1 : 0.3, clamp(speed / 26)), 0.09);
      s.paths.forEach((path, i) => {
        const offset = i - (s.paths.length - 1) / 2;
        let d = "";
        for (let step = 0; step <= 60; step++) {
          const x = (s.width * step) / 60, k = Math.sin((Math.PI * step) / 60);
          d += `${step ? "L" : "M"}${x.toFixed(1)} ${(23 + k * (offset * 7 * s.swing + Math.sin(x / (150 - i * 22) + time * (1.5 + i * 0.35) + i * 1.4) * 15 * s.swing)).toFixed(2)}`;
        }
        path.setAttribute("d", d);
      });
    }
  };
  const drawHeader = (scroll: number, dawn: number, colors: RGB[]) => {
    const y = scroll + 36;
    const inside = (ranges: Range[]) => ranges.some(([a, b]) => y > a && y < b);
    const night = Boolean(hero) && scroll < H * 0.6 && dawn < 0.54, light = inside(inkLight), right = inside(inkRight);
    header.classList.toggle("lt", night || light);
    header.classList.toggle("rt", night || right);
    // ホームを開いてすぐは、ロゴマークだけを出す（文字のロゴは冒頭に大きくあるため）
    header.classList.toggle("atop", Boolean(hero) && scroll < 24);
    header.classList.toggle("on", scroll > (hero ? H * 0.45 : 16));
    const onSea = hero && y > hero.size.line && y < hero.size.height - 20;
    // スマホの幅では後ろをぼかさないので、文が透けないよう塗りつぶす
    const veil = W <= 800 ? 1 : 0.9;
    write(header, "--tb", light && right ? `${NAVY}${veil < 1 ? "e6" : ""}` : light || right ? "rgba(0,0,0,0)" : css(onSea ? colors[3] : colors[0], veil));
    if (Math.abs(scroll - mark) > 8) { down = scroll > mark; mark = scroll; }
    header.classList.toggle("dn", down && scroll < bottom - 4);
    header.classList.toggle("rq", scroll > hideAsk - H * 0.45);
  };

  const frame = (now: number) => {
    const scroll = clamp(scrollY, 0, Math.max(bottom, 1)), time = still ? 2 : now / 1000, passed = lastTime ? now - lastTime : 0;
    if (hero) {
      if (lastScroll < 0 && scroll > H * 0.5) sunrise = 1;
      if (canRise && sunrise < 1) sunrise = Math.min(1, sunrise + (Math.min(passed, 60) / RISE) * (scroll > H * 0.05 ? 3 : 1));
    }
    const dawn = hero ? Math.max(0.5 - 0.5 * Math.cos(Math.PI * sunrise), clamp(scroll / (H * 0.5))) : 1;
    const moving = scroll !== lastScroll || sunrise < 1 || Boolean(hop) || stale;
    speed = still ? 0 : mix(speed, Math.min(Math.abs(scroll - (lastScroll < 0 ? scroll : lastScroll)), 90), 0.12);
    lastScroll = scroll;
    lastTime = now;
    const [sun, colors] = applyHop(passed, sunAt(scroll, dawn), skyAt(scroll, dawn));
    nowSun = sun;
    nowSky = colors;
    // 動きが重い端末では、背景の細かさを下げる
    if (passed && passed < 200) frameTime = mix(frameTime, passed, 0.05);
    if (frameTime > 25 && quality > 0.6 && ++slow > 50) {
      finest = Math.min(density, finest) * 0.75;
      quality *= 0.75;
      slow = 0;
      frameTime = 16;
      paper.resize(W, Math.max(H, skyCanvas.clientHeight || H), quality);
    }
    // 止まって読んでいるあいだは雲がゆっくり流れるだけなので、空は4コマに1回だけ描く
    if (moving || ++tick % 4 === 0) paper.paint(sun, colors, mix(1, 0.55, dawn), time, hero ? hero.size.line - scroll + 30 : H, hero ? 1 - smooth(0.72, 0.95, dawn) : 0);
    stale = false;

    const lift = speed * 0.16, narrow = W < 700;
    const waving = waves.reduce((most, [a, b]) => Math.max(most, smooth(a - H * 0.35, a + H * 0.12, scroll) * (1 - smooth(b - H * 0.85, b - H * 0.45, scroll))), 0);
    if (waving > 0.01 || waved) {
      wc.setTransform(density, 0, 0, density, 0, 0);
      wc.clearRect(0, 0, W, WAVE);
      waved = waving > 0.01;
      write(waveCanvas, "visibility", waved ? "visible" : "hidden");
      if (waved) drawStaff(wc, W, { y: WAVE * 0.4, gap: narrow ? 9 : 13, height: 11 + lift, length: narrow ? 430 : 760, time }, MINT, waving * 0.9, 1.5);
    }
    drawHero(scroll, dawn, time, colors, lift);
    if (scroll > bottom - H * 1.4) {
      const w: Wave = { y: 30, gap: narrow ? 8.5 : 13, height: 9, length: narrow ? 400 : 820, time };
      fc.setTransform(density, 0, 0, density, 0, 0);
      fc.clearRect(0, 0, W, 130);
      fc.fillStyle = NAVY;
      fc.beginPath();
      fc.moveTo(0, 131);
      for (let x = 0; x <= W + 8; x += 8) fc.lineTo(x, 30 + waveY(x, 0, time, 9, w.length));
      fc.lineTo(W + 8, 131);
      fc.fill();
      drawStaff(fc, W, w, MINT, 1, 1.5);
    }
    drawReveals(scroll);
    drawStrings(now, scroll);
    drawHeader(scroll, dawn, colors);
    if (!started) { started = true; root.classList.add("go"); }
    // 「動きを減らす」設定では、朝日と太陽の移動が終わったら止まり、触ったときだけ描き直す
    running = !still || sunrise < 1 || Boolean(hop);
    if (running) requestAnimationFrame(frame);
  };
  const wake = () => {
    if (running) return;
    running = true;
    lastTime = 0;
    requestAnimationFrame(frame);
  };

  /* メニュー */
  const button = $<HTMLButtonElement>("#mb"), menu = $("#menu");
  const toggle = (open: boolean) => {
    document.body.classList.toggle("open", open);
    button?.setAttribute("aria-expanded", String(open));
    button?.setAttribute("aria-label", open ? "閉じる" : "メニュー");
  };
  button?.addEventListener("click", () => toggle(!document.body.classList.contains("open")));
  menu?.addEventListener("click", (event) => { if ((event.target as Element).closest("a")) toggle(false); });
  $("#shade")?.addEventListener("click", () => toggle(false));
  addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !document.body.classList.contains("open")) return;
    toggle(false);
    button?.focus();
  });

  /* 始める */
  layout();
  restore();
  const measure = () => { layout(); wake(); };
  addEventListener("resize", () => {
    // スマホでスクロールすると、アドレスの帯が出入りして高さだけ変わる。そのたびに測り直すと引っかかる
    if (touch && innerWidth === W && Math.abs(innerHeight - H) < 180) bottom = pageHeight - innerHeight;
    else measure();
  });
  new ResizeObserver(() => { if (Math.abs(root.scrollHeight - pageHeight) > 2) measure(); }).observe(document.body);
  document.fonts?.ready.then(measure);
  // 中身を差し替えたとき・タブを切り替えたときに、ほかの部品から呼ばれる
  document.addEventListener("scene:layout", (event) => {
    if ((event as CustomEvent).detail?.hop) startHop();
    measure();
  });
  addEventListener("pagehide", save);
  addEventListener("pageshow", (event) => { if (event.persisted) { restore(); toggle(false); wake(); } });
  if (hero) {
    const ready = Promise.all([document.fonts?.ready, hero.photo.decode().catch(() => undefined)]);
    void Promise.race([ready, new Promise((done) => setTimeout(done, 1800))]).then(() => setTimeout(() => { canRise = true; }, 250));
  }
  if (still) {
    addEventListener("click", () => setTimeout(wake, 60));
    addEventListener("scroll", wake, { passive: true });
  } else listenRipples();
  wake();
}
