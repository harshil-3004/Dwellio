import nodemailer from 'nodemailer';

/**
 * Returns true when minimal SMTP credentials are present in environment variables.
 */
export function isEmailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

/**
 * Send a transactional password reset email via configured SMTP server.
 */
export async function sendPasswordResetEmail({ to, name, resetUrl }) {
  if (!isEmailConfigured()) {
    return { sent: false, reason: 'SMTP not configured' };
  }

  const port = parseInt(process.env.SMTP_PORT, 10) || 587;
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const from = process.env.SMTP_FROM || `"Dwellio" <${process.env.SMTP_USER}>`;
  const displayName = name || 'Roommate';

  await transporter.sendMail({
    from,
    to,
    subject: 'Reset your Dwellio password',
    text: `Hi ${displayName},\n\nUse this link to reset your Dwellio password (valid for 30 minutes):\n${resetUrl}\n\nIf you didn't request this, you can safely ignore this email.`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #F7F4EE; border-radius: 14px; color: #202522;">
        <h2 style="color: #243B36; margin: 0 0 12px;">dwellio</h2>
        <p style="font-size: 14px; line-height: 1.5;">Hi ${displayName},</p>
        <p style="font-size: 14px; line-height: 1.5;">We received a request to reset your password. Click the button below within the next 30 minutes:</p>
        <p style="margin: 22px 0;">
          <a href="${resetUrl}" style="display: inline-block; padding: 12px 20px; background: #243B36; color: #F7F4EE; text-decoration: none; border-radius: 10px; font-weight: 600; font-size: 14px;">Reset Password</a>
        </p>
        <p style="font-size: 12px; color: #7C817B; word-break: break-all;">Or copy this URL: ${resetUrl}</p>
      </div>
    `,
  });

  return { sent: true };
}
