# あさゆみ公式サイト

東京藝術大学卒の声楽家夫婦デュオ「あさゆみ」の公式サイトです。Astroで生成する静的サイトに、Googleスプレッドシート「あさゆみHP」をブラウザから読み込むCMS機能を組み合わせています。

## 技術構成

- Astro
- 静的サイト / GitHub Pages
- Google Apps Script（Googleスプレッドシートの公開CMS）
- ローカルJSON・Markdownによる通信失敗時のfallback

## ページ構成

- ホーム: `/`
- スケジュール: `/schedule/`
- お知らせ: `/news/`（記事は `/news/記事名/`）
- 活動実績: `/works/`
- プロフィール: `/profile/`
- こどものうた: `/kids/`
- 演奏のご依頼・お問い合わせ: `/request/`（`/contact/` でも同じ内容）
- ショップ: `/shop/`（メニューからは STORES へ直接移動）

## デザインの直し方

| 直したいもの | ファイル |
| --- | --- |
| 空と太陽の色 | `src/data/sky.ts`（各セクションの `data-sky` に色の名前を書く） |
| 太陽の位置と大きさ | 各ページの `data-sun` を付けた要素の位置と大きさ（CSS） |
| 太陽・五線譜・上部メニューの動き | `src/scripts/scene.ts` |
| 音符のメロディー | `src/scripts/staff.ts` |
| 公演・お知らせ・実績の並べ方 | `src/lib/render.ts`（組み立てとブラウザの両方で使う） |
| SNS・ショップ・メンバーシップのURL | `src/data/links.ts` |
| 問い合わせの項目 | `src/data/inquiryForms.ts`（`name` は受付側の列名なので変えない） |
| 歌声の線の数・丸い写真の位置 | `src/data/songLook.json`（動画IDごと。書かなくても表示される） |
| プロフィール本文 | `src/data/profile.json` |
| 見た目全体 | `src/styles/global.css` |

ホームの夜明けは、外から開いたときと読み込み直したときに動き、サイト内のほかのページから戻ったときは省きます。端末で「視差効果を減らす」などを設定している人には、朝日とページを移るときの太陽だけを動かし、波・音符・写真の動きは止めます。

## ローカル起動とビルド

```bash
npm install
npm run dev
npm run check
npm run build
```

## スプレッドシートでの日常更新

スプレッドシートを保存してからサイトを再読み込みすると、最新の公開データが反映されます。通常のコンテンツ更新では、GitHubへのpush・PR・再デプロイは不要です。

| タブ | 更新される場所 | 主な更新内容 |
| --- | --- | --- |
| `Youtube` | ホーム | `latest` で最新動画1件、`featured` で代表動画最大3件 |
| `News` | お知らせ一覧・記事 | お知らせ本文、画像、公開状態 |
| `Works` | ホーム・活動実績 | 活動実績、カテゴリ、画像、公開状態 |
| `Schedule` | ホーム・スケジュール | 次の公演、公演の一覧、カレンダー、公開状態 |

### GAS endpoint

公開CMS endpointは [`src/data/siteApi.json`](src/data/siteApi.json) だけで管理します。必ず次のような `script.google.com/macros/s/.../exec` のURLを保存してください。

```text
https://script.google.com/macros/s/.../exec
```

`script.googleusercontent.com/macros/echo` 形式のURLを `siteApi.json` に保存しないでください。

サイトは `youtube` / `news` / `works` / `schedule` を個別に取得します。`Inquiries` は問い合わせPOST保存専用です。公開CMSのGET対象には含めず、ブラウザ側で読み込み・表示もしません。

### 公開状態と入力値

- `published` は `true`、`"true"`、`"TRUE"`、`1`、`"1"` を公開として扱います。`false`、`"false"`、`"FALSE"`、`0`、`"0"` は非公開です。
- `published` 列がない既存データは後方互換のため表示します。
- `News` の `id` または `slug` は一意にしてください。値がある記事は `/news/detail/?id=...` の詳細ページを開けます。
- `imageUrl` にはブラウザで直接開ける公開画像URLを入力してください。
- リンク・画像URLには `https://`、`http://`、またはサイト内の `/` から始まるパスだけを使用してください。
- 動画は埋め込まず、YouTubeへのリンクとサムネイルだけを表示します。

## fallbackについて

閲覧時にCMSへの通信、HTTP応答、JSON解析に失敗した場合は、直近のビルドで取り込んだ内容を表示します。

公開用のビルド（`npm run build`）中にCMSを取得できない場合は、3回まで試したうえでビルドを失敗させます。古い内容や、お知らせの記事ページが欠けた状態では公開されず、公開中の内容がそのまま残ります。GitHub Actionsの失敗は、時間をおいて `Run workflow` で再実行してください。

次のローカルデータは、開発表示（`npm run dev`）でCMSを取得できないときだけ使います。

- YouTube: `src/data/youtube.json`
- News: `src/content/news/*.md`
- Works: `src/data/works.json`
- Schedule: `src/data/schedule.json`

CMSが正常に空配列を返した場合はfallbackへ戻らず、「お知らせはありません」などの空表示になります。

## GitHub Pagesでの公開

初回公開やサイトコード・デザイン変更時は、`main` へ反映してGitHub Actionsからビルド・デプロイします。日常的なYouTube、News、Works、Scheduleの更新は上記のスプレッドシート運用で行います。

### Schedule の追加5列（既存列は変更不要）

| 列名 | 表示 |
| --- | --- |
| `dateText` | 日時。空欄の場合は既存 `time` |
| `venue` | 会場。既存 `location` と全角空白で連結（同じ地名で始まる場合は venue のみ） |
| `ticket` | チケット。空欄なら行を非表示 |
| `imageUrl` | 公演画像の直接表示可能なURL。空欄・読込失敗時は非表示 |
| `detail` | 詳細説明（小さめの文字） |

列名で取得し、セル内改行を維持します。dateText / venue / ticket / detail のいずれかがある場合は既存 description を表示せず、4列がすべて空欄の場合は既存 time / location / description を表示します。imageUrl だけでも画像は表示します。非公開判定には description と detail の両方を使います。
GAS が追加列を JSON に含めない場合はサイト側だけでは取得できません。GAS は変更せず、公開GETのレスポンスを確認してください。ブラウザの CMS キャッシュ版は3です。
