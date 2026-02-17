/**
 * /api/chat — Multi-tenant Claude chat with per-user tool configs
 *
 * Each user's SMTP, IMAP, Calendar, and SMS settings are loaded
 * from Vercel KV so every user has their own integrations.
 *
 * Global env vars still needed:
 *   ANTHROPIC_API_KEY — shared (you pay for API usage)
 *   BRAVE_API_KEY     — shared (search)
 *   JWT_SECRET        — for auth
 */

import nodemailer from "nodemailer";
import { google } from "googleapis";
import {
  authenticateRequest,
  getUserSettings,
  trackUsage,
  checkUsageLimit,
} from "./_lib/auth.js";

const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";

const SYSTEM_PROMPT = `You are a powerful personal AI assistant. Each user has their own email, calendar, and SMS integrations configured.

Tools available:
1. **Web Search** — Brave Search for current information
2. **Send Email** — Send via the user's configured SMTP. ALWAYS confirm details before sending.
3. **Google Calendar** — Create events on the user's calendar.
4. **Check Inbox** — Read emails from the user's AI inbox.
5. **Send SMS** — Text the user via carrier gateway.
6. **Save Note** — Save notes for later.

Guidelines:
- For emails: ALWAYS confirm recipient, subject, and body before sending.
- For calendar: Confirm event details before creating.
- Keep SMS responses very short (under 155 chars).
- When a PDF is uploaded, its content is provided. Answer questions about it.
- If a tool isn't configured, tell the user to set it up in Settings.
- Be concise and helpful. Use markdown formatting.`;

const TOOLS = [
  {
    name: "web_search",
    description: "Search the web using Brave Search.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search query" },
        count: { type: "number", description: "Results count (1-10, default 5)" },
      },
      required: ["query"],
    },
  },
  {
    name: "send_email",
    description: "Send an email via the user's SMTP config. Confirm with user first.",
    input_schema: {
      type: "object",
      properties: {
        to: { type: "string" },
        subject: { type: "string" },
        body: { type: "string" },
        cc: { type: "string", description: "Optional CC addresses" },
      },
      required: ["to", "subject", "body"],
    },
  },
  {
    name: "create_calendar_event",
    description: "Create a Google Calendar event. Confirm details first.",
    input_schema: {
      type: "object",
      properties: {
        summary: { type: "string" },
        description: { type: "string" },
        start_datetime: { type: "string", description: "ISO 8601 with timezone" },
        end_datetime: { type: "string", description: "ISO 8601 (default: +1hr)" },
        location: { type: "string" },
      },
      required: ["summary", "start_datetime"],
    },
  },
  {
    name: "check_inbox",
    description: "Check the user's AI email inbox for new messages.",
    input_schema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "send_sms",
    description: "Send an SMS text to the user's phone.",
    input_schema: {
      type: "object",
      properties: {
        message: { type: "string", description: "SMS text (max 155 chars)" },
      },
      required: ["message"],
    },
  },
  {
    name: "save_note",
    description: "Save a note.",
    input_schema: {
      type: "object",
      properties: {
        title: { type: "string" },
        content: { type: "string" },
      },
      required: ["title", "content"],
    },
  },
];

const CARRIER_GATEWAYS = {
  att: "txt.att.net", tmobile: "tmomail.net", verizon: "vtext.com",
  sprint: "messaging.sprintpcs.com", uscellular: "email.uscc.net",
  boost: "sms.myboostmobile.com", cricket: "sms.cricketwireless.net",
  metro: "mymetropcs.com", mint: "tmomail.net", visible: "vtext.com",
  googlefi: "msg.fi.google.com", xfinity: "vtext.com",
  straight_talk: "vtext.com", consumer_cellular: "mailmymobile.net",
};

// ─── Tool Implementations (per-user settings) ───────────────────────

