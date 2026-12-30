// シートの内容をHTMLにする。組み立てのときと、ブラウザで最新の内容に差し替えるときの両方で使う。
import {
  byDate, dateRange, dateShort, displayTitle, distinct, groupEvents, homeEvents, isVideo, jstToday, type Group,
} from "./programSchedule";
import { getYoutubeWatchUrl, safeUrl, type CmsNews, type CmsSchedule, type CmsVideo, type CmsWork } from "./siteCmsClient";
import { newsHref } from "./newsPath";
import { linkParts } from "./textLinks";
import songLook from "../data/songLook.json";

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, (c) => ESCAPES[c] || c);
const href = (value: unknown) => esc(safeUrl(value));
const lines = (value: string) => esc(value).replace(/\r?\n/g, "<br>");
// 説明文。シートの1行を1つの段落にし、先頭の ■ や ※ は字下げの外に出す（画面の幅で折れた行と見分けるため）
const noteHtml = (value: string) =>
  `<div class="nt">${value
    .trim()
    .split(/\r?\n/)
    .map((line) => {
      const [, sign, text] = line.trim().match(/^([■□◆◇●○▼▽★☆※・])[ 　]*(.+)$/) || [];
      return sign ? `<p class="mk"><span>${sign}</span>${esc(text)}</p>` : `<p>${esc(line.trim())}</p>`;
    })
    .join("")}</div>`;
const dots = (date: string) => date.replaceAll("-", ".");
const time = (date: string) => `<time datetime="${esc(date)}">${esc(dots(date))}</time>`;
const EXTERNAL = ' target="_blank" rel="noopener noreferrer"';

export const ARROW =
  '<svg viewBox="0 0 30 16" aria-hidden="true"><path d="M0 8h28M21 1l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const ICONS = {
  日時: '<rect x="3" y="5" width="18" height="16" rx="1.5"/><path d="M3 10h18M8 2.5v4M16 2.5v4"/>',
  会場: '<path d="M12 21.5s7-6.6 7-11.6a7 7 0 1 0-14 0c0 5 7 11.6 7 11.6Z"/><circle cx="12" cy="9.8" r="2.4"/>',
  チケット: '<path d="M3 7h18v3.4a1.8 1.8 0 0 0 0 3.4V17H3v-3.2a1.8 1.8 0 0 0 0-3.4ZM14.5 7v10"/>',
};

/* ---------- 公演 ---------- */

const weekday = (date: string) =>
  new Intl.DateTimeFormat("ja-JP", { weekday: "short", timeZone: "Asia/Tokyo" }).format(new Date(`${date}T00:00:00+09:00`));
const yearText = (g: Group) => `${g.first.slice(0, 4)}年`;
const weekdayText = (g: Group) => (g.first === g.last ? `${weekday(g.first)}曜` : `${weekday(g.first)}・${weekday(g.last)}`);
const tag = (label: string) => `<span class="tag${label === "デュオ" ? " d" : ""}">${esc(label)}</span>`;
const places = (g: Group) => distinct(g.rows.map((r) => r.location || "")).filter(Boolean).join("／");

// 題名の文字は変えずに、「―」「──」の前で折り返せるようにする。
export function titleHtml(title: string) {
  const chunks = (title.match(/[^―─]+|[―─]+[^―─]*/g) || [title]).reduce<string[]>((out, part) => {
    if (out.length && /^[―─]+\s*$/.test(part)) out[out.length - 1] += part;
    else out.push(part);
    return out;
  }, []);
  return chunks
    .map((part) => `<span class="b">${esc(part.trim())}</span>${/\s$/.test(part) ? " " : ""}`)
    .join("<wbr>");
}

type EventItem = { id: string; group: Group };
// 公演ごとの id（#ev-2027-01-16）。同じ日に始まる公演が2つあるときは -2 を付ける。
function eventItems(rows: CmsSchedule[]): EventItem[] {
  const used = new Map<string, number>();
  return groupEvents(rows).map((group) => {
    const count = (used.get(group.first) || 0) + 1;
    used.set(group.first, count);
    return { id: `ev-${group.first}${count > 1 ? `-${count}` : ""}`, group };
  });
}

