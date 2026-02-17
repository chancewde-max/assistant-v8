import React, { useState, useEffect, useRef } from "react";
import LoginPage from "./pages/LoginPage";
import SettingsPage from "./pages/SettingsPage";
import AdminPage from "./pages/AdminPage";
import Sidebar from "./components/Sidebar";
import ChatMessage from "./components/ChatMessage";
import ChatInput from "./components/ChatInput";
import { useChat } from "./hooks/useChat";
import { getCurrentUser, verifyMagicLink, logout, isLoggedIn } from "./services/api";
import { Bot, Search, FileText, Mail, Calendar, Inbox, MessageSquare, Loader2 } from "lucide-react";

function WelcomeScreen() {
  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center max-w-lg">
        <div className="w-16 h-16 rounded-2xl bg-accent-500/20 flex items-center justify-center mx-auto mb-6">
          <Bot size={32} className="text-accent-400" />
        </div>
        <h2 className="text-2xl font-semibold text-surface-100 mb-3">Welcome!</h2>
        <p className="text-surface-300 mb-6">Your personal AI assistant is ready. Set up your integrations in Settings, then start chatting.</p>
        <div className="grid grid-cols-3 gap-2 text-left">
          {[
            { icon: Search, label: "Search", color: "text-blue-400" },
            { icon: FileText, label: "PDFs", color: "text-red-400" },
            { icon: Mail, label: "Email", color: "text-green-400" },
            { icon: Calendar, label: "Calendar", color: "text-purple-400" },
            { icon: Inbox, label: "AI Inbox", color: "text-cyan-400" },
            { icon: MessageSquare, label: "SMS", color: "text-orange-400" },
          ].map(({ icon: Icon, label, color }) => (
            <div key={label} className="flex items-center gap-2 p-2.5 rounded-lg bg-surface-900/60 border border-surface-800">
              <Icon size={15} className={color} />
              <span className="text-xs text-surface-200">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [authState, setAuthState] = useState("loading"); // loading, login, app
  const [user, setUser] = useState(null);
  const [usage, setUsage] = useState(null);
  const [page, setPage] = useState("chat"); // chat, settings
  const { messages, isLoading, error, send, clearChat } = useChat();
  const scrollRef = useRef(null);

  // Check for magic link token in URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");

    if (token) {
      window.history.replaceState({}, "", "/");
      verifyMagicLink(token).then((result) => {
        if (result.success) {
          setUser(result.user);
          setAuthState("app");
          loadUserData();
        } else {
          setAuthState("login");
        }
      });
    } else if (isLoggedIn()) {
      loadUserData();
    } else {
      setAuthState("login");
    }
  }, []);

  const loadUserData = async () => {
    try {
      const data = await getCurrentUser();
      if (data) {
        setUser(data.user);
        setUsage(data.usage);
        setAuthState("app");
      } else {
        setAuthState("login");
      }
    } catch {
      setAuthState("login");
    }
  };

  const handleLogout = () => {
    logout();
    setUser(null);
    setUsage(null);
    setAuthState("login");
  };

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  // Loading
  if (authState === "loading") {
    return (
      <div className="min-h-screen bg-surface-950 flex items-center justify-center">
        <Loader2 size={32} className="animate-spin text-accent-400" />
      </div>
    );
  }

  // Login
  if (authState === "login") {
    return <LoginPage onCheckToken={loadUserData} />;
  }

  // Settings
  if (page === "settings") {
    return <SettingsPage onBack={() => setPage("chat")} />;
  }

  // Admin
  if (page === "admin") {
    return <AdminPage onBack={() => setPage("chat")} />;
  }

  // Main chat
  return (
    <div className="flex h-screen bg-surface-950 relative">
      <Sidebar
        user={user}
        usage={usage}
        onClearChat={clearChat}
        onSettings={() => setPage("settings")}
        onAdmin={() => setPage("admin")}
        onLogout={handleLogout}
      />
      <div className="flex-1 flex flex-col min-w-0">
        {messages.length === 0 ? (
          <WelcomeScreen />
        ) : (
          <div ref={scrollRef} className="flex-1 overflow-y-auto">
            <div className="max-w-3xl mx-auto">
              {messages.map((msg, i) => <ChatMessage key={i} message={msg} />)}
              {isLoading && (
                <div className="flex items-center gap-2 px-4 py-4">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 bg-accent-400 rounded-full animate-bounce" />
                    <span className="w-2 h-2 bg-accent-400 rounded-full animate-bounce" style={{ animationDelay: "0.1s" }} />
                    <span className="w-2 h-2 bg-accent-400 rounded-full animate-bounce" style={{ animationDelay: "0.2s" }} />
                  </div>
                  <span className="text-xs text-surface-300">Claude is working...</span>
                </div>
              )}
            </div>
          </div>
        )}
        {error && (
          <div className="mx-4 mb-2 px-4 py-2 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-400">{error}</div>
        )}
        <ChatInput onSend={send} isLoading={isLoading} />
      </div>
    </div>
  );
}