async function webSearch(query, count = 5) {
  const apiKey = process.env.BRAVE_API_KEY;
  if (!apiKey) return JSON.stringify({ error: "Web search not available. Admin has not configured BRAVE_API_KEY." });

  try {
    const params = new URLSearchParams({ q: query, count: Math.min(count, 10).toString() });
    const res = await fetch(`https://api.search.brave.com/res/v1/web/search?${params}`, {
      headers: { Accept: "application/json", "X-Subscription-Token": apiKey },
    });
    if (!res.ok) return JSON.stringify({ error: `Search error: ${res.status}` });
    const data = await res.json();
    return JSON.stringify({
      results: (data.web?.results || []).map((r) => ({ title: r.title, url: r.url, snippet: r.description })),
    });
  } catch (err) {
    return JSON.stringify({ error: err.message });
  }
}

async function sendEmail(settings, to, subject, body, cc) {
  const { smtp } = settings;
  if (!smtp.host || !smtp.user || !smtp.pass) {
    return JSON.stringify({ error: "Email not configured. Go to Settings → Email to set up SMTP." });
  }
  try {
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port || 587,
      secure: (smtp.port || 587) === 465,
      auth: { user: smtp.user, pass: smtp.pass },
    });
    const opts = { from: smtp.user, to, subject, html: body };
    if (cc) opts.cc = cc;
    const info = await transporter.sendMail(opts);
    return JSON.stringify({ success: true, messageId: info.messageId, to, subject });
  } catch (err) {
    return JSON.stringify({ error: `Email failed: ${err.message}` });
  }
}

async function createCalendarEvent(settings, summary, startDt, endDt, description, location) {
  const { google: gCfg } = settings;
  if (!gCfg.clientId || !gCfg.clientSecret || !gCfg.refreshToken) {
    return JSON.stringify({ error: "Google Calendar not configured. Go to Settings → Calendar." });
  }
  try {
    const oauth2 = new google.auth.OAuth2(gCfg.clientId, gCfg.clientSecret);
    oauth2.setCredentials({ refresh_token: gCfg.refreshToken });
    const cal = google.calendar({ version: "v3", auth: oauth2 });

    if (!endDt) {
      const s = new Date(startDt);
      s.setHours(s.getHours() + 1);
      endDt = s.toISOString();
    }

    const result = await cal.events.insert({
      calendarId: "primary",
      resource: {
        summary, description: description || "", location: location || "",
        start: { dateTime: startDt }, end: { dateTime: endDt },
      },
    });
    return JSON.stringify({ success: true, event: result.data.summary, link: result.data.htmlLink });
  } catch (err) {
    return JSON.stringify({ error: `Calendar error: ${err.message}` });
  }
}

async function checkInbox(settings) {
  const { imap } = settings;
  if (!imap.user || !imap.pass) {
    return JSON.stringify({ error: "AI inbox not configured. Go to Settings → AI Inbox." });
  }
  try {
    const { ImapFlow } = await import("imapflow");
    const client = new ImapFlow({
      host: imap.host || "imap.gmail.com", port: 993, secure: true,
      auth: { user: imap.user, pass: imap.pass }, logger: false,
    });
    await client.connect();
    const lock = await client.getMailboxLock("INBOX");
    try {
      const uids = await client.search({ seen: false }, { uid: true });
      if (!uids?.length) { return JSON.stringify({ new_emails: 0, emails: [] }); }

      const emails = [];
      for (const uid of uids.slice(-10)) {
        try {
          const msg = await client.fetchOne(uid, { uid: true, envelope: true }, { uid: true });
          if (msg?.envelope) {
            emails.push({
              uid, from: msg.envelope.from?.[0]?.address || "unknown",
              subject: msg.envelope.subject || "(no subject)",
              date: msg.envelope.date ? new Date(msg.envelope.date).toISOString() : null,
            });
          }
        } catch {}
      }
      return JSON.stringify({ new_emails: emails.length, emails });
    } finally { lock.release(); }
  } catch (err) {
    return JSON.stringify({ error: `Inbox error: ${err.message}` });
  }
}

