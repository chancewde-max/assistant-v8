import React, { useState, useRef, useEffect } from "react";
import { Send, Paperclip, FileText, X } from "lucide-react";

export default function ChatInput({ onSend, isLoading }) {
  const [input, setInput] = useState("");
  const [file, setFile] = useState(null);
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height =
        Math.min(textareaRef.current.scrollHeight, 160) + "px";
    }
  }, [input]);

  const handleSubmit = () => {
    const trimmed = input.trim();
    if ((!trimmed && !file) || isLoading) return;
    onSend(trimmed, file);
    setInput("");
    setFile(null);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0];
    if (selected) {
      if (!selected.type.includes("pdf")) {
        alert("Only PDF files are supported for now.");
        return;
      }
      if (selected.size > 20 * 1024 * 1024) {
        alert("File too large. Maximum size is 20MB.");
        return;
      }
      setFile(selected);
    }
    // Reset so same file can be re-selected
    e.target.value = "";
  };

  const formatSize = (bytes) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  return (
    <div className="border-t border-surface-800 bg-surface-950 p-4">
      {/* File preview */}
      {file && (
        <div className="max-w-3xl mx-auto mb-2">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-surface-800 border border-surface-700 rounded-lg text-xs">
            <FileText size={14} className="text-red-400" />
            <span className="text-surface-200">{file.name}</span>
            <span className="text-surface-300">({formatSize(file.size)})</span>
            <button
              onClick={() => setFile(null)}
              className="text-surface-300 hover:text-surface-100 ml-1"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      <div className="flex items-end gap-2 max-w-3xl mx-auto bg-surface-900 rounded-xl border border-surface-700 focus-within:border-accent-500/50 transition-colors">
        {/* File upload button */}
        <button
          onClick={() => fileInputRef.current?.click()}
          className="p-3 text-surface-300 hover:text-surface-100 transition-colors"
          title="Upload PDF"
        >
          <Paperclip size={18} />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleFileChange}
          className="hidden"
        />

        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={file ? "Ask about this document..." : "Ask me anything..."}
          rows={1}
          className="flex-1 bg-transparent text-sm text-surface-100 placeholder:text-surface-300 resize-none py-3 outline-none"
        />
        <button
          onClick={handleSubmit}
          disabled={(!input.trim() && !file) || isLoading}
          className="p-3 text-accent-400 hover:text-accent-300 disabled:text-surface-700 transition-colors"
        >
          <Send size={18} />
        </button>
      </div>
      <p className="text-center text-xs text-surface-300 mt-2">
        Shift+Enter for new line • Attach PDFs with 📎 • Powered by Claude
      </p>
    </div>
  );
}
