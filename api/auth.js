/**
 * /api/auth
 *
 * Magic link authentication:
 *   POST /api/auth?action=send   → Sends magic link email
 *   POST /api/auth?action=verify → Verifies token, returns JWT
 *   GET  /api/auth?action=me     → Returns current user info
 */

import nodemailer from "nodemailer";
import {
  createMagicToken,
  verifyMagicToken,
  getUserOrCreate,
  getUser,
  createToken,
  authenticateRequest,
  checkUsageLimit,
  getUserSettings,
  isAdmin,
} from "./_lib/auth.js";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.status(200).end();

  const action = req.query.action || req.body?.action;

  // ── Send Magic Link ──
  if (action === "send" && req.method === "POST") {
    const { email } = req.body;
    if (!email || !email.includes("@")) {
      return res.status(400).json({ error: "Valid email required" });
    }

    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
    if (!SMTP_HOST || !SMTP_USER) {
      return res.status(500).json({ error: "Email sending not configured on server" });
    }

    try {
      const token = await createMagicToken(email.toLowerCase().trim());

      const baseUrl = process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "http://localhost:3000";

      const magicLink = `${baseUrl}?token=${token}`;

      const transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: parseInt(SMTP_PORT || "587"),
        secure: parseInt(SMTP_PORT || "587") === 465,
        auth: { user: SMTP_USER, pass: SMTP_PASS },
      });

      await transporter.sendMail({
        from: `"Claude Assistant" <${SMTP_USER}>`,
        to: email,
        subject: "Your sign-in link — Claude Assistant",
        html: `
          <div style="font-family: -apple-system, sans-serif; max-width: 480px; margin: 0 auto; padding: 40px 20px;">
            <h2 style="color: #1a1d29; margin-bottom: 8px;">Sign in to Claude Assistant</h2>
            <p style="color: #666; margin-bottom: 24px;">Click the button below to sign in. This link expires in 15 minutes.</p>
            <a href="${magicLink}" style="display: inline-block; background: #6366f1; color: white; text-decoration: none; padding: 12px 32px; border-radius: 8px; font-weight: 600;">
              Sign In
            </a>
            <p style="color: #999; font-size: 13px; margin-top: 24px;">
              If you didn't request this, you can safely ignore this email.
            </p>
          </div>
        `,
      });

      return res.status(200).json({
        success: true,
        message: "Magic link sent! Check your email.",
      });
    } catch (err) {
      console.error("Magic link error:", err);
      return res.status(500).json({ error: `Failed to send: ${err.message}` });
    }
  }

  // ── Verify Magic Link Token ──
  if (action === "verify" && req.method === "POST") {
    const { token } = req.body;
    if (!token) return res.status(400).json({ error: "Token required" });

    const email = await verifyMagicToken(token);
    if (!email) {
      return res.status(401).json({ error: "Invalid or expired link. Please request a new one." });
    }

    // Create or get user
    const user = await getUserOrCreate(email);
    const jwt = await createToken(email);

    return res.status(200).json({
      success: true,
      token: jwt,
      user,
    });
  }

  // ── Get Current User ──
  if (action === "me") {
    const email = await authenticateRequest(req);
    if (!email) return res.status(401).json({ error: "Not authenticated" });

    const user = await getUser(email);
    if (!user) return res.status(404).json({ error: "User not found" });

    const adminFlag = await isAdmin(email);
    const usage = await checkUsageLimit(email);
    const settings = await getUserSettings(email);

    // Mask sensitive fields
    const safeSettings = {
      smtp: {
        host: settings.smtp.host,
        user: settings.smtp.user,
        configured: !!(settings.smtp.host && settings.smtp.user && settings.smtp.pass),
      },
      imap: {
        host: settings.imap.host,
        user: settings.imap.user,
        configured: !!(settings.imap.user && settings.imap.pass),
      },
      sms: {
        phone: settings.sms.phone ? "***" + settings.sms.phone.slice(-4) : "",
        carrier: settings.sms.carrier,
        configured: !!(settings.sms.phone && settings.sms.carrier),
      },
      google: {
        configured: !!(settings.google.clientId && settings.google.refreshToken),
      },
    };

    return res.status(200).json({
      user: { ...user, isAdmin: adminFlag },
      usage,
      settings: safeSettings,
    });
  }

  return res.status(400).json({ error: "Invalid action. Use: send, verify, or me" });
}
