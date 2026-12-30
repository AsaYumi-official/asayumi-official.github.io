// data-cms="名前" の中身を差し替える。内容が同じときは触らない（画像の読み直しやちらつきを防ぐ）。
import { refreshScene } from "./layoutEvent";

export function createUpdater() {
  const shown = new Map<string, string>();
  // ブラウザが読み取ったあとの書き方にそろえて比べる
  const normalize = (html: string) => {
    const box = document.createElement("template");
    box.innerHTML = html;
    return box.innerHTML;
  };
  // 文節の処理が入る前の、組み立てたときの中身を覚えておく
  document.querySelectorAll<HTMLElement>("[data-cms]").forEach((element) => shown.set(element.dataset.cms || "", element.innerHTML));
  return (name: string, html: string) => {
    const element = document.querySelector<HTMLElement>(`[data-cms="${name}"]`);
    const next = normalize(html);
    if (!element || shown.get(name) === next) return false;
    shown.set(name, next);
    element.innerHTML = html;
    refreshScene();
    return true;
  };
}
