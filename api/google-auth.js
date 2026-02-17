/**
 * Vercel Serverless Function: /api/google-auth
 *
 * Helper to set up Google Calendar OAuth.
 *
 * Step 1: GET /api/google-auth → Returns auth URL to visit
 * Step 2: After authorizing, Google redirects with a code
 * Step 3: GET /api/google-auth?code=XXXX → Exchanges code for refresh token
 *
 * Save the refresh token as GOOGLE_REFRESH_TOKEN in Vercel env vars.
 */

import { google } from "googleapis";

const REDIRECT_URI = "https://localhost/callback"; // placeholder for manual flow

export default async function handler(req, res) {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = process.env;

  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    return res.status(500).json({
      error: "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET not set",
      setup: {
        step1: "Go to console.cloud.google.com",
        step2: "Create a project and enable Google Calendar API",
        step3: "Create OAuth 2.0 Client ID credentials (type: Web application)",
        step4: "Add https://localhost/callback as an authorized redirect URI",
        step5: "Copy Client ID and Client Secret to Vercel env vars",
      },
    });
  }

  const oauth2Client = new google.auth.OAuth2(
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    REDIRECT_URI
  );

  const code = req.query.code;

  if (code) {
    // Step 3: Exchange authorization code for tokens
    try {
      const { tokens } = await oauth2Client.getToken(code);
      return res.status(200).json({
        success: true,
        message:
          "Copy the refresh_token below and add it as GOOGLE_REFRESH_TOKEN in your Vercel environment variables.",
        refresh_token: tokens.refresh_token,
        note: "Keep this token secret! It grants access to your Google Calendar.",
      });
    } catch (err) {
      return res
        .status(400)
        .json({ error: `Failed to exchange code: ${err.message}` });
    }
  }

  // Step 1: Generate authorization URL
  const authUrl = oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: ["https://www.googleapis.com/auth/calendar.events"],
  });

  return res.status(200).json({
    message: "Visit the URL below to authorize Google Calendar access:",
    auth_url: authUrl,
    next_step:
      "After authorizing, you'll be redirected to a URL with a 'code' parameter. Copy that code and visit /api/google-auth?code=YOUR_CODE to get your refresh token.",
  });
}
