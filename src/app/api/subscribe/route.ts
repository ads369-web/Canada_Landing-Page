import { NextResponse } from "next/server";
import { Resend } from "resend";
import { TRANSLATIONS, type Lang } from "@/lib/translations";
import { buildConfirmationEmail } from "@/lib/confirmationEmail";

// Newsletter sign-up. Kept separate from /api/contact (reservation requests).
// Stores the subscriber in (1) a Resend segment, which handles broadcasts and
// unsubscribe links, and (2) a Google Sheet through an Apps Script webhook,
// which keeps a consent record and a CSV-ready list for HubSpot import.

const CONSENT_VERSION = "2026-12-v1";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Stops spreadsheet formula injection when the sheet is opened or exported.
function safeCell(value: string) {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

function splitName(full: string) {
  const parts = full.trim().split(/\s+/);
  return { first: parts[0] ?? "", last: parts.slice(1).join(" ") };
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const lang: Lang = body.language === "ja" ? "ja" : "en";

    // Honeypot: real visitors never fill this hidden field.
    if (body.website) {
      return NextResponse.json({ success: true });
    }

    if (!name || name.length > 100) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }
    if (!EMAIL_RE.test(email) || email.length > 254) {
      return NextResponse.json({ error: "A valid email is required" }, { status: 400 });
    }
    if (body.consent !== true) {
      return NextResponse.json({ error: "Consent is required" }, { status: 400 });
    }

    const { first, last } = splitName(name);
    const consentText = TRANSLATIONS[lang].subscribe.consent;
    const signedUpAt = new Date().toISOString();

    let resendOk = false;
    let sheetOk = false;
    const configured = { resend: false, sheet: false };

    if (process.env.RESEND_API_KEY && process.env.RESEND_SEGMENT_ID) {
      configured.resend = true;
      const resend = new Resend(process.env.RESEND_API_KEY);

      // Resend treats a repeat sign-up as an update and never errors, so check first.
      // A known contact is left untouched, which also keeps anyone who unsubscribed
      // from being re-subscribed by a repeat form submission.
      const existing = await resend.contacts.get(email);
      const alreadyKnown = !existing.error;
      const isNew = existing.error?.statusCode === 404;

      if (alreadyKnown) {
        resendOk = true;
      } else {
        const { error } = await resend.contacts.create({
          email,
          firstName: first,
          lastName: last,
          unsubscribed: false,
          segments: [{ id: process.env.RESEND_SEGMENT_ID }],
        });
        if (!error) {
          resendOk = true;
        } else {
          console.error("Resend contact error:", error);
        }

        // Thank-you email, only for a brand-new contact.
        if (!error && isNew) {
          try {
            const mail = buildConfirmationEmail(name, lang);
            // Sending uses its own send-only key for worlddivinelight.org when set.
            const sender = process.env.RESEND_SEND_API_KEY
              ? new Resend(process.env.RESEND_SEND_API_KEY)
              : resend;
            const { error: mailError } = await sender.emails.send({
              from:
                process.env.RESEND_FROM_EMAIL ||
                "Vancouver Spiritual Center <noreply@worlddivinelight.org>",
              to: email,
              replyTo: process.env.CONTACT_TO_EMAIL || "info-canada@worlddivinelight.org",
              subject: mail.subject,
              html: mail.html,
              text: mail.text,
            });
            if (mailError) console.error("Confirmation email error:", mailError);
          } catch (err) {
            console.error("Confirmation email exception:", err);
          }
        }
      }
    }

    if (process.env.SHEET_WEBHOOK_URL) {
      configured.sheet = true;
      try {
        const res = await fetch(process.env.SHEET_WEBHOOK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(10000),
          body: JSON.stringify({
            secret: process.env.SHEET_WEBHOOK_SECRET ?? "",
            signedUpAt,
            firstName: safeCell(first),
            lastName: safeCell(last),
            email: safeCell(email),
            language: lang,
            consent: "Yes",
            consentText,
            consentVersion: CONSENT_VERSION,
            source: "canada-lp",
          }),
        });
        const json = await res.json().catch(() => null);
        sheetOk = res.ok && json?.ok === true;
        if (!sheetOk) console.error("Sheet webhook rejected:", res.status, json);
      } catch (err) {
        console.error("Sheet webhook error:", err);
      }
    }

    if (!configured.resend && !configured.sheet) {
      console.log("Subscribe (storage not configured):", { name, email, lang });
      return NextResponse.json({ success: true, mocked: true });
    }

    if (resendOk || sheetOk) {
      return NextResponse.json({ success: true });
    }
    return NextResponse.json({ error: "Failed to save subscription" }, { status: 500 });
  } catch (err) {
    console.error("Subscribe API error:", err);
    return NextResponse.json({ error: "Failed to process request" }, { status: 500 });
  }
}
