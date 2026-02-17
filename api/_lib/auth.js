/**
 * Shared utilities for auth and user data.
 * Used by all API endpoints.
 *
 * User data is stored in Vercel KV with the structure:
 *   user:{email}          → { email, plan, role, createdAt, trialEndsAt }
 *   user:{email}:settings → { smtp, imap, sms, google }
 *   user:{email}:usage    → { messagesThisMonth, lastReset }
 *   magic:{token}         → { email, expiresAt }
 *   admin:emails           → ["admin@example.com", ...] (list of admin emails)
 *   stats:users            → ["email1", "email2", ...] (all user emails for listing)
 *   stats:daily:{YYYY-MM-DD} → { messages, signups, tools: { web_search: N, ... } }
 *   stats:total            → { totalMessages, totalUsers, totalToolCalls }
 */

import { Redis } from "@upstash/redis";

const kv = new Redis({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
});
import * as jose from "jose";

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "change-this-to-a-random-secret-in-production"
);
const JWT_ISSUER = "claude-assistant";
const JWT_EXPIRY = "7d";

// ─── Admin Check ─────────────────────────────────────────────────────

export async function isAdmin(email) {
  // Check env var first (primary admin)
  const envAdmin = process.env.ADMIN_EMAIL;
  if (envAdmin && email.toLowerCase() === envAdmin.toLowerCase()) return true;

  // Check KV list (additional admins)
  const adminList = await kv.get("admin:emails");
  if (Array.isArray(adminList)) {
    return adminList.some((a) => a.toLowerCase() === email.toLowerCase());
  }
  return false;
}

export async function addAdmin(email) {
  const adminList = (await kv.get("admin:emails")) || [];
  if (!adminList.includes(email.toLowerCase())) {
    adminList.push(email.toLowerCase());
    await kv.set("admin:emails", adminList);
  }
}

// ─── JWT Auth ────────────────────────────────────────────────────────

