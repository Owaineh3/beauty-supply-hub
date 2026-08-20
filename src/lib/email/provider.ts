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
  ok: boolean;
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
    return { ok: false, provider: "console", suppressed: true, error: "Recipient is on the suppression list" };
  }

  const apiKey = process.env.EMAIL_API_KEY;
  const fromAddress = process.env.EMAIL_FROM || "BeautySupply Hub <onboarding@resend.dev>";

  if (!apiKey) {
    // Dev / no-provider-configured fallback: log to console so the flow is
    // fully exercisable without a paid service.
    // eslint-disable-next-line no-console
    console.log(
      `\n[email:console] to=${message.to} tag=${message.tag || "-"}\nsubject: ${message.subject}\n${message.text || stripHtml(message.html)}\n`
    );
    return { ok: true, provider: "console" };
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
      return { ok: false, provider: "resend", error: `Resend API error ${res.status}: ${body}` };
    }
    return { ok: true, provider: "resend" };
  } catch (err: any) {
    return { ok: false, provider: "resend", error: err?.message || "Unknown email send error" };
  }
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, "").trim();
}
