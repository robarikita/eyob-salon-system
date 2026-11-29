import { env } from "../config/env";
import { logger } from "../utils/logger";

function formatBothTimes(isoOrDate?: Date | string | null): string {
  if (!isoOrDate) return "—";
  const d = new Date(isoOrDate);
  if (isNaN(d.getTime())) return "—";
  // Addis Ababa is UTC+3
  const addis = new Date(d.getTime() + 3 * 3600000);
  const h24 = addis.getUTCHours();
  const min = String(addis.getUTCMinutes()).padStart(2, "0");
  const ethHour = ((h24 - 6 + 12) % 12) || 12;
  const ethPeriod =
    h24 >= 6 && h24 < 12
      ? "ጠዋት / Morning"
      : h24 >= 12 && h24 < 18
      ? "ከሰዓት / Afternoon"
      : "ምሽት / Evening";
  const intlAmPm = h24 >= 12 ? "PM" : "AM";
  const intlHour = h24 % 12 || 12;
  const dateLabel = addis.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  return `${dateLabel} · ${ethHour}:${min} (${ethPeriod}) / ${intlHour}:${min} ${intlAmPm} EAT`;
}

function wrapLuxuryHtml(title: string, subtitleAm: string, bodyHtml: string): string {
  return `
  <div style="background-color:#0E0B09;color:#FAF7F2;font-family:'Helvetica Neue',Arial,sans-serif;padding:32px 16px;">
    <div style="max-width:600px;margin:0 auto;background-color:#181412;border:1px solid #2C2724;border-radius:16px;overflow:hidden;">
      <div style="padding:24px 28px;border-bottom:1px solid #2C2724;text-align:center;">
        <div style="font-size:22px;font-weight:700;letter-spacing:4px;color:#D4AF37;">EYOB BEAUTY SALON</div>
        <div style="font-size:11px;letter-spacing:2px;color:#A8A29E;text-transform:uppercase;margin-top:4px;">${subtitleAm}</div>
      </div>
      <div style="padding:28px;">
        <h2 style="margin:0 0 16px;font-size:20px;color:#D4AF37;">${title}</h2>
        ${bodyHtml}
      </div>
      <div style="padding:18px 28px;border-top:1px solid #2C2724;font-size:11px;color:#78716C;text-align:center;">
        Eyob Women Beauty Salon &amp; Spa · Addis Ababa, Ethiopia
      </div>
    </div>
  </div>`;
}