export async function createToken(email) {
  const admin = await isAdmin(email);
  return await new jose.SignJWT({ email, role: admin ? "admin" : "user" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setIssuer(JWT_ISSUER)
    .setExpirationTime(JWT_EXPIRY)
    .sign(JWT_SECRET);
}

export async function verifyToken(token) {
  try {
    const { payload } = await jose.jwtVerify(token, JWT_SECRET, {
      issuer: JWT_ISSUER,
    });
    return payload;
  } catch {
    return null;
  }
}

export async function authenticateRequest(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) return null;

  const token = authHeader.replace("Bearer ", "");
  const payload = await verifyToken(token);
  if (!payload?.email) return null;

  return payload.email;
}

export async function authenticateAdmin(req) {
  const email = await authenticateRequest(req);
  if (!email) return null;
  const admin = await isAdmin(email);
  return admin ? email : null;
}

// ─── User CRUD ───────────────────────────────────────────────────────

export async function getUser(email) {
  return await kv.get(`user:${email}`);
}

export async function createUser(email) {
  const now = new Date();
  const trialEnd = new Date(now);
  trialEnd.setDate(trialEnd.getDate() + 14);

  const admin = await isAdmin(email);

  const user = {
    email,
    plan: admin ? "unlimited" : "trial",
    role: admin ? "admin" : "user",
    createdAt: now.toISOString(),
    trialEndsAt: trialEnd.toISOString(),
  };

  await kv.set(`user:${email}`, user);

  await kv.set(`user:${email}:usage`, {
    messagesThisMonth: 0,
    totalMessages: 0,
    lastActive: now.toISOString(),
    lastReset: now.toISOString(),
  });

  // Track in user list for admin dashboard
  await addToUserList(email);

  // Track daily signup
  await trackDailyStat("signups", 1);

  // Track total
  await incrementTotalStat("totalUsers");

  return user;
}

export async function getUserOrCreate(email) {
  let user = await getUser(email);
  if (!user) user = await createUser(email);
  return user;
}

// ─── User Settings ───────────────────────────────────────────────────

export async function getUserSettings(email) {
  const settings = await kv.get(`user:${email}:settings`);
  return settings || {
    smtp: { host: "", port: 587, user: "", pass: "" },
    imap: { host: "imap.gmail.com", user: "", pass: "" },
    sms: { phone: "", carrier: "" },
    google: { clientId: "", clientSecret: "", refreshToken: "" },
  };
}

export async function updateUserSettings(email, updates) {
  const current = await getUserSettings(email);
  const merged = {
    smtp: { ...current.smtp, ...updates.smtp },
    imap: { ...current.imap, ...updates.imap },
    sms: { ...current.sms, ...updates.sms },
    google: { ...current.google, ...updates.google },
  };
  await kv.set(`user:${email}:settings`, merged);
  return merged;
}

// ─── Usage Tracking ──────────────────────────────────────────────────

export async function trackUsage(email, toolsUsed = []) {
  const usage = (await kv.get(`user:${email}:usage`)) || {
    messagesThisMonth: 0,
    totalMessages: 0,
    lastReset: new Date().toISOString(),
  };

  const lastReset = new Date(usage.lastReset);
  const now = new Date();
  if (now.getMonth() !== lastReset.getMonth() || now.getFullYear() !== lastReset.getFullYear()) {
    usage.messagesThisMonth = 0;
    usage.lastReset = now.toISOString();
  }

  usage.messagesThisMonth += 1;
  usage.totalMessages = (usage.totalMessages || 0) + 1;
  usage.lastActive = now.toISOString();

  await kv.set(`user:${email}:usage`, usage);

  // Track global stats
  await trackDailyStat("messages", 1);
  await incrementTotalStat("totalMessages");

  // Track tool usage
  for (const tool of toolsUsed) {
    const toolName = tool.name || tool;
    await trackDailyToolUsage(toolName);
    await incrementTotalStat(`tool:${toolName}`);
  }

  return usage;
}

export async function checkUsageLimit(email) {
  const user = await getUser(email);
  if (!user) return { allowed: false, reason: "User not found" };

  // Admins have unlimited usage
  if (user.role === "admin" || user.plan === "unlimited") {
    const usage = (await kv.get(`user:${email}:usage`)) || { messagesThisMonth: 0 };
    return { allowed: true, plan: "unlimited", used: usage.messagesThisMonth, limit: Infinity };
  }

  const usage = (await kv.get(`user:${email}:usage`)) || { messagesThisMonth: 0 };

  const limits = { trial: 100, free: 50, pro: 5000, unlimited: Infinity };

  let effectivePlan = user.plan;
  if (user.plan === "trial" && new Date() > new Date(user.trialEndsAt)) {
    effectivePlan = "free";
  }

  const limit = limits[effectivePlan] || limits.free;
  const allowed = usage.messagesThisMonth < limit;

  return {
    allowed,
    plan: effectivePlan,
    used: usage.messagesThisMonth,
    limit,
    reason: allowed ? null : `Monthly limit reached (${limit}). Upgrade for more.`,
  };
}

// ─── Magic Link Tokens ──────────────────────────────────────────────

export async function createMagicToken(email) {
  const token = crypto.randomUUID() + "-" + crypto.randomUUID();
  const expiresAt = new Date();
  expiresAt.setMinutes(expiresAt.getMinutes() + 15);

  await kv.set(`magic:${token}`, { email, expiresAt: expiresAt.toISOString() }, { ex: 900 });
  return token;
}

export async function verifyMagicToken(token) {
  const data = await kv.get(`magic:${token}`);
  if (!data) return null;
  if (new Date() > new Date(data.expiresAt)) { await kv.del(`magic:${token}`); return null; }
  await kv.del(`magic:${token}`);
  return data.email;
}

// ─── Analytics Helpers ───────────────────────────────────────────────

async function addToUserList(email) {
  const list = (await kv.get("stats:users")) || [];
  if (!list.includes(email)) {
    list.push(email);
    await kv.set("stats:users", list);
  }
}

export async function getAllUsers() {
  return (await kv.get("stats:users")) || [];
}

async function trackDailyStat(field, increment) {
  const today = new Date().toISOString().split("T")[0];
  const key = `stats:daily:${today}`;
  const daily = (await kv.get(key)) || { messages: 0, signups: 0, tools: {} };
  daily[field] = (daily[field] || 0) + increment;
  await kv.set(key, daily, { ex: 90 * 86400 }); // Keep 90 days
}

async function trackDailyToolUsage(toolName) {
  const today = new Date().toISOString().split("T")[0];
  const key = `stats:daily:${today}`;
  const daily = (await kv.get(key)) || { messages: 0, signups: 0, tools: {} };
  daily.tools = daily.tools || {};
  daily.tools[toolName] = (daily.tools[toolName] || 0) + 1;
  await kv.set(key, daily, { ex: 90 * 86400 });
}

async function incrementTotalStat(field) {
  const totals = (await kv.get("stats:total")) || {};
  totals[field] = (totals[field] || 0) + 1;
  await kv.set("stats:total", totals);
}

export async function getDailyStats(days = 30) {
  const stats = [];
  const now = new Date();
  for (let i = 0; i < days; i++) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    const key = `stats:daily:${date.toISOString().split("T")[0]}`;
    const data = (await kv.get(key)) || { messages: 0, signups: 0, tools: {} };
    stats.push({ date: date.toISOString().split("T")[0], ...data });
  }
  return stats.reverse();
}

export async function getTotalStats() {
  return (await kv.get("stats:total")) || {};
}

export async function getUserDetails(emailList) {
  const users = [];
  for (const email of emailList) {
    const user = await getUser(email);
    const usage = (await kv.get(`user:${email}:usage`)) || {};
    const settings = await getUserSettings(email);

    if (user) {
      users.push({
        email: user.email,
        plan: user.plan,
        role: user.role || "user",
        createdAt: user.createdAt,
        messagesThisMonth: usage.messagesThisMonth || 0,
        totalMessages: usage.totalMessages || 0,
        lastActive: usage.lastActive || user.createdAt,
        integrations: {
          email: !!(settings.smtp.host && settings.smtp.user),
          inbox: !!(settings.imap.user),
          sms: !!(settings.sms.phone),
          calendar: !!(settings.google.refreshToken),
        },
      });
    }
  }
  return users;
}
