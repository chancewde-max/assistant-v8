import React, { useState, useEffect } from "react";
import {
  ArrowLeft, Users, MessageSquare, Search, Mail, Calendar, Inbox,
  TrendingUp, DollarSign, Shield, UserCheck, UserX, Loader2, RefreshCw,
  ChevronDown, Crown,
} from "lucide-react";
import { getAdminDashboard, getAdminUsers, setUserPlan, addAdminUser } from "../services/admin";

function StatCard({ icon: Icon, label, value, sub, color }) {
  return (
    <div className="bg-surface-900 border border-surface-800 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-2">
        <Icon size={16} className={color} />
        <span className="text-xs text-surface-300 uppercase tracking-wider">{label}</span>
      </div>
      <p className="text-2xl font-bold text-surface-100">{value}</p>
      {sub && <p className="text-xs text-surface-300 mt-1">{sub}</p>}
    </div>
  );
}

const TOOL_LABELS = {
  web_search: { label: "Web Search", icon: Search, color: "bg-blue-500/20 text-blue-400" },
  send_email: { label: "Emails Sent", icon: Mail, color: "bg-green-500/20 text-green-400" },
  create_calendar_event: { label: "Calendar Events", icon: Calendar, color: "bg-purple-500/20 text-purple-400" },
  check_inbox: { label: "Inbox Checks", icon: Inbox, color: "bg-cyan-500/20 text-cyan-400" },
  send_sms: { label: "SMS Sent", icon: MessageSquare, color: "bg-orange-500/20 text-orange-400" },
};

const PLAN_COLORS = {
  trial: "bg-amber-500/20 text-amber-400",
  free: "bg-surface-700 text-surface-300",
  pro: "bg-accent-500/20 text-accent-400",
  unlimited: "bg-emerald-500/20 text-emerald-400",
  admin: "bg-red-500/20 text-red-400",
};

