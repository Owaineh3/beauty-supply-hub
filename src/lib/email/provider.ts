// Email provider abstraction.
//
// Every outbound email in the app goes through `sendEmail()` below. When
// EMAIL_API_KEY is not set (the default), emails are written to the console
// and to the `messages` table so the whole product still "works" in a demo
// / local environment without any paid service. When EMAIL_API_KEY is set,
// requests are sent through Resend's HTTP API (https://resend.com — has a
// free tier). Swapping providers later (Postmark, SES, SendGrid...) only
// requires editing this file; nothing else in the app talks to email
// providers directly.

import { db } from "@/db/client";
import { suppressionEntries } from "@/db/schema";
import { eq } from "drizzle-orm";

export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
  text?: string;
  tag?: string; // e.g. "supplier_reminder", "buyer_welcome" — used for suppression + reporting
};

export type SendResult = {
  /** The call completed without error. TRUE for console-mode logging too. */
  ok: boolean;
  /**
   * The message actually reached a mail provider. FALSE in console mode.
   * Persist "we contacted this person" state on `delivered`, never on `ok`.
   */
  delivered: boolean;
  provider: "console" | "resend";
  suppressed?: boolean;
  error?: string;
};

export async function isSuppressed(email: string): Promise<boolean> {
  const [row] = await db
    .select()
    .from(suppressionEntries)
    .where(eq(suppressionEntries.email, email.toLowerCase().trim()))
    .limit(1);
  return !!row;
}

export async function addToSuppressionList(email: string, reason: string) {
  const normalized = email.toLowerCase().trim();
  const existing = await isSuppressed(normalized);
  if (existing) return;
  await db.insert(suppressionEntries).values({ email: normalized, reason });
}

export async function sendEmail(message: EmailMessage): Promise<SendResult> {
  const suppressed = await isSuppressed(message.to);
  if (suppressed) {
    return { ok: false, delivered: false, provider: "console", suppressed: true, error: "Recipient is on the suppression list" };
  }

  const apiKey = process.env.EMAIL_API_KEY;
  const fromAddress = process.env.EMAIL_FROM || "BeautySupply Hub <onboarding@resend.dev>";

  if (!apiKey) {
    // Dev / no-provider-configured fallback: log to console so the flow is
    // fully exercisable without a paid service.
    //
    // IMPORTANT: `delivered: false` is what distinguishes this from a real
    // send. Callers that persist state on the strength of a send (marking an
    // outreach contact "invited", advancing a follow-up step, flagging a
    // buyer request as answered) MUST check `delivered`, not `ok` — otherwise
    // a production deploy with no EMAIL_API_KEY reports hundreds of
    // invitations sent while nothing left the building.
    if (process.env.NODE_ENV === "production") {
      // Never dump recipient addresses and message bodies into a production
      // log stream, which is retained outside the app's own controls.
      console.warn(
        `[email:console] EMAIL_API_KEY is not set — an email to a recipient was NOT sent (tag=${message.tag || "-"}).`
      );
    } else {
      // eslint-disable-next-line no-console
      console.log(
        `\n[email:console] to=${message.to} tag=${message.tag || "-"}\nsubject: ${message.subject}\n${message.text || stripHtml(message.html)}\n`
      );
    }
    return { ok: true, delivered: false, provider: "console" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      return { ok: false, delivered: false, provider: "resend", error: `Resend API error ${res.status}: ${body}` };
    }
    return { ok: true, delivered: true, provider: "resend" };
  } catch (err: any) {
    return { ok: false, delivered: false, provider: "resend", error: err?.message || "Unknown email send error" };
  }
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, "").trim();
}
