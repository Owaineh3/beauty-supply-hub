// Plain, honest transactional/marketing email templates. Kept intentionally
// simple (inline styles, no external template engine) so they render
// correctly in any client without additional dependencies.

const APP_NAME = "BeautySupply Hub";

/**
 * HTML-escapes untrusted text before it is interpolated into an email body.
 * Several templates receive raw public input (contact-form messages, listing
 * reports, buyer names) and previously interpolated it directly, letting an
 * unauthenticated stranger put a working <a href> into a genuine,
 * SPF/DKIM-passing email sent from the platform's own domain.
 */
export function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// CAN-SPAM requires a valid physical postal address in every commercial
// message. Set MAILING_ADDRESS before sending any outreach.
const postalAddress = () => process.env.MAILING_ADDRESS || "";

function wrap(bodyHtml: string, appUrl: string, opts?: { unsubscribeUrl?: string; reason?: string }) {
  return `<!doctype html>
<html>
  <body style="font-family: -apple-system, Segoe UI, Helvetica, Arial, sans-serif; background:#FAF6EE; padding:24px; color:#211D1B;">
    <div style="max-width:560px;margin:0 auto;background:#FDFBF7;border-radius:12px;padding:32px;border:1px solid #E9DCC3;">
      <p style="font-size:13px;letter-spacing:0.08em;text-transform:uppercase;color:#9A5326;margin:0 0 16px;">${APP_NAME}</p>
      ${bodyHtml}
      <p style="margin-top:32px;font-size:12px;color:#786C62;">
        ${opts?.reason || `You're receiving this because of your activity on ${APP_NAME}.`}
        <a href="${opts?.unsubscribeUrl || `${appUrl}/unsubscribe`}" style="color:#786C62;">Unsubscribe</a> at any time.
        ${postalAddress() ? `<br />${esc(postalAddress())}` : ""}
      </p>
    </div>
  </body>
</html>`;
}

const appUrl = () => process.env.PUBLIC_APP_URL || "http://localhost:3000";

/**
 * Cold outreach to a supplier who never opted in. CAN-SPAM applies, so this
 * must carry: an accurate statement of why they received it (the previous
 * "because of your activity on BeautySupply Hub" was false for an imported
 * contact and is exactly the kind of misleading statement the act prohibits),
 * a working one-click unsubscribe, and a physical postal address.
 */
export function supplierInvitationEmail(opts: {
  businessName: string;
  category: string;
  claimUrl: string;
  unsubscribeUrl?: string;
  sourceUrl?: string | null;
}) {
  const subject = `A quick note about ${opts.businessName} on ${APP_NAME}`;
  const html = wrap(
    `<p>Hi there,</p>
     <p>We're building a directory that helps new beauty brands find manufacturers with small minimum orders. We found your company while researching <strong>${esc(opts.category)}</strong>${opts.sourceUrl ? ` (source: ${esc(opts.sourceUrl)})` : ""}.</p>
     <p>You can claim a basic profile and share your capabilities with potential buyers here:</p>
     <p><a href="${opts.claimUrl}" style="display:inline-block;background:#B5652F;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;">Claim your listing</a></p>
     <p>It's free to list, and it takes about 5 minutes.</p>`,
    appUrl(),
    {
      unsubscribeUrl: opts.unsubscribeUrl,
      reason: `You're receiving this one-off message because your business appears in publicly available listings for ${esc(opts.category)}. We are not affiliated with you and will not contact you again if you unsubscribe.`,
    }
  );
  return { subject, html };
}

export function supplierSubmissionConfirmationEmail(opts: { businessName: string; dashboardUrl: string; completeness: number }) {
  const subject = `We received your ${APP_NAME} application`;
  const html = wrap(
    `<p>Thanks for submitting ${esc(opts.businessName)} to ${APP_NAME}.</p>
     <p>Your profile is <strong>${esc(opts.completeness)}% complete</strong> and is now pending review by our team. We'll email you once it's approved.</p>
     <p><a href="${opts.dashboardUrl}">View or complete your profile</a></p>`,
    appUrl()
  );
  return { subject, html };
}

export function supplierIncompleteReminderEmail(opts: { businessName: string; missingFields: string[]; dashboardUrl: string }) {
  const subject = `Finish your ${APP_NAME} listing for ${opts.businessName}`;
  const html = wrap(
    `<p>Your listing for ${esc(opts.businessName)} is still missing a few details:</p>
     <ul>${opts.missingFields.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
     <p><a href="${opts.dashboardUrl}">Finish your profile</a> — completed profiles get more buyer leads.</p>`,
    appUrl()
  );
  return { subject, html };
}

export function adminNewSubmissionNotification(opts: { businessName: string; reviewUrl: string }) {
  return {
    subject: `New supplier submission: ${opts.businessName}`,
    html: wrap(`<p>${esc(opts.businessName)} submitted a new listing.</p><p><a href="${opts.reviewUrl}">Review it</a></p>`, appUrl()),
  };
}

export function buyerWelcomeEmail(opts: { name: string; browseUrl: string }) {
  return {
    subject: `Welcome to ${APP_NAME}`,
    html: wrap(
      `<p>Hi ${esc(opts.name)},</p>
       <p>Welcome to ${APP_NAME}. Find beauty manufacturers that accept small orders, compare their requirements, and launch your brand with less guesswork.</p>
       <p><a href="${opts.browseUrl}">Browse suppliers</a></p>`,
      appUrl()
    ),
  };
}

export function buyerRequestReceivedEmail(opts: { name: string }) {
  return {
    subject: `We're finding suppliers for you`,
    html: wrap(
      `<p>Hi ${esc(opts.name)},</p>
       <p>Thanks for submitting a sourcing request. We've started matching you with relevant suppliers and will follow up as soon as we have responses.</p>`,
      appUrl()
    ),
  };
}

export function buyerRequestUpdateEmail(opts: { name: string; matchCount: number; requestUrl: string }) {
  return {
    subject: `${opts.matchCount} supplier${opts.matchCount === 1 ? "" : "s"} matched to your request`,
    html: wrap(
      `<p>Hi ${esc(opts.name)},</p>
       <p>We matched ${esc(opts.matchCount)} supplier${opts.matchCount === 1 ? "" : "s"} to your sourcing request.</p>
       <p><a href="${opts.requestUrl}">View your matches</a></p>`,
      appUrl()
    ),
  };
}

export function supplierLeadNotificationEmail(opts: { businessName: string; category: string; leadsUrl: string }) {
  return {
    subject: `New buyer lead for ${opts.businessName}`,
    html: wrap(
      `<p>A buyer looking for ${esc(opts.category)} was matched to your profile.</p>
       <p><a href="${opts.leadsUrl}">View the lead</a></p>`,
      appUrl()
    ),
  };
}

export function genericNotificationEmail(opts: { title: string; body: string }) {
  return {
    subject: opts.title,
    html: wrap(`<p>${esc(opts.body)}</p>`, appUrl()),
  };
}
