function getToken() {
  try { return localStorage.getItem("auth_token"); } catch { return null; }
}

function authHeaders() {
  const token = getToken();
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

export async function getAdminDashboard() {
  const res = await fetch("/api/admin?action=dashboard", { headers: authHeaders() });
  if (!res.ok) throw new Error((await res.json()).error || "Access denied");
  return res.json();
}

export async function getAdminUsers() {
  const res = await fetch("/api/admin?action=users", { headers: authHeaders() });
  if (!res.ok) throw new Error((await res.json()).error || "Access denied");
  return res.json();
}

export async function setUserPlan(email, plan) {
  const res = await fetch("/api/admin?action=set_plan", {
    method: "POST", headers: authHeaders(),
    body: JSON.stringify({ email, plan }),
  });
  return res.json();
}

export async function addAdminUser(email) {
  const res = await fetch("/api/admin?action=add_admin", {
    method: "POST", headers: authHeaders(),
    body: JSON.stringify({ email }),
  });
  return res.json();
}
