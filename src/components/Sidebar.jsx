import React from "react";
import {
  MessageSquare, Plus, Settings, Search, FileText, Mail, Calendar, Inbox, LogOut, User, Shield,
} from "lucide-react";

export default function Sidebar({ user, usage, onClearChat, onSettings, onAdmin, onLogout }) {
  const planLabels = { trial: "Free Trial", free: "Free", pro: "Pro", unlimited: "Unlimited" };
  const planColors = { trial: "text-amber-400 bg-amber-400/10", free: "text-surface-300 bg-surface-800", pro: "text-accent-400 bg-accent-400/10", unlimited: "text-emerald-400 bg-emerald-400/10" };

  const plan = usage?.plan || user?.plan || "trial";

  return (
    <div className="w-64 bg-surface-900 border-r border-surface-800 flex flex-col h-full shrink-0">
      <div className="p-4 border-b border-surface-800">
        <h1 className="text-base font-semibold text-surface-100 flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-accent-500 flex items-center justify-center"><MessageSquare size={14} className="text-white" /></div>
          Claude Assistant
        </h1>
      </div>

      <div className="p-3">
        <button onClick={onClearChat} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-surface-200 rounded-lg border border-surface-700 hover:bg-surface-800 transition-colors">
          <Plus size={16} />New Chat
        </button>
      </div>

      <div className="px-3 flex-1 overflow-y-auto">
        <p className="text-xs font-medium text-surface-300 uppercase tracking-wider mb-2 px-3">Tools</p>
        <div className="space-y-0.5">
          {[
            { icon: Search, label: "Web Search", color: "text-blue-400" },
            { icon: FileText, label: "PDF Reader", color: "text-red-400" },
            { icon: Mail, label: "Email", color: "text-green-400" },
            { icon: Calendar, label: "Calendar", color: "text-purple-400" },
            { icon: Inbox, label: "AI Inbox", color: "text-cyan-400" },
            { icon: MessageSquare, label: "SMS Alerts", color: "text-orange-400" },
          ].map(({ icon: Icon, label, color }) => (
            <div key={label} className="flex items-center gap-2 px-3 py-1.5 text-sm rounded-lg text-surface-200">
              <Icon size={14} className={color} />{label}
            </div>
          ))}
        </div>

        {/* Usage */}
        {usage && (
          <div className="mt-4 px-3">
            <p className="text-xs font-medium text-surface-300 uppercase tracking-wider mb-2">Usage</p>
            <div className="bg-surface-800/50 rounded-lg p-3">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-surface-300">Messages</span>
                <span className="text-surface-200">{usage.used} / {usage.limit === Infinity ? "∞" : usage.limit}</span>
              </div>
              <div className="w-full h-1.5 bg-surface-700 rounded-full">
                <div
                  className="h-1.5 bg-accent-500 rounded-full transition-all"
                  style={{ width: `${Math.min((usage.used / (usage.limit || 1)) * 100, 100)}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* User section */}
      <div className="p-3 border-t border-surface-800 space-y-1">
        <div className="flex items-center gap-2 px-3 py-2">
          <div className="w-6 h-6 rounded-full bg-accent-500/20 flex items-center justify-center">
            <User size={12} className="text-accent-400" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-surface-200 truncate">{user?.email}</p>
            <span className={`text-xs px-1.5 py-0.5 rounded ${planColors[plan] || planColors.free}`}>
              {planLabels[plan] || plan}
            </span>
          </div>
        </div>

        <button onClick={onSettings} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-surface-300 hover:text-surface-100 rounded-lg hover:bg-surface-800 transition-colors">
          <Settings size={15} />Settings
        </button>
        {(user?.isAdmin || user?.role === "admin") && (
          <button onClick={onAdmin} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-400/80 hover:text-red-400 rounded-lg hover:bg-surface-800 transition-colors">
            <Shield size={15} />Admin Dashboard
          </button>
        )}
        <button onClick={onLogout} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-surface-300 hover:text-red-400 rounded-lg hover:bg-surface-800 transition-colors">
          <LogOut size={15} />Sign Out
        </button>
      </div>
    </div>
  );
}
