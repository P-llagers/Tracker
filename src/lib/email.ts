import "server-only";
import nodemailer from "nodemailer";

type Transport = ReturnType<typeof nodemailer.createTransport>;
let transport: Transport | null | undefined;

export function isEmailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

export function emailFromAddress(): string {
  return process.env.EMAIL_FROM || `Thesis Tracker <${process.env.SMTP_USER ?? "not-configured"}>`;
}

function getTransport(): Transport | null {
  if (transport !== undefined) return transport;
  if (!isEmailConfigured()) {
    transport = null;
    return null;
  }
  const port = Number(process.env.SMTP_PORT || 465);
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transport;
}

/** Absolute URL for links inside emails. */
export function appUrl(path = "/"): string {
  const base =
    process.env.APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
    "http://localhost:3000";
  return base.replace(/\/+$/, "") + path;
}

export type OutgoingEmail = { to: string; subject: string; html: string; text: string };

export async function sendEmail(msg: OutgoingEmail): Promise<{ ok: true } | { ok: false; error: string }> {
  const t = getTransport();
  if (!t) {
    console.log(
      `\n──── ✉  Email (SMTP not configured, printing instead) ────\nTo: ${msg.to}\nSubject: ${msg.subject}\n\n${msg.text}\n──────────────────────────────────────────────────────\n`,
    );
    return { ok: true };
  }
  try {
    await t.sendMail({ from: emailFromAddress(), ...msg });
    return { ok: true };
  } catch (err) {
    console.error(`Failed to send email to ${msg.to}:`, err);
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

// ── Template ────────────────────────────────────────────────────────────────

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export type EmailContent = {
  /** Shown above the heading, e.g. "AGOS · Thesis Tracker" */
  brand: string;
  greeting?: string;
  heading: string;
  /** Paragraphs of plain text. */
  body?: string[];
  /** Label / value pairs rendered as a small table. */
  rows?: [string, string][];
  /** Large monospace code (used for sign-in codes). */
  code?: string;
  cta?: { label: string; path: string };
  footer?: string;
};

export function renderEmail(c: EmailContent): { html: string; text: string } {
  const rowsHtml = c.rows?.length
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px">${c.rows
        .map(
          ([k, v]) =>
            `<tr><td style="padding:8px 12px 8px 0;color:#5a6a7e;border-bottom:1px solid #edf0f4;white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="padding:8px 0;color:#0f1c2e;border-bottom:1px solid #edf0f4;font-weight:600">${esc(v)}</td></tr>`,
        )
        .join("")}</table>`
    : "";

  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#f3f6f9">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f6f9;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #dfe5ec;border-radius:12px;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif">
<tr><td style="background:#1d3b5e;color:#ffffff;padding:14px 24px;border-radius:12px 12px 0 0;font-size:13px;font-weight:700;letter-spacing:.3px">${esc(c.brand)}</td></tr>
<tr><td style="padding:24px">
${c.greeting ? `<p style="margin:0 0 8px;color:#5a6a7e;font-size:14px">${esc(c.greeting)}</p>` : ""}
<h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#0f1c2e">${esc(c.heading)}</h1>
${(c.body ?? []).map((p) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.55;color:#24364d">${esc(p)}</p>`).join("")}
${c.code ? `<p style="margin:20px 0;font-family:ui-monospace,Consolas,monospace;font-size:34px;letter-spacing:8px;font-weight:700;color:#1d3b5e">${esc(c.code)}</p>` : ""}
${rowsHtml}
${c.cta ? `<p style="margin:20px 0 4px"><a href="${esc(appUrl(c.cta.path))}" style="display:inline-block;background:#1d3b5e;color:#ffffff;text-decoration:none;padding:11px 18px;border-radius:8px;font-weight:600;font-size:14px">${esc(c.cta.label)}</a></p>` : ""}
</td></tr>
<tr><td style="padding:14px 24px;border-top:1px solid #edf0f4;color:#8a98aa;font-size:12px;line-height:1.5">${esc(
    c.footer ?? "You get this because you're a member of this project. Change which emails you get in the project's Settings.",
  )}</td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    c.greeting,
    c.heading,
    "",
    ...(c.body ?? []),
    c.code ? `\n    ${c.code}\n` : "",
    ...(c.rows ?? []).map(([k, v]) => `${k}: ${v}`),
    c.cta ? `\n${c.cta.label}: ${appUrl(c.cta.path)}` : "",
    "",
    "—",
    c.footer ?? "You get this because you're a member of this project. Change which emails you get in the project's Settings.",
  ]
    .filter((l) => l !== undefined)
    .join("\n");

  return { html, text };
}