export class EmailService {
  static async sendEmail(to: string, subject: string, html: string): Promise<void> {
    if (!to || !to.includes("@")) return;

    const apiKey = (env.RESEND_API_KEY || process.env.RESEND_API_KEY || "").trim();
    const from = (env.EMAIL_FROM || process.env.EMAIL_FROM || "Eyob Women Beauty Salon <noreply@eyobsalon.com>").trim();

    if (!apiKey) {
      logger.info({ to, subject }, "[EmailService] RESEND_API_KEY not configured; email logged only.");
      return;
    }

    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ from, to: [to], subject, html }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        logger.warn({ status: res.status, to, subject, errBody }, "[EmailService] Resend API returned non-OK");
      }
    } catch (error) {
      logger.warn({ error, to, subject }, "[EmailService] Failed to dispatch email");
    }
  }

  static async sendPasswordResetEmail(to: string, firstName: string, rawToken: string): Promise<void> {
    const baseUrl = (env.FRONTEND_URL || "https://eyob-salon-system.vercel.app").replace(/\/+$/, "");
    const resetLink = `${baseUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
    const html = wrapLuxuryHtml(
      "Reset Your Password / የይለፍ ቃልዎን ይቀይሩ",
      "Account Security · የመለያ ደህንነት",
      `
        <p style="font-size:14px;line-height:1.6;color:#E7E5E4;">Hello ${firstName || "Guest"},</p>
        <p style="font-size:14px;line-height:1.6;color:#D6D3D1;">
          We received a request to reset your Eyob Beauty Salon password. Click the button below within 1 hour to set a new password.<br/>
          <span style="color:#A8A29E;">የይለፍ ቃልዎን ለመቀየር ከታች ያለውን ቁልፍ ይጫኑ።</span>
        </p>
        <div style="margin:24px 0;text-align:center;">
          <a href="${resetLink}" style="display:inline-block;padding:12px 28px;background-color:#D4AF37;color:#0E0B09;font-weight:700;text-decoration:none;border-radius:999px;font-size:13px;">
            Reset Password / የይለፍ ቃል ቀይር
          </a>
        </div>
        <p style="font-size:12px;color:#A8A29E;word-break:break-all;">Or copy this link: ${resetLink}</p>
      `
    );
    await EmailService.sendEmail(to, "Reset Your Eyob Salon Password", html);
  }

  static async sendBookingCreatedEmail(to: string, booking: any): Promise<void> {
    const baseUrl = (env.FRONTEND_URL || "https://eyob-salon-system.vercel.app").replace(/\/+$/, "");
    const firstStart = booking.items?.[0]?.startTime;
    const deposit = Number(booking.depositRequired || 0);
    const payLink = `${baseUrl}/book/payment/${booking.id}`;
    const html = wrapLuxuryHtml(
      `Booking Reserved (#${booking.bookingNumber})`,
      "ቀጠሮዎ ተመዝግቧል · Reservation Confirmation",
      `
        <p style="font-size:14px;color:#E7E5E4;">
          Branch / ቅርንጫፍ: <strong>${booking.branch?.name || "Eyob Salon"}</strong><br/>
          Scheduled Time / ሰዓት: <strong>${formatBothTimes(firstStart)}</strong><br/>
          Total Tariff / ጠቅላላ ዋጋ: <strong>${Number(booking.totalAmount || 0).toLocaleString()} ETB</strong>
        </p>
        ${
          deposit > 0
            ? `<p style="font-size:13px;color:#D4AF37;margin-top:12px;">
                Required Deposit / ቅድሚያ ክፍያ: <strong>${deposit.toLocaleString()} ETB</strong><br/>
                Please transfer via CBE, Telebirr, or Awash Bank and upload your receipt screenshot.
               </p>
               <div style="margin:20px 0;text-align:center;">
                 <a href="${payLink}" style="display:inline-block;padding:12px 24px;background-color:#D4AF37;color:#0E0B09;font-weight:700;text-decoration:none;border-radius:999px;font-size:13px;">
                   Upload Deposit Receipt / ደረሰኝ ይጫኑ
                 </a>
               </div>`
            : ""
        }
      `
    );
    await EmailService.sendEmail(to, `Eyob Salon Reservation #${booking.bookingNumber}`, html);
  }

  static async sendReceiptStatusEmail(
    to: string,
    booking: any,
    approved: boolean,
    reason?: string
  ): Promise<void> {
    const baseUrl = (env.FRONTEND_URL || "https://eyob-salon-system.vercel.app").replace(/\/+$/, "");
    const actionLink = approved
      ? `${baseUrl}/book/confirmation/${booking.bookingNumber}`
      : `${baseUrl}/book/payment/${booking.id}`;

    const html = wrapLuxuryHtml(
      approved
        ? `Deposit Approved (#${booking.bookingNumber}) / ክፍያዎ ተረጋግጧል`
        : `Deposit Receipt Rejected (#${booking.bookingNumber}) / ደረሰኝ ተመልሷል`,
      approved ? "Appointment Confirmed" : "Action Required",
      approved
        ? `<p style="font-size:14px;color:#D6D3D1;">
            Your deposit of <strong>${Number(booking.depositRequired || 0).toLocaleString()} ETB</strong> has been verified. Your appointment is confirmed!<br/>
            የቅድሚያ ክፍያዎ ተረጋግጧል። ቀጠሮዎ ጸድቋል።
           </p>
           <div style="margin:20px 0;text-align:center;">
             <a href="${actionLink}" style="display:inline-block;padding:12px 24px;background-color:#D4AF37;color:#0E0B09;font-weight:700;text-decoration:none;border-radius:999px;font-size:13px;">
               View Digital QR Pass / የQR ካርድ ይመልከቱ
             </a>
           </div>`
        : `<p style="font-size:14px;color:#FCA5A5;">
            Your deposit receipt could not be verified.<br/>
            Reason / ምክንያት: <strong>${reason || "Unclear receipt or mismatched reference"}</strong>
           </p>
           <div style="margin:20px 0;text-align:center;">
             <a href="${actionLink}" style="display:inline-block;padding:12px 24px;background-color:#D4AF37;color:#0E0B09;font-weight:700;text-decoration:none;border-radius:999px;font-size:13px;">
               Re-upload Receipt / እንደገና ይጫኑ
             </a>
           </div>`
    );
    await EmailService.sendEmail(
      to,
      approved
        ? `Deposit Verified: Booking #${booking.bookingNumber}`
        : `Action Needed: Deposit Receipt #${booking.bookingNumber}`,
      html
    );
  }

  static async sendBookingCancelledEmail(to: string, booking: any, reason?: string): Promise<void> {
    const html = wrapLuxuryHtml(
      `Appointment Cancelled (#${booking.bookingNumber}) / ቀጠሮ ተሰርዟል`,
      "Reservation Update",
      `<p style="font-size:14px;color:#D6D3D1;">
        Your reservation #${booking.bookingNumber} at ${booking.branch?.name || "Eyob Salon"} has been cancelled.<br/>
        ${reason ? `Reason / ምክንያት: ${reason}` : ""}
       </p>`
    );
    await EmailService.sendEmail(to, `Appointment Cancelled #${booking.bookingNumber}`, html);
  }
}

