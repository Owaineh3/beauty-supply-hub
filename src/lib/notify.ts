import { db } from "@/db/client";
import { notifications, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { sendEmail } from "@/lib/email/provider";
import { genericNotificationEmail } from "@/lib/email/templates";

export async function notifyUser(opts: { userId: string; type: string; title: string; body?: string; link?: string }) {
  await db.insert(notifications).values({
    userId: opts.userId,
    audience: "user",
    type: opts.type,
    title: opts.title,
    body: opts.body,
    link: opts.link,
  });
}

// Admin notifications are stored the same way (audience: "admin", userId
// null) and — when ADMIN_EMAIL is configured — also emailed, so the owner's
// weekly 1-2 hour review can start from either the in-app queue or inbox.
export async function notifyAdmin(opts: { type: string; title: string; body?: string; link?: string }) {
  await db.insert(notifications).values({
    audience: "admin",
    type: opts.type,
    title: opts.title,
    body: opts.body,
    link: opts.link,
  });

  const adminEmail = process.env.ADMIN_EMAIL;
  if (adminEmail) {
    const { subject, html } = genericNotificationEmail({ title: opts.title, body: opts.body || "" });
    await sendEmail({ to: adminEmail, subject, html, tag: `admin_${opts.type}` });
  }
}