// ホームの「次の公演」。クローズドは出さない。押すと、スケジュールのページのその公演の位置へ移る
export function homeNextHtml(rows: CmsSchedule[]) {
  const all = eventItems(rows);
  return homeEvents(rows)
    .map((g) => {
      const id = all.find(({ group }) => !group.closed && group.title === g.title && group.first === g.first)?.id || "";
      return `<li><a href="/schedule/#${id}"><b>${esc(dateRange(g))}</b><small>${yearText(g)} ${weekdayText(g)}</small><span class="tg">${tag(g.badge)}${esc(places(g))}</span><strong>${titleHtml(displayTitle(g.title))}</strong>${ARROW}</a></li>`;
    })
    .join("");
}

// 「2027年9月4日（土）13:00開演」のように続いているときは、日にちと時間のあいだで改行する。
const splitDate = (text: string) => text.replace(/(\d{1,2}月\d{1,2}日(?:（[^）]*）|\([^)]*\))?)[ 　]*(?=\d{1,2}[:：時])/g, "$1\n");

// 公演や動画の下に置くリンク。右にそろえる
const detailHtml = (urls: string[], label: string) =>
  urls.length ? `<p class="dt">${urls.map((url) => `<a class="btn s" href="${href(url)}"${EXTERNAL}>${label}</a>`).join("")}</p>` : "";

function eventHtml({ id, group: g }: EventItem, sun: boolean) {
  const structured = (r: CmsSchedule) => Boolean(r.dateText || r.venue || r.ticket || r.detail);
  const venue = (r: CmsSchedule) =>
    r.venue ? (r.location && !r.venue.startsWith(r.location) ? `${r.location}　${r.venue}` : r.venue) : r.location || "";
  const day = (r: CmsSchedule) => {
    const text = r.dateText || r.time || "";
    return g.rows.length > 1 && !r.dateText ? `${Number(r.date.slice(-2))}日${text ? ` ${text}` : ""}` : text;
  };
  const values = (pick: (r: CmsSchedule) => string | undefined) => distinct(g.rows.map((r) => pick(r) || "")).filter(Boolean);
  const row = (label: keyof typeof ICONS, items: string[]) =>
    items.length
      ? `<div><dt><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[label]}</svg><span class="vh">${label}</span></dt><dd>${items.map((item) => `<p>${lines(item)}</p>`).join("")}</dd></div>`
      : "";
  const facts = row("日時", values(day).map(splitDate)) + row("会場", values(venue)) + row("チケット", values((r) => r.ticket));
  const texts = values((r) => (structured(r) ? r.detail : r.description));
  const links = values((r) => safeUrl(r.url));
  const images = values((r) => safeUrl(r.imageUrl));
  return `<article class="ev" id="${id}"><div class="dy">${sun ? '<i data-sun="sun"></i>' : ""}<time datetime="${esc(g.first)}"><small>${yearText(g)}</small><b>${esc(dateRange(g))}</b><small>${weekdayText(g)}</small></time></div><div class="hd">${tag(g.badge)}<h2>${titleHtml(displayTitle(g.title))}</h2></div><div class="bd">${images.map((src) => `<img data-cms-image src="${href(src)}" alt="${esc(displayTitle(g.title))}" loading="lazy" decoding="async">`).join("")}${facts ? `<dl>${facts}</dl>` : ""}${texts.map(noteHtml).join("")}</div>${detailHtml(links, "ご予約・詳細はこちら")}</article>`;
}

export function scheduleHtml(rows: CmsSchedule[]) {
  let sun = true;
  return eventItems(rows)
    .map((item) => {
      const g = item.group;
      if (g.closed) {
        const text = distinct(g.rows.map((r) => r.detail || r.description || "")).filter(Boolean).join("\n");
        return `<article class="ev cz" id="${item.id}"><div class="dy"><time datetime="${esc(g.first)}"><small>${yearText(g)}</small><b>${esc(dateRange(g))}</b><small>${weekdayText(g)}</small></time></div><div class="hd"><h2>${titleHtml(displayTitle(g.title))}</h2><p>${esc(places(g))}　${lines(text)}</p></div></article>`;
      }
      const html = eventHtml(item, sun);
      sun = false;
      return html;
    })
    .join("");
}

