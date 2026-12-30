// 送信後に画面へ出す文。
export const INQUIRY_SENT = "送信しました。内容を確認のうえ、数日以内にご返信いたします。";
export const INQUIRY_NOT_CONFIRMED = "送信を確認できませんでした。時間をおいて、もう一度お送りください。";

// 受付側(GAS)は、受け付けると {"ok":true,"message":"送信しました。"} を返す。
const isAccepted = (value: unknown) =>
  typeof value === "object" && value !== null && (value as { ok?: unknown }).ok === true;

// 受け付けたと返ったときだけ true にする。
export async function submitInquiry(action: string, data: FormData): Promise<boolean> {
  const body = new URLSearchParams();
  data.forEach((value, key) => {
    if (typeof value === "string") body.append(key, value);
  });
  try {
    const response = await fetch(action, { method: "POST", body });
    return response.ok && isAccepted(await response.json());
  } catch {
    return false;
  }
}
