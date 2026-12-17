import type { Lang } from "@/lib/translations";

// Thank-you email sent once, right after a new newsletter sign-up.

const escapeHtml = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const ADDRESS = "2800 Douglas Road, Unit E, Burnaby, B.C. V5C 5B7";
const PHONE = "+1 (604) 568-2867";
const CONTACT = "info-canada@worlddivinelight.org";

export function buildConfirmationEmail(name: string, lang: Lang) {
  const n = escapeHtml(name);

  const copy =
    lang === "ja"
      ? {
          subject: "ご登録ありがとうございます | バンクーバー道場",
          title: "ご登録ありがとうございます",
          greeting: `${n} 様`,
          paragraphs: [
            "バンクーバー道場からのイベントのご案内やお知らせの受け取りに、ご登録いただきありがとうございます。",
            "イベントの開催やお知らせがあるときに、このメールアドレスへお送りします。",
            `配信は、今後お送りするメールの中にあるリンクから、いつでも停止できます。${CONTACT} へご連絡いただいても停止できます。このご登録にお心当たりがない場合も、同じアドレスまでお知らせください。登録を削除いたします。`,
          ],
          sign: "真光（World Divine Light Organization）バンクーバー道場",
          footer: `World Divine Light Organization, Vancouver Spiritual Center, ${ADDRESS}, ${PHONE}`,
        }
      : {
          subject: "Thank you for subscribing | Vancouver Spiritual Center",
          title: "Thank you for subscribing",
          greeting: `Dear ${n},`,
          paragraphs: [
            "Thank you for signing up to receive news and event announcements from the Vancouver Spiritual Center.",
            "We will email you at this address when there are events or updates to share.",
            `You can unsubscribe at any time using the link in any of our emails, or by writing to ${CONTACT}. If you did not sign up, please let us know at the same address and we will remove you.`,
          ],
          sign: "World Divine Light Organization, Vancouver Spiritual Center",
          footer: `World Divine Light Organization, Vancouver Spiritual Center, ${ADDRESS}, ${PHONE}`,
        };

  const html = `<!doctype html>
<html lang="${lang}">
<body style="margin:0;padding:0;background:#F2ECE4;">
  <div style="max-width:560px;margin:0 auto;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Hiragino Sans','Yu Gothic',sans-serif;color:#1C1917;line-height:1.7;">
    <div style="background:#ffffff;border:1px solid #E8E2D8;border-radius:16px;padding:32px 28px;">
      <h1 style="margin:0 0 20px;font-family:Georgia,'Times New Roman','Hiragino Mincho ProN',serif;font-size:24px;line-height:1.3;color:#1C1917;">${copy.title}</h1>
      <p style="margin:0 0 16px;font-size:15px;">${copy.greeting}</p>
      ${copy.paragraphs.map((p) => `<p style="margin:0 0 16px;font-size:15px;color:#4A443E;">${p}</p>`).join("\n      ")}
      <p style="margin:24px 0 0;font-size:14px;color:#1C1917;">${copy.sign}</p>
    </div>
    <p style="margin:20px 8px 0;font-size:12px;color:#6B645C;text-align:center;">${copy.footer}</p>
  </div>
</body>
</html>`;

  const text = [
    copy.greeting.replace(/&amp;/g, "&"),
    "",
    ...copy.paragraphs,
    "",
    copy.sign,
    "",
    copy.footer,
  ].join("\n");

  return { subject: copy.subject, html, text };
}
