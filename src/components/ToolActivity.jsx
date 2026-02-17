import React from "react";
import { Search, FileText, Calendar, Bell, Folder, Loader2 } from "lucide-react";

const TOOL_INFO = {
  web_search: { icon: Search, label: "Searching the web", color: "text-blue-400" },
  read_file: { icon: FileText, label: "Reading file", color: "text-amber-400" },
  write_file: { icon: FileText, label: "Writing file", color: "text-green-400" },
  list_files: { icon: Folder, label: "Listing files", color: "text-amber-400" },
  get_calendar_events: { icon: Calendar, label: "Checking calendar", color: "text-purple-400" },
  create_reminder: { icon: Bell, label: "Creating reminder", color: "text-pink-400" },
};

export default function ToolActivity({ activity }) {
  if (!activity) return null;

  const info = TOOL_INFO[activity.tool] || {
    icon: Loader2,
    label: activity.tool,
    color: "text-surface-300",
  };
  const Icon = info.icon;

  const detail =
    activity.input?.query ||
    activity.input?.path ||
    activity.input?.title ||
    activity.input?.start_date ||
    "";

  return (
    <div className="flex items-center gap-2 px-4 py-2 mx-4 mb-2 bg-surface-800/60 border border-surface-700/50 rounded-lg text-xs">
      <Loader2 size={14} className="animate-spin text-accent-400" />
      <Icon size={14} className={info.color} />
      <span className="text-surface-200">{info.label}</span>
      {detail && (
        <span className="text-surface-300 truncate max-w-[200px]">
          — {detail}
        </span>
      )}
    </div>
  );
}