async function sendSMS(settings, message) {
  const { sms, smtp } = settings;
  if (!sms.phone || !sms.carrier) {
    return JSON.stringify({ error: "SMS not configured. Go to Settings → SMS Alerts." });
  }
  const gateway = CARRIER_GATEWAYS[sms.carrier];
  if (!gateway) return JSON.stringify({ error: `Unknown carrier: ${sms.carrier}` });
  if (!smtp.host || !smtp.user || !smtp.pass) {
    return JSON.stringify({ error: "Email (SMTP) must be configured to send SMS." });
  }
  try {
    const transporter = nodemailer.createTransport({
      host: smtp.host, port: smtp.port || 587,
      secure: (smtp.port || 587) === 465,
      auth: { user: smtp.user, pass: smtp.pass },
    });
    const truncated = message.length > 155 ? message.slice(0, 155) + "..." : message;
    await transporter.sendMail({ from: smtp.user, to: `${sms.phone}@${gateway}`, subject: "", text: truncated });
    return JSON.stringify({ success: true, message: "SMS sent!" });
  } catch (err) {
    return JSON.stringify({ error: `SMS failed: ${err.message}` });
  }
}

// ─── Tool Router ─────────────────────────────────────────────────────

async function executeTool(name, input, userSettings) {
  switch (name) {
    case "web_search": return await webSearch(input.query, input.count);
    case "send_email": return await sendEmail(userSettings, input.to, input.subject, input.body, input.cc);
    case "create_calendar_event": return await createCalendarEvent(userSettings, input.summary, input.start_datetime, input.end_datetime, input.description, input.location);
    case "check_inbox": return await checkInbox(userSettings);
    case "send_sms": return await sendSMS(userSettings, input.message);
    case "save_note": return JSON.stringify({ success: true, note: { title: input.title, saved_at: new Date().toISOString() } });
    default: return JSON.stringify({ error: `Unknown tool: ${name}` });
  }
}

// ─── Claude API ──────────────────────────────────────────────────────

async function callClaude(apiKey, messages) {
  const res = await fetch(ANTHROPIC_API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: 4096, system: SYSTEM_PROMPT, tools: TOOLS, messages }),
  });
  if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`);
  return res.json();
}

// ─── Main Handler ────────────────────────────────────────────────────

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });

  // Authenticate user
  const email = await authenticateRequest(req);
  if (!email) return res.status(401).json({ error: "Not authenticated. Please sign in." });

  // Check usage limits
  const usageCheck = await checkUsageLimit(email);
  if (!usageCheck.allowed) {
    return res.status(429).json({ error: usageCheck.reason, usage: usageCheck });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return res.status(500).json({ error: "ANTHROPIC_API_KEY not configured" });

  try {
    const { messages } = req.body;
    if (!messages?.length) return res.status(400).json({ error: "messages required" });

    // Load this user's integration settings
    const userSettings = await getUserSettings(email);

    let fullMessages = [...messages];
    let response = await callClaude(apiKey, fullMessages);
    const toolsUsed = [];

    let iterations = 0;
    while (response.stop_reason === "tool_use" && iterations < 10) {
      iterations++;
      fullMessages.push({ role: "assistant", content: response.content });

      const toolResults = [];
      for (const block of response.content) {
        if (block.type === "tool_use") {
          toolsUsed.push({ name: block.name, input: block.input });
          const result = await executeTool(block.name, block.input, userSettings);
          toolResults.push({ type: "tool_result", tool_use_id: block.id, content: result });
        }
      }

      fullMessages.push({ role: "user", content: toolResults });
      response = await callClaude(apiKey, fullMessages);
    }

    // Track usage
    await trackUsage(email, toolsUsed);

    const text = response.content.filter((b) => b.type === "text").map((b) => b.text).join("\n");

    return res.status(200).json({
      response: text,
      tools_used: toolsUsed,
      usage: response.usage,
    });
  } catch (err) {
    console.error("Chat error:", err);
    return res.status(500).json({ error: err.message });
  }
}
