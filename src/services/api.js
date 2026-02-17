/**
 * API Service with JWT auth
 */

function getToken() {
  try { return localStorage.getItem("auth_token"); } catch { return null; }
}

function setToken(token) {
  try { localStorage.setItem("auth_token", token); } catch {}
}

function clearToken() {
  try { localStorage.removeItem("auth_token"); } catch {}
}

function authHeaders() {
  const token = getToken();
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

// ─── Auth ────────────────────────────────────────────────────────────

export async function sendMagicLink(email) {
  const res = await fetch("/api/auth?action=send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  return res.json();
}

export async function verifyMagicLink(token) {
  const res = await fetch("/api/auth?action=verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  const data = await res.json();
  if (data.token) setToken(data.token);
  return data;
}

export async function getCurrentUser() {
  const token = getToken();
  if (!token) return null;

  const res = await fetch("/api/auth?action=me", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) { clearToken(); return null; }
  return res.json();
}

export function logout() {
  clearToken();
}

export function isLoggedIn() {
  return !!getToken();
}

// ─── Chat ────────────────────────────────────────────────────────────

export async function sendMessage(messages) {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ messages: messages.map((m) => ({ role: m.role, content: m.content })) }),
  });

  if (res.status === 401) { clearToken(); throw new Error("Session expired. Please sign in again."); }
  if (res.status === 429) { const d = await res.json(); throw new Error(d.error || "Usage limit reached."); }
  if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.error || `Error ${res.status}`); }

  const data = await res.json();
  return { text: data.response, toolsUsed: data.tools_used || [], usage: data.usage };
}

export async function uploadPDF(file) {
  const formData = new FormData();
  formData.append("file", file);

  const token = getToken();
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch("/api/upload", { method: "POST", headers, body: formData });
  if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.error || "Upload failed"); }
  return res.json();
}

// ─── Settings ────────────────────────────────────────────────────────

export async function getSettings() {
  const res = await fetch("/api/settings", { headers: authHeaders() });
  if (!res.ok) throw new Error("Failed to load settings");
  return res.json();
}

export async function updateSettings(section, data) {
  const res = await fetch("/api/settings", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ section, data }),
  });
  return res.json();
}
