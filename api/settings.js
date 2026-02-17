/**
 * /api/settings
 *
 * Per-user settings management:
 *   GET  /api/settings → Get current settings (masked)
 *   POST /api/settings → Update settings
 */

import {
  authenticateRequest,
  getUserSettings,
  updateUserSettings,
} from "./_lib/auth.js";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.status(200).end();

  const email = await authenticateRequest(req);
  if (!email) return res.status(401).json({ error: "Not authenticated" });

  // ── Get Settings ──
  if (req.method === "GET") {
    const settings = await getUserSettings(email);

    // Mask passwords for display
    const safe = {
      smtp: {
        host: settings.smtp.host || "",
        port: settings.smtp.port || 587,
        user: settings.smtp.user || "",
        hasPass: !!settings.smtp.pass,
      },
      imap: {
        host: settings.imap.host || "imap.gmail.com",
        user: settings.imap.user || "",
        hasPass: !!settings.imap.pass,
      },
      sms: {
        phone: settings.sms.phone || "",
        carrier: settings.sms.carrier || "",
      },
      google: {
        clientId: settings.google.clientId || "",
        hasSecret: !!settings.google.clientSecret,
        hasRefreshToken: !!settings.google.refreshToken,
      },
    };

    return res.status(200).json({ settings: safe });
  }

  // ── Update Settings ──
  if (req.method === "POST") {
    const { section, data } = req.body;

    if (!section || !data) {
      return res.status(400).json({ error: "section and data required" });
    }

    const allowedSections = ["smtp", "imap", "sms", "google"];
    if (!allowedSections.includes(section)) {
      return res.status(400).json({ error: `Invalid section. Use: ${allowedSections.join(", ")}` });
    }

    // Validate based on section
    const updates = {};

    switch (section) {
      case "smtp":
        updates.smtp = {
          host: data.host || "",
          port: parseInt(data.port) || 587,
          user: data.user || "",
          pass: data.pass || undefined, // Only update if provided
        };
        // Don't overwrite password with empty string
        if (!data.pass) {
          const current = await getUserSettings(email);
          updates.smtp.pass = current.smtp.pass;
        }
        break;

      case "imap":
        updates.imap = {
          host: data.host || "imap.gmail.com",
          user: data.user || "",
          pass: data.pass || undefined,
        };
        if (!data.pass) {
          const current = await getUserSettings(email);
          updates.imap.pass = current.imap.pass;
        }
        break;

      case "sms":
        updates.sms = {
          phone: (data.phone || "").replace(/\D/g, ""), // digits only
          carrier: (data.carrier || "").toLowerCase(),
        };
        break;

      case "google":
        updates.google = {
          clientId: data.clientId || "",
          clientSecret: data.clientSecret || undefined,
          refreshToken: data.refreshToken || undefined,
        };
        if (!data.clientSecret || !data.refreshToken) {
          const current = await getUserSettings(email);
          if (!data.clientSecret) updates.google.clientSecret = current.google.clientSecret;
          if (!data.refreshToken) updates.google.refreshToken = current.google.refreshToken;
        }
        break;
    }

    const updated = await updateUserSettings(email, updates);

    return res.status(200).json({
      success: true,
      message: `${section} settings updated.`,
    });
  }

  return res.status(405).json({ error: "Method not allowed" });
}