export default function AdminPage({ onBack }) {
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState(null);
  const [users, setUsers] = useState([]);
  const [tab, setTab] = useState("overview");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [actionMsg, setActionMsg] = useState("");

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [dash, userList] = await Promise.all([getAdminDashboard(), getAdminUsers()]);
      setDashboard(dash);
      setUsers(userList.users || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSetPlan = async (email, plan) => {
    const result = await setUserPlan(email, plan);
    if (result.success) {
      setActionMsg(`Updated ${email} to ${plan}`);
      loadData();
      setTimeout(() => setActionMsg(""), 3000);
    }
  };

  const handleAddAdmin = async () => {
    if (!newAdminEmail.trim()) return;
    const result = await addAdminUser(newAdminEmail.trim());
    if (result.success) {
      setActionMsg(result.message);
      setNewAdminEmail("");
      loadData();
      setTimeout(() => setActionMsg(""), 3000);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-950 flex items-center justify-center">
        <Loader2 size={32} className="animate-spin text-accent-400" />
      </div>
    );
  }

  const d = dashboard;

  return (
    <div className="min-h-screen bg-surface-950 p-4">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <button onClick={onBack} className="text-surface-300 hover:text-surface-100"><ArrowLeft size={20} /></button>
            <div className="flex items-center gap-2">
              <Shield size={20} className="text-red-400" />
              <h1 className="text-xl font-semibold text-surface-100">Admin Dashboard</h1>
            </div>
          </div>
          <button onClick={loadData} className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-surface-300 hover:text-surface-100 bg-surface-900 rounded-lg border border-surface-800">
            <RefreshCw size={12} /> Refresh
          </button>
        </div>

        {actionMsg && (
          <div className="mb-4 px-4 py-2 bg-green-500/10 border border-green-500/30 rounded-lg text-sm text-green-400">{actionMsg}</div>
        )}

        {/* Tabs */}
        <div className="flex gap-1 mb-6 bg-surface-900 rounded-lg p-1 border border-surface-800 w-fit">
          {[
            { id: "overview", label: "Overview" },
            { id: "users", label: `Users (${d?.overview?.totalUsers || 0})` },
            { id: "tools", label: "Tools & Costs" },
            { id: "admin", label: "Admin" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-1.5 text-sm rounded-md transition-colors ${tab === t.id ? "bg-accent-600 text-white" : "text-surface-300 hover:text-surface-100"}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Overview Tab */}
        {tab === "overview" && d && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <StatCard icon={Users} label="Total Users" value={d.overview.totalUsers} color="text-accent-400" />
              <StatCard icon={UserCheck} label="Active (7d)" value={d.overview.activeUsers} color="text-emerald-400" />
              <StatCard icon={UserX} label="Inactive" value={d.overview.inactiveUsers} color="text-surface-300" />
              <StatCard icon={MessageSquare} label="Total Messages" value={d.overview.totalMessages.toLocaleString()} color="text-blue-400" />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <StatCard icon={TrendingUp} label="Messages (7d)" value={d.overview.messagesLast7Days} color="text-cyan-400" />
              <StatCard icon={Users} label="Signups (7d)" value={d.overview.signupsLast7Days} color="text-green-400" />
              <StatCard icon={DollarSign} label="Est. Total Spend" value={d.costs.estimatedTotalSpend} sub="Claude API + Search" color="text-amber-400" />
              <StatCard icon={DollarSign} label="Est. Monthly" value={d.costs.estimatedMonthlyRun} sub="Based on last 7 days" color="text-red-400" />
            </div>

            {/* Plan breakdown */}
            <div className="bg-surface-900 border border-surface-800 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-surface-100 mb-3">Plan Distribution</h3>
              <div className="flex gap-3 flex-wrap">
                {Object.entries(d.plans).map(([plan, count]) => (
                  <div key={plan} className={`px-3 py-2 rounded-lg text-sm ${PLAN_COLORS[plan] || PLAN_COLORS.free}`}>
                    <span className="font-semibold">{count}</span> {plan}
                  </div>
                ))}
              </div>
            </div>

            {/* Daily chart (simple bar representation) */}
            <div className="bg-surface-900 border border-surface-800 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-surface-100 mb-3">Messages — Last 7 Days</h3>
              <div className="flex items-end gap-1 h-24">
                {d.recentDaily.map((day, i) => {
                  const max = Math.max(...d.recentDaily.map((d) => d.messages || 0), 1);
                  const height = ((day.messages || 0) / max) * 100;
                  return (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1">
                      <span className="text-xs text-surface-300">{day.messages || 0}</span>
                      <div className="w-full bg-accent-500/60 rounded-t" style={{ height: `${Math.max(height, 2)}%` }} />
                      <span className="text-xs text-surface-300/60">{day.date.slice(5)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Users Tab */}
        {tab === "users" && (
          <div className="bg-surface-900 border border-surface-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-surface-800 text-xs text-surface-300 uppercase tracking-wider">
                    <th className="text-left px-4 py-3">User</th>
                    <th className="text-left px-4 py-3">Plan</th>
                    <th className="text-right px-4 py-3">This Month</th>
                    <th className="text-right px-4 py-3">Total</th>
                    <th className="text-left px-4 py-3">Integrations</th>
                    <th className="text-left px-4 py-3">Last Active</th>
                    <th className="text-left px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.email} className="border-b border-surface-800/50 hover:bg-surface-800/30">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {u.role === "admin" && <Crown size={12} className="text-amber-400" />}
                          <span className="text-surface-100">{u.email}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded text-xs ${PLAN_COLORS[u.plan] || PLAN_COLORS.free}`}>{u.plan}</span>
                      </td>
                      <td className="px-4 py-3 text-right text-surface-200">{u.messagesThisMonth}</td>
                      <td className="px-4 py-3 text-right text-surface-200">{u.totalMessages}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          {u.integrations.email && <Mail size={12} className="text-green-400" title="Email" />}
                          {u.integrations.inbox && <Inbox size={12} className="text-cyan-400" title="Inbox" />}
                          {u.integrations.sms && <MessageSquare size={12} className="text-orange-400" title="SMS" />}
                          {u.integrations.calendar && <Calendar size={12} className="text-purple-400" title="Calendar" />}
                          {!u.integrations.email && !u.integrations.inbox && !u.integrations.sms && !u.integrations.calendar && (
                            <span className="text-xs text-surface-300/50">None</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-surface-300">
                        {u.lastActive ? new Date(u.lastActive).toLocaleDateString() : "Never"}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value=""
                          onChange={(e) => { if (e.target.value) handleSetPlan(u.email, e.target.value); }}
                          className="bg-surface-800 border border-surface-700 rounded px-2 py-1 text-xs text-surface-200 outline-none"
                        >
                          <option value="">Change plan...</option>
                          <option value="trial">Trial</option>
                          <option value="free">Free</option>
                          <option value="pro">Pro</option>
                          <option value="unlimited">Unlimited</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tools & Costs Tab */}
        {tab === "tools" && d && (
          <div className="space-y-4">
            <div className="bg-surface-900 border border-surface-800 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-surface-100 mb-4">Tool Usage (All Time)</h3>
              <div className="space-y-3">
                {Object.entries(d.tools).length === 0 && (
                  <p className="text-sm text-surface-300">No tool usage recorded yet.</p>
                )}
                {Object.entries(d.tools)
                  .sort(([, a], [, b]) => b - a)
                  .map(([tool, count]) => {
                    const info = TOOL_LABELS[tool] || { label: tool, icon: MessageSquare, color: "bg-surface-700 text-surface-300" };
                    const Icon = info.icon;
                    const max = Math.max(...Object.values(d.tools), 1);
                    return (
                      <div key={tool} className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${info.color}`}>
                          <Icon size={14} />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-sm text-surface-200">{info.label}</span>
                            <span className="text-sm font-medium text-surface-100">{count.toLocaleString()}</span>
                          </div>
                          <div className="w-full h-1.5 bg-surface-800 rounded-full">
                            <div className="h-1.5 bg-accent-500/60 rounded-full" style={{ width: `${(count / max) * 100}%` }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            <div className="bg-surface-900 border border-surface-800 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-surface-100 mb-3">Cost Breakdown</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-surface-200">
                  <span>Claude API ({d.overview.totalMessages.toLocaleString()} messages × {d.costs.avgCostPerMessage})</span>
                  <span className="font-medium">{d.costs.estimatedTotalSpend}</span>
                </div>
                <div className="flex justify-between text-surface-200">
                  <span>Brave Search ({(d.tools.web_search || 0).toLocaleString()} searches)</span>
                  <span className="font-medium">~${((d.tools.web_search || 0) * 0.001).toFixed(2)}</span>
                </div>
                <div className="border-t border-surface-800 pt-2 flex justify-between text-surface-100 font-semibold">
                  <span>Estimated Monthly Run Rate</span>
                  <span>{d.costs.estimatedMonthlyRun}</span>
                </div>
                <p className="text-xs text-surface-300/60 mt-2">
                  Estimates assume ~500 input + 500 output tokens per message at Sonnet 4 rates ($3/$15 per MTok).
                  Actual costs depend on conversation length and tool usage.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Admin Management Tab */}
        {tab === "admin" && (
          <div className="space-y-4">
            <div className="bg-surface-900 border border-surface-800 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-surface-100 mb-3">Add Admin</h3>
              <p className="text-xs text-surface-300 mb-3">
                Admins get unlimited usage and access to this dashboard.
              </p>
              <div className="flex gap-2">
                <input
                  type="email"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="email@example.com"
                  className="flex-1 bg-surface-800 border border-surface-700 rounded-lg px-3 py-2 text-sm text-surface-100 placeholder:text-surface-300/50 outline-none focus:border-accent-500/50"
                />
                <button
                  onClick={handleAddAdmin}
                  disabled={!newAdminEmail.trim()}
                  className="px-4 py-2 bg-accent-600 hover:bg-accent-500 disabled:bg-surface-700 text-white text-sm font-medium rounded-lg transition-colors"
                >
                  Add Admin
                </button>
              </div>
            </div>

            <div className="bg-surface-900 border border-surface-800 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-surface-100 mb-3">Current Admins</h3>
              <div className="space-y-2">
                {users.filter((u) => u.role === "admin").map((u) => (
                  <div key={u.email} className="flex items-center gap-2 px-3 py-2 bg-surface-800/50 rounded-lg">
                    <Crown size={14} className="text-amber-400" />
                    <span className="text-sm text-surface-200">{u.email}</span>
                    <span className="ml-auto text-xs text-surface-300">
                      {u.totalMessages} messages
                    </span>
                  </div>
                ))}
                {users.filter((u) => u.role === "admin").length === 0 && (
                  <p className="text-sm text-surface-300">
                    Primary admin is set via ADMIN_EMAIL env var: {process.env.ADMIN_EMAIL || "not set"}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
