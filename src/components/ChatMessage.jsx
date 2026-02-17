import React from "react";
import ReactMarkdown from "react-markdown";
import { User, Bot, FileText, Search, Mail, Calendar, StickyNote, Inbox, MessageSquare } from "lucide-react";

const TOOL_ICONS = {
  web_search: { icon: Search, label: "Search", color: "bg-blue-500/20 text-blue-400" },
  send_email: { icon: Mail, label: "Email", color: "bg-green-500/20 text-green-400" },
  create_calendar_event: { icon: Calendar, label: "Calendar", color: "bg-purple-500/20 text-purple-400" },
  save_note: { icon: StickyNote, label: "Note", color: "bg-amber-500/20 text-amber-400" },
  check_inbox: { icon: Inbox, label: "Inbox", color: "bg-cyan-500/20 text-cyan-400" },
  send_sms: { icon: MessageSquare, label: "SMS", color: "bg-orange-500/20 text-orange-400" },
};

export default function ChatMessage({ message }) {
  const isUser = message.role === "user";
  const displayText = message.displayContent || message.content;

  return (
    <div className={`flex gap-3 px-4 py-4 ${isUser ? "" : "bg-surface-900/40"}`}>
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${isUser ? "bg-accent-500/20 text-accent-400" : "bg-emerald-500/20 text-emerald-400"}`}>
        {isUser ? <User size={16} /> : <Bot size={16} />}
      </div>
      <div className="flex-1 min-w-0 pt-0.5">
        <div className="text-xs font-medium text-surface-300 mb-1">{isUser ? "You" : "Claude"}</div>
        {isUser && message.file && (
          <div className="inline-flex items-center gap-1.5 px-2 py-1 mb-2 bg-red-500/10 border border-red-500/20 rounded-md text-xs text-red-400">
            <FileText size={12} />{message.file.name}
          </div>
        )}
        {!isUser && message.toolsUsed?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2">
            {message.toolsUsed.map((tool, i) => {
              const info = TOOL_ICONS[tool.name || tool];
              if (!info) return null;
              const Icon = info.icon;
              return <span key={i} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs ${info.color}`}><Icon size={11} />{info.label}</span>;
            })}
          </div>
        )}
        {isUser ? (
          <p className="text-sm text-surface-100 leading-relaxed whitespace-pre-wrap">{displayText}</p>
        ) : (
          <div className="prose text-sm text-surface-100"><ReactMarkdown>{displayText}</ReactMarkdown></div>
        )}
      </div>
    </div>
  );
}
