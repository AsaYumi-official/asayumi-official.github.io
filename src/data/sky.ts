// 空の色。[上, 中, 下, 海] の順。各セクションの data-sky に名前を書くと、そこで空がその色へ移る。
export type SkyColors = readonly [string, string, string, string];

export const SKY = {
  night: ["#04122e", "#0a2d5b", "#2f6480", "#061c3c"],
  dawn: ["#3b7fa6", "#f3c7a4", "#ee7557", "#b5625a"],
  morning: ["#dff4fc", "#f1f1ea", "#fee6d3", "#fee6d3"],
  lemon: ["#dff4fc", "#f7f7ef", "#fff0b8", "#fff0b8"],
  sunny: ["#ffee8c", "#ffee8c", "#ffee8c", "#ffee8c"],
  white: ["#f4fbfd", "#fbfdfd", "#ffffff", "#ffffff"],
  early: ["#c9edf9", "#f3fafb", "#ffffff", "#ffffff"],
  blue: ["#8fd3ea", "#c1e6ee", "#eaf6ee", "#eaf6ee"],
  pale: ["#a5dcef", "#d9f1f3", "#fff3d9", "#fff3d9"],
  peach: ["#eef8f8", "#fdf6ec", "#fee6d3", "#fee6d3"],
  noon: ["#a9e0f4", "#dff4fc", "#fee6d3", "#fee6d3"],
  kids: ["#7fd0f2", "#c7ecf6", "#fff4c2", "#fff4c2"],
  kidsYellow: ["#fff6cf", "#fff6cf", "#fff1bd", "#fff1bd"],
  kidsPink: ["#ffe9e5", "#ffe9e5", "#fbf1ff", "#fbf1ff"],
} as const satisfies Record<string, SkyColors>;

export type SkyName = keyof typeof SKY;

// 太陽の色。[上, 下]。data-sun に sun か kids を書く。low は夜明けの色。
export const SUN = {
  low: ["#ee5f45", "#f79a5e"],
  sun: ["#ffee8c", "#fff3ae"],
  kids: ["#ffe066", "#ffd23d"],
} as const;
