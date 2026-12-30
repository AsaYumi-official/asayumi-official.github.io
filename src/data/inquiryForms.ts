// お問い合わせフォームの項目。name は受付側（GAS）の列の名前なので変えない。
export type Field = { name: string; label: string; type?: "email" | "select" | "textarea"; example?: string; required?: boolean };
export type Inquiry = { id: string; label: string; intro?: string; fields: Field[]; confirm?: { name: string; text: string } };

const name: Field = { name: "name", label: "お名前", example: "例：山田 花子", required: true };
const email: Field = { name: "email", label: "メールアドレス", type: "email", example: "例：example@example.com", required: true };
const organization = (example: string): Field => ({ name: "organization", label: "ご所属", example });
const message = (example: string, required = true): Field => ({ name: "message", label: "内容詳細", type: "textarea", example, required });

export const CHOICES = ["あり", "なし", "未定"];
export const AUTOCOMPLETE: Record<string, "name" | "email" | "organization"> = { name: "name", email: "email", organization: "organization" };

export const INQUIRIES: Inquiry[] = [
  {
    id: "performance",
    label: "歌唱依頼",
    fields: [
      name,
      organization("例：○○市民ホール / ○○株式会社"),
      email,
      { name: "preferredDate", label: "希望日時", example: "例：2027年9月 土日午後 / 未定" },
      { name: "venue", label: "会場", example: "例：大阪市内のホール / ○○小学校体育館 / 未定" },
      { name: "budget", label: "ご予算", example: "例：15万円〜（交通費別途） / 未定" },
      { name: "hasPiano", label: "ピアノの有無", type: "select" },
      { name: "hasAudioEquipment", label: "ピアノがない場合、音源を流す設備の有無", type: "select" },
      message("例：式典での歌唱を20分ほどお願いしたいです。対象は約100名です。"),
    ],
    confirm: { name: "acknowledgeAccompanist", text: "ピアノ生演奏の場合、あさゆみと伴奏者を含め、必ず3人以上での演奏となりますことご了承ください。" },
  },
  {
    id: "lesson",
    label: "レッスン／ワークショップ",
    fields: [
      name,
      organization("例：○○合唱団 / 個人"),
      email,
      { name: "preferredDate", label: "希望日時", example: "例：平日夕方 / 土日午前" },
      { name: "lessonPeople", label: "人数", example: "例：1名 / 合唱団20名" },
      { name: "lessonContent", label: "レッスン内容", example: "例：発声、歌曲指導、合唱指導" },
      { name: "lessonPurpose", label: "目的", example: "例：趣味 / 発表会 / 受験" },
      message("例：発表会に向けて発声と歌唱を見てほしいです。", false),
    ],
    confirm: { name: "acknowledgeLessonInstructor", text: "個人レッスンの場合、基本的に男性は旭・女性はゆみが担当しますが、ご希望があればお伝えください。" },
  },
  {
    id: "media",
    label: "メディア／取材",
    fields: [
      name,
      organization("例：○○編集部 / ○○制作会社"),
      { name: "mediaName", label: "媒体名", example: "例：○○新聞 / ○○番組 / Webメディア名" },
      email,
      { name: "publishSchedule", label: "掲載・放送予定日時", example: "例：2026年7月頃 / 未定" },
      message("例：夫婦声楽デュオとしての活動について取材希望です。"),
    ],
  },
  {
    id: "other",
    label: "その他",
    intro: "お問い合わせ内容をできるだけ具体的にお知らせください。",
    fields: [name, organization("例：任意"), email, message("例：ご相談内容をご記入ください。")],
  },
];
