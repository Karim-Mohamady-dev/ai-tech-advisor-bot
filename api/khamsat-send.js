// Vercel Serverless Function — Khamsat requests sender: /api/khamsat-send
// بيستقبل رسائل طلبات خمسات من البوت المحلي وينشرها في قناة @khamsaaty.
//
// الأسرار من متغيرات البيئة في Vercel فقط — ممنوع كتابتها في الكود:
//   KHAMSAT_BOT_TOKEN    توكن بوت خمسات من BotFather
//   khamsaat_requests_bot اسم بديل مقبول لنفس التوكن (الاسم اللي اتحفظ فعليًا)
//   KHAMSAT_SEND_SECRET  كلمة سر مشتركة (اختيارية: لو اتضافت لاحقًا،
//                        الـ POST هيتطلب هيدر x-send-secret مطابق ويتقفل على غيره)
// ملحوظة: الأسماء مختلفة عن TELEGRAM_BOT_TOKEN بتاع بوت AI Tech Advisor
// عشان ميحصلش تعارض بين البوتين في نفس المشروع.
//
// GET  → { ok: true, configured: boolean } من غير كشف أي قيم
// POST { text } → نشر في القناة وإرجاع message_id
//                 (+ هيدر x-send-secret لو KHAMSAT_SEND_SECRET متظبطة)

const CHANNEL = "@khamsaaty";

export default async function handler(req, res) {
  const token = process.env.KHAMSAT_BOT_TOKEN || process.env.khamsaat_requests_bot;
  const secret = process.env.KHAMSAT_SEND_SECRET;

  if (req.method === "GET") {
    return res.status(200).json({ ok: true, configured: Boolean(token) });
  }
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "method_not_allowed" });
  }
  if (!token) {
    return res.status(503).json({ ok: false, error: "not_configured" });
  }
  if (secret && req.headers["x-send-secret"] !== secret) {
    return res.status(401).json({ ok: false, error: "unauthorized" });
  }
  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) {
    return res.status(400).json({ ok: false, error: "missing_text" });
  }
  try {
    const tg = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: CHANNEL,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: false,
      }),
    });
    const data = await tg.json().catch(() => ({}));
    if (!tg.ok || !data.ok) {
      return res.status(502).json({
        ok: false,
        error: "telegram_error",
        telegram_status: tg.status,
        description: data.description || null,
      });
    }
    return res.status(200).json({ ok: true, message_id: data.result && data.result.message_id });
  } catch (err) {
    return res.status(502).json({ ok: false, error: "fetch_failed" });
  }
}
