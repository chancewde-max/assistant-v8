# Claude Assistant — AI-Powered Personal Assistant SaaS

A multi-user AI assistant platform built with **React + Vercel + Claude API**. Each user gets their own assistant with personal email, calendar, SMS alerts, and PDF analysis — all managed through a clean admin dashboard.

---

## Features

### For Users
| Feature | Description |
|---|---|
| 💬 **AI Chat** | Conversational assistant powered by Claude Sonnet 4 |
| 🔍 **Web Search** | Real-time search via Brave Search API |
| 📄 **PDF Reader** | Upload and analyze PDF documents |
| 📧 **Send Email** | Compose and send emails via user's own SMTP |
| 📅 **Google Calendar** | Create events directly from chat |
| 📬 **AI Inbox** | Dedicated email inbox the AI monitors for incoming messages |
| 📱 **SMS Alerts** | Text message notifications via free carrier gateways |
| 💬 **Two-Way SMS** | Text commands to the bot and get responses back |
| 🔐 **Magic Link Auth** | Passwordless sign-in via email |

### For Admins
| Feature | Description |
|---|---|
| 📊 **Dashboard** | Real-time analytics and platform overview |
| 👥 **User Management** | View all users, change plans, monitor activity |
| 📈 **Usage Tracking** | Messages per day, signups over time, active vs inactive |
| 🔧 **Tool Analytics** | Breakdown of which tools are used most |
| 💰 **Cost Estimates** | Projected API spend based on actual usage |
| 👑 **Multi-Admin** | Add additional admin accounts from the dashboard |
| ♾️ **Unlimited Usage** | Admin accounts bypass all message limits |

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Vercel (Frontend)                     │
│              React + Tailwind CSS + Vite                 │
├─────────────────────────────────────────────────────────┤
│                 Vercel Serverless Functions              │
│                                                         │
│  /api/auth.js        Magic link login + JWT sessions    │
│  /api/chat.js        Claude AI with per-user tools      │
│  /api/settings.js    Per-user integration settings      │
│  /api/upload.js      PDF upload + text extraction       │
│  /api/admin.js       Admin dashboard analytics          │
│  /api/google-auth.js Google Calendar OAuth helper        │
│  /api/_lib/auth.js   Shared auth, KV, analytics logic   │
├─────────────────────────────────────────────────────────┤
│                    External Services                     │
│                                                         │
│  Upstash   ─── User data, settings, analytics (Redis)   │
│  Anthropic ─── Claude Sonnet 4 (AI brain)               │
│  Brave     ─── Web search (shared across users)         │
│  Gmail     ─── Per-user SMTP/IMAP (each user's own)     │
│  Carrier   ─── SMS via email-to-SMS gateways (free)     │
│  Google    ─── Calendar API (per-user OAuth)             │
└─────────────────────────────────────────────────────────┘
```

### What You Pay For vs What Users Configure

| Cost | Who Pays |
|---|---|
| Claude API (per token) | You (platform owner) |
| Brave Search API | You (free tier: 2,000/month) |
| Vercel hosting | You (free tier available) |
| SMTP email sending | Each user (their own Gmail/provider) |
| AI inbox (IMAP) | Each user (their own Gmail) |
| SMS alerts | Free (carrier email gateways) |
| Google Calendar | Each user (their own Google Cloud project) |

---

## Quick Start

### 1. Prerequisites

- [Vercel account](https://vercel.com) (free tier works)
- [Anthropic API key](https://console.anthropic.com) ($5 free credits for new accounts)
- [Brave Search API key](https://brave.com/search/api/) (free: 2,000 queries/month)
- A Gmail account for sending magic link emails

### 2. Deploy to Vercel

```bash
# Clone / unzip the project
cd claude-assistant-saas

# Push to GitHub
git init
git add -A
git commit -m "Initial deploy"
gh repo create my-assistant --public --push
```

1. Go to [vercel.com/new](https://vercel.com/new)
2. Import your GitHub repo
3. Add environment variables (see below) **before** deploying
4. Click **Deploy**

### 3. Create Upstash Redis Database (free)

1. Go to [upstash.com](https://upstash.com) and create a free account
2. Click **Create Database**
3. Name it (e.g., `claude-assistant`), pick the region closest to your Vercel deployment
4. After creation, go to the **REST API** section
5. Copy `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`
6. Add both as environment variables in Vercel

### 4. Set Environment Variables

In Vercel → Project → **Settings** → **Environment Variables**, add:

#### Required

| Variable | Value | Where to Get It |
|---|---|---|
| `ANTHROPIC_API_KEY` | `sk-ant-api03-...` | [console.anthropic.com](https://console.anthropic.com) |
| `JWT_SECRET` | Any random 64+ character string | Run `openssl rand -hex 32` in terminal |
| `ADMIN_EMAIL` | `your@email.com` | Your email (gets unlimited usage + admin) |
| `SMTP_HOST` | `smtp.gmail.com` | For sending magic link emails |
| `SMTP_PORT` | `587` | TLS port |
| `SMTP_USER` | `your@gmail.com` | Email that sends the magic links |
| `SMTP_PASS` | `xxxx xxxx xxxx xxxx` | Gmail App Password ([how to get one](#gmail-app-password-setup)) |

#### Recommended

| Variable | Value | Notes |
|---|---|---|
| `BRAVE_API_KEY` | `BSA_...` | [brave.com/search/api](https://brave.com/search/api/) — free 2,000/month |

### 5. Redeploy

After adding env vars: **Deployments** → click **⋯** on latest → **Redeploy**.

### 6. Sign In

1. Visit your deployed app URL
2. Enter your admin email
3. Check inbox for the magic link
4. Click it — you're in with unlimited usage + admin dashboard!

---

## Gmail App Password Setup

Google doesn't allow apps to use your regular password. You need an **App Password**:

1. Go to [myaccount.google.com](https://myaccount.google.com)
2. **Security** → **2-Step Verification** → Turn it on if not