// カレンダーで印を付ける日 → 公演の id
export function eventDays(rows: CmsSchedule[]) {
  const days: Record<string, string> = {};
  for (const { id, group } of eventItems(rows)) for (const row of group.rows) days[row.date] ??= id;
  return days;
}

// シートに日付入りで登録した動画・配信（あるときだけ出る）
export function streamsHtml(rows: CmsSchedule[]) {
  const today = jstToday();
  return rows
    .filter((r) => r.date >= today && isVideo(r))
    .sort(byDate)
    .map((r) => {
      const url = safeUrl(r.url);
      const text = [r.time, r.location].filter(Boolean).join("　");
      return `<article class="ev"><div class="dy"><time datetime="${esc(r.date)}"><small>${esc(r.date.slice(0, 4))}年</small><b>${esc(dateShort(r.date))}</b><small>${weekday(r.date)}曜</small></time></div><div class="hd"><h2>${titleHtml(r.title)}</h2></div><div class="bd">${text ? `<p>${esc(text)}</p>` : ""}${r.description ? noteHtml(r.description) : ""}</div>${detailHtml(url ? [url] : [], "詳細を見る")}</article>`;
    })
    .join("");
}

/* ---------- 動画 ---------- */

const videoLink = (video: CmsVideo) => safeUrl(getYoutubeWatchUrl(video));
const thumbnail = (video: CmsVideo, extra = "") =>
  video.videoId && /^[\w-]{11}$/.test(video.videoId)
    ? `<img data-youtube src="https://i.ytimg.com/vi/${video.videoId}/hq720.jpg" alt="" loading="lazy" decoding="async" width="1280" height="720"${extra}>`
    : "";
type SongLook = { voices?: number; focus?: string };

export function songsHtml(videos: CmsVideo[]) {
  return videos
    .slice(0, 3)
    .map((video) => {
      const link = videoLink(video);
      if (!link) return "";
      const look = (songLook as Record<string, SongLook>)[video.videoId || ""] || {};
      const voices = look.voices || 2;
      const image = thumbnail(video, ` style="object-position:${look.focus || "50%"} 20%"`);
      return `<li><a href="${href(link)}"${EXTERNAL}><span><strong>${esc(video.title)}</strong>${video.subtitle ? `<small>${esc(video.subtitle)}</small>` : ""}</span>${image ? `<span class="th">${image}</span>` : ""}<svg class="pt" aria-hidden="true">${"<path/>".repeat(voices)}</svg></a></li>`;
    })
    .join("");
}

export function latestVideoHtml(video: CmsVideo | null) {
  const link = video && videoLink(video);
  if (!video || !link) return "";
  const image = thumbnail(video);
  return `<a class="last" href="${href(link)}"${EXTERNAL}>${image ? `<span class="tn">${image}</span>` : ""}<span><small>最新動画</small><strong>${esc(video.title)}</strong></span></a>`;
}

/* ---------- お知らせ ---------- */

export const visibleNews = (items: CmsNews[]) =>
  items.filter((item) => item.title !== "公式サイトを準備中です").sort((a, b) => b.date.localeCompare(a.date));

const newsImage = (item: CmsNews, lazy: boolean) =>
  item.imageUrl
    ? `<span class="ni"><img data-cms-image src="${href(item.imageUrl)}" alt="${esc(item.imageAlt || item.title)}"${lazy ? ' loading="lazy" decoding="async"' : ""}></span>`
    : "";

export function newsListHtml(items: CmsNews[], known: string[], base = "/") {
  const list = visibleNews(items);
  if (!list.length) return '<li class="empty">現在お知らせはありません。</li>';
  return list
    .map((item, i) => {
      const link = newsHref(item, known, base);
      const body = `${newsImage(item, i > 0)}<span class="nt1"><b>${esc(item.title)}</b>${item.summary ? `<span>${esc(item.summary)}</span>` : ""}${time(item.date)}${link ? ARROW : ""}</span>`;
      return `<li${item.imageUrl ? "" : ' class="no"'}>${link ? `<a href="${esc(link)}">${body}</a>` : `<div>${body}</div>`}</li>`;
    })
    .join("");
}

