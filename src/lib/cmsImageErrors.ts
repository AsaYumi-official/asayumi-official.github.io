// 読み込めない画像は枠ごと消して、文字だけの並びに変える。
function removeBroken(img: HTMLImageElement) {
  const news = img.closest(".nl li");
  const article = img.closest(".ar");
  const work = img.closest(".wi");
  const frame = img.closest(".ni,.wi figure,.th,.tn");
  (frame || img).remove();
  news?.classList.add("no");
  article?.classList.add("no");
  work?.classList.add("noimg");
}
// 大きいサムネイルがない動画は、必ずある小さいサムネイルに替える。
function check(img: HTMLImageElement) {
  if (!img.complete) return;
  if (img.dataset.youtube !== undefined && img.src.includes("/hq720.") && (!img.naturalWidth || img.naturalWidth <= 120)) {
    img.src = img.src.replace("/hq720.", "/mqdefault.");
    return;
  }
  if (!img.naturalWidth) removeBroken(img);
}
export function installCmsImageErrors() {
  const selector = "img[data-cms-image],img[data-youtube]";
  const listen = (event: Event) => {
    if (event.target instanceof HTMLImageElement && event.target.matches(selector)) check(event.target);
  };
  document.addEventListener("error", listen, true);
  document.addEventListener("load", listen, true);
  const scan = () => document.querySelectorAll<HTMLImageElement>(selector).forEach((img) => { if (img.currentSrc) check(img); });
  scan();
  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
}
