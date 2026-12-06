/* Memoire's website forms -> Resend (Cloudflare Pages Function)
   POST /api/inquiry  JSON { form: "contact" | "rental", fields: { label: value }, website: "" }
   Pages settings -> Variables and Secrets:
     RESEND_API_KEY  (required, secret)
     INQUIRY_TO      (optional, default jspromo.memoires@gmail.com; comma-separated for several)
     INQUIRY_FROM    (optional, default "Memoire's Website <website@memoiresmpls.com>";
                      the domain must be verified in Resend) */
const FORMS = {
  contact: { subject: "Website Message", required: ["Name", "Email", "Message"] },
  rental: { subject: "Event Center Rental Request", required: ["Name", "Phone", "Email", "Event Type", "Event Date", "Guests"] },
};
const ALLOWED = ["Name", "Phone", "Email", "Topic", "Message", "Event Type", "Event Date", "Start Time", "End Time",
  "Guests", "Budget", "Services", "Details"];
const DEFAULT_TO = "jspromo.memoires@gmail.com";
const DEFAULT_FROM = "Memoire's Website <website@memoiresmpls.com>";

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const oneLine = (s) => String(s).replace(/[\r\n]+/g, " ").trim();

export async function onRequestGet({ env }) {
  return json({ ok: true, configured: Boolean(env.RESEND_API_KEY) });
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ ok: false, error: "origin" }, 403);

  let data;
  try { data = await request.json(); } catch (e) { return json({ ok: false, error: "bad_request" }, 400); }
  const form = FORMS[data && data.form];
  if (!form || !data.fields || typeof data.fields !== "object") return json({ ok: false, error: "bad_request" }, 400);
  if (data.website) return json({ ok: true }); // honeypot: pretend it worked

  const fields = {};
  for (const k of ALLOWED) {
    const v = data.fields[k];
    if (typeof v === "string" && v.trim()) fields[k] = v.trim().slice(0, k === "Message" || k === "Details" ? 5000 : 300);
  }
  const missing = form.required.filter((k) => !fields[k]);
  if (missing.length) return json({ ok: false, error: "missing", fields: missing }, 422);
  if (!/^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/.test(fields.Email)) return json({ ok: false, error: "email" }, 422);

  if (!env.RESEND_API_KEY) return json({ ok: false, error: "not_configured" }, 503);

  const keys = Object.keys(fields);
  const text = keys.map((k) => `${k}: ${fields[k]}`).join("\n");
  const rows = keys.map((k) =>
    `<tr><td style="padding:6px 14px 6px 0;vertical-align:top;color:#666;white-space:nowrap"><strong>${esc(k)}</strong></td>` +
    `<td style="padding:6px 0;white-space:pre-wrap">${esc(fields[k])}</td></tr>`).join("");
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111"><h2 style="margin:0 0 12px">${esc(form.subject)}</h2>` +
    `<table style="border-collapse:collapse">${rows}</table>` +
    `<p style="color:#888;font-size:12px;margin-top:18px">Sent from the form on memoiresmpls.com. Reply to this email to answer ${esc(fields.Name)}.</p></div>`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: env.INQUIRY_FROM || DEFAULT_FROM,
      to: (env.INQUIRY_TO || DEFAULT_TO).split(",").map((s) => s.trim()).filter(Boolean),
      reply_to: fields.Email,
      subject: oneLine(`${form.subject} — ${fields.Name}`).slice(0, 200),
      text,
      html,
    }),
  });
  if (!res.ok) {
    console.error("Resend error", res.status, await res.text());
    return json({ ok: false, error: "send_failed" }, 502);
  }
  return json({ ok: true });
}
