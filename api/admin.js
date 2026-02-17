/**
 * /api/admin
 *
 * Admin-only endpoints for dashboard analytics and user management.
 *
 *   GET  /api/admin?action=dashboard  → Overview stats
 *   GET  /api/admin?action=users      → All users with details
 *   GET  /api/admin?action=daily      → Daily stats (30 days)
 *   POST /api/admin?action=set_plan   → Change a user's plan
 *   POST /api/admin?action=add_admin  → Add another admin
 */

import {
  authenticateAdmin,
  getAllUsers,
  getUserDetails,
  getDailyStats,
  getTotalStats,
  getUser,
  addAdmin,
} from "./_lib/auth.js";
import { Redis } from "@upstash/redis";

const kv = new Redis({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
});

// Rough cost estimates per message (Sonnet 4, ~500 in + 500 out tokens avg)
const EST_COST_PER_MESSAGE = 0.009; // $0.009 per message avg
const EST_COST_PER_SEARCH = 0.001;  // Brave search is basically free

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.status(200).end();

  // Admin auth required for everything
  const adminEmail = await authenticateAdmin(req);
  if (!adminEmail) {
    return res.status(403).json({ error: "Admin access required." });
  }

  const action = req.query.action || req.body?.action;

  try {
    switch (action) {
      // ── Dashboard Overview ──
      case "dashboard": {
        const totals = await getTotalStats();
        const allEmails = await getAllUsers();
        const daily = await getDailyStats(7); // Last 7 days

        // Calculate active users (active in last 7 days)
        const users = await getUserDetails(allEmails);
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

        const activeUsers = users.filter(
          (u) => u.lastActive && new Date(u.lastActive) > sevenDaysAgo
        ).length;

        const planBreakdown = {};
        for (const u of users) {
          let plan = u.plan;
          if (plan === "trial" && new Date() > new Date(u.trialEndsAt)) plan = "free";
          planBreakdown[plan] = (planBreakdown[plan] || 0) + 1;
        }

        // Tool usage totals
        const toolTotals = {};
        for (const [key, val] of Object.entries(totals)) {
          if (key.startsWith("tool:")) {
            toolTotals[key.replace("tool:", "")] = val;
          }
        }

        // Messages last 7 days
        const messagesLast7 = daily.reduce((sum, d) => sum + (d.messages || 0), 0);
        const signupsLast7 = daily.reduce((sum, d) => sum + (d.signups || 0), 0);

        // Cost estimates
        const totalMessages = totals.totalMessages || 0;
        const totalSearches = toolTotals.web_search || 0;
        const estimatedCost = (totalMessages * EST_COST_PER_MESSAGE) + (totalSearches * EST_COST_PER_SEARCH);
        const monthlyCostEstimate = messagesLast7 > 0
          ? (messagesLast7 / 7) * 30 * EST_COST_PER_MESSAGE
          : 0;

        return res.status(200).json({
          overview: {
            totalUsers: allEmails.length,
            activeUsers,
            inactiveUsers: allEmails.length - activeUsers,
            totalMessages,
            messagesLast7Days: messagesLast7,
            signupsLast7Days: signupsLast7,
          },
          plans: planBreakdown,
          tools: toolTotals,
          costs: {
            estimatedTotalSpend: `$${estimatedCost.toFixed(2)}`,
            estimatedMonthlyRun: `$${monthlyCostEstimate.toFixed(2)}`,
            avgCostPerMessage: `$${EST_COST_PER_MESSAGE}`,
            note: "Estimates based on avg ~500 input + 500 output tokens per message",
          },
          recentDaily: daily,
        });
      }

      // ── All Users ──
      case "users": {
        const allEmails = await getAllUsers();
        const users = await getUserDetails(allEmails);

        // Sort by most recently active
        users.sort((a, b) => new Date(b.lastActive || 0) - new Date(a.lastActive || 0));

        return res.status(200).json({
          total: users.length,
          users,
        });
      }

      // ── Daily Stats (30 days) ──
      case "daily": {
        const days = parseInt(req.query.days) || 30;
        const daily = await getDailyStats(Math.min(days, 90));
        return res.status(200).json({ days: daily.length, daily });
      }

      // ── Set User Plan ──
      case "set_plan": {
        if (req.method !== "POST") return res.status(405).json({ error: "POST required" });

        const { email, plan } = req.body;
        if (!email || !plan) return res.status(400).json({ error: "email and plan required" });

        const validPlans = ["trial", "free", "pro", "unlimited"];
        if (!validPlans.includes(plan)) {
          return res.status(400).json({ error: `Invalid plan. Use: ${validPlans.join(", ")}` });
        }

        const user = await getUser(email);
        if (!user) return res.status(404).json({ error: "User not found" });

        user.plan = plan;
        await kv.set(`user:${email}`, user);

        return res.status(200).json({
          success: true,
          message: `${email} updated to ${plan} plan.`,
        });
      }

      // ── Add Admin ──
      case "add_admin": {
        if (req.method !== "POST") return res.status(405).json({ error: "POST required" });

        const { email } = req.body;
        if (!email) return res.status(400).json({ error: "email required" });

        await addAdmin(email.toLowerCase().trim());

        // Update the user record if they exist
        const user = await getUser(email);
        if (user) {
          user.role = "admin";
          user.plan = "unlimited";
          await kv.set(`user:${email}`, user);
        }

        return res.status(200).json({
          success: true,
          message: `${email} is now an admin.`,
        });
      }

      default:
        return res.status(400).json({
          error: "Invalid action",
          actions: ["dashboard", "users", "daily", "set_plan", "add_admin"],
        });
    }
  } catch (err) {
    console.error("Admin API error:", err);
    return res.status(500).json({ error: err.message });
  }
}
