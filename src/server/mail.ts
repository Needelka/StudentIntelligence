import { appendFileSync } from "node:fs";
import { config } from "./config";

export interface Mail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export class MailError extends Error {}

/** Sends through Resend. Throws MailError on any failure so callers never report a send that did not happen. */
export async function sendMail(m: Mail): Promise<void> {
  if (config.mail.captureFile) {
    appendFileSync(config.mail.captureFile, JSON.stringify(m) + "\n");
    return;
  }
  if (!config.mail.resendKey) throw new MailError("Email sending is not configured on this server.");
  let res: Response;
  try {
    res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.mail.resendKey}`, "content-type": "application/json" },
      body: JSON.stringify({ from: config.mail.from, to: [m.to], subject: m.subject, html: m.html, text: m.text }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new MailError("Could not reach the email provider.");
  }
  if (!res.ok) {
    // The provider's reason (e.g. unverified domain, sandbox recipient) goes to the server log only.
    console.error(`[mail] Resend ${res.status}: ${(await res.text().catch(() => "")).slice(0, 300)}`);
    throw new MailError("The email provider refused to send the message.");
  }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function layout(base: string, heading: string, body: string, cta: { label: string; url: string }, footer: string): string {
  return `<!doctype html><html><body style="margin:0;background:#f6f4ee;padding:32px 12px;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#0a1030">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1.5px solid #0a1030;border-radius:16px">
<tr><td style="padding:28px 32px 8px">
  <img src="${esc(base)}/logo-mark.png" alt="" width="26" height="33" style="vertical-align:middle;border:0">
  <span style="font-size:17px;font-weight:700;vertical-align:middle;margin-left:8px">Student<span style="font-weight:400;color:#6b7899">Rise</span></span>
</td></tr>
<tr><td style="padding:12px 32px 0"><h1 style="margin:0;font-size:26px;line-height:1.2;letter-spacing:-0.02em">${esc(heading)}</h1></td></tr>
<tr><td style="padding:12px 32px 0;font-size:15px;line-height:1.6;color:#3d466b">${body}</td></tr>
<tr><td style="padding:24px 32px"><a href="${esc(cta.url)}" style="display:inline-block;background:#3d63e0;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:13px 24px;border-radius:10px">${esc(cta.label)}</a></td></tr>
<tr><td style="padding:0 32px 28px;font-size:12.5px;line-height:1.6;color:#6b7899">If the button does not work, paste this link into your browser:<br><span style="word-break:break-all">${esc(cta.url)}</span><br><br>${esc(footer)}</td></tr>
</table></td></tr></table></body></html>`;
}

export function verificationMail(to: string, name: string, base: string, token: string): Mail {
  const url = `${base}/verify?token=${encodeURIComponent(token)}`;
  const hi = name ? `Hi ${name}, ` : "";
  return {
    to,
    subject: "Confirm your email for StudentRise",
    html: layout(base, "Confirm your email", `${esc(hi)}one click and your account is ready. The link works for 24 hours.`, { label: "Confirm email", url }, "If you did not create this account, ignore this message. Nothing happens until the link is opened."),
    text: `${hi}confirm your email for StudentRise (link valid for 24 hours):\n${url}\n\nIf you did not create this account, ignore this message.`,
  };
}

export function resetMail(to: string, base: string, token: string): Mail {
  const url = `${base}/reset?token=${encodeURIComponent(token)}`;
  return {
    to,
    subject: "Reset your StudentRise password",
    html: layout(base, "Choose a new password", "Someone asked to reset the password for this address. The link works for one hour and can be used once.", { label: "Reset password", url }, "If this was not you, ignore this message. Your password stays the same."),
    text: `Reset your StudentRise password (link valid for 1 hour, single use):\n${url}\n\nIf this was not you, ignore this message.`,
  };
}
