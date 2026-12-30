// 中身が変わったことを scene.ts に知らせる。hop を付けると、太陽が新しい位置へ動いていく。
export const refreshScene = (hop = false) => document.dispatchEvent(new CustomEvent("scene:layout", { detail: { hop } }));