const paragraphHtml = (text: string) =>
  linkParts(text)
    .map((part) => (part.href ? `<a href="${href(part.href)}"${EXTERNAL}>${esc(part.text)}</a>` : lines(part.text)))
    .join("");

export function articleHtml(item: CmsNews) {
  const paragraphs = (item.body || item.summary || "").trim().split(/(?:\r?\n[ \t　]*){2,}/).filter(Boolean);
  return `<div class="ai">${newsImage(item, false)}</div><div class="at"><h1>${esc(item.title)}</h1>${item.summary ? `<p class="as">${esc(item.summary)}</p>` : ""}${time(item.date)}<div class="ab">${paragraphs.map((text) => `<p>${paragraphHtml(text)}</p>`).join("")}</div><div class="bt"><a class="btn w" href="/news/">お知らせ一覧へ戻る ${ARROW}</a><a class="btn" href="/request/#contact-form">お問い合わせ ${ARROW}</a></div></div>`;
}

export const missingArticleHtml = () =>
  `<div class="ai"></div><div class="at"><h1>記事が見つかりません</h1><div class="bt"><a class="btn w" href="/news/">お知らせ一覧へ戻る ${ARROW}</a></div></div>`;

/* ---------- 活動実績 ---------- */

export const WORK_CATEGORIES = ["すべて", "コンサート", "学校・公共施設", "イベント・式典", "メディア出演", "レコーディング"];
// 元の写真の画質が低く、大きく出すと粗く見えるもの
const SMALL_PHOTOS = ["nishi-kokubunji-guest-teacher"];

export function recentWorksHtml(works: CmsWork[]) {
  return works
    .filter((work) => !work.title.includes("クローズド"))
    .slice(0, 12)
    .map((work) => `<li><span>${esc(dots(work.date))}</span><b>${esc(work.title)}</b><span>${esc(work.location || work.category)}</span></li>`)
    .join("");
}

const photoWork = (work: CmsWork, size: string) =>
  `<article class="wi${size}"><figure class="rv"><img data-cms-image src="${href(work.imageUrl)}" alt="${esc(work.title)}の写真" loading="lazy" decoding="async"></figure><div><p class="m">${time(work.date)}<span class="tag">${esc(work.category)}</span></p><h3>${esc(work.title)}</h3>${work.location ? `<p class="l">${esc(work.location)}</p>` : ""}${work.description ? `<p>${lines(work.description)}</p>` : ""}</div></article>`;
const textWork = (work: CmsWork) =>
  `<li>${time(work.date)}<div><h3>${esc(work.title)}</h3>${work.description ? `<p>${lines(work.description)}</p>` : ""}</div><p class="l">${esc(work.location)}</p><span class="tag">${esc(work.category)}</span></li>`;

// 年ごとに見出しを付け、写真のある実績は並べて、ない実績は一覧にする。
export function worksHtml(works: CmsWork[], category = "すべて") {
  const list = works.filter((work) => category === "すべて" || work.category === category);
  if (!list.length) return '<p class="empty">現在活動実績はありません。</p>';
  let html = "";
  let year = "";
  for (let i = 0; i < list.length; ) {
    const current = list[i].date.slice(0, 4);
    if (current !== year) html += `<h2 class="yr">${esc((year = current))}</h2>`;
    const withPhoto = Boolean(list[i].imageUrl);
    const run: CmsWork[] = [];
    while (i < list.length && Boolean(list[i].imageUrl) === withPhoto && list[i].date.startsWith(current)) run.push(list[i++]);
    const size = (work: CmsWork, index: number) =>
      SMALL_PHOTOS.some((name) => work.imageUrl?.includes(name)) ? " sm" : run.length % 2 && !index ? " big" : "";
    html += withPhoto
      ? `<div class="wg">${run.map((work, index) => photoWork(work, size(work, index))).join("")}</div>`
      : `<ul class="wt">${run.map(textWork).join("")}</ul>`;
  }
  return html;
}
