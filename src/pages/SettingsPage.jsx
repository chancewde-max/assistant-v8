import React, { useState, useEffect } from "react";
import {
  Mail,
  Inbox,
  MessageSquare,
  Calendar,
  Save,
  Loader2,
  CheckCircle,
  ArrowLeft,
  Shield,
} from "lucide-react";
import { getSettings, updateSettings } from "../services/api";

function SettingCard({ icon: Icon, title, color, children, onSave, saving, saved }) {
  return (
    <div className="bg-surface-900 border border-surface-800 rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Icon size={18} className={color} />
          <h3 className="text-sm font-semibold text-surface-100">{title}</h3>
        </div>
        <button
          onClick={onSave}
          disabled={saving}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-accent-600 hover:bg-accent-500 disabled:bg-surface-700 text-white text-xs font-medium rounded-lg transition-colors"
        >
          {saving ? <Loader2 size={12} className="animate-spin" /> : saved ? <CheckCircle size={12} /> : <Save size={12} />}
          {saving ? "Saving..." : saved ? "Saved!" : "Save"}
        </button>
      </div>
      {children}
    </div>
  );
}

function Input({ label, value, onChange, type = "text", placeholder, help }) {
  return (
    <div className="mb-3">
      <label className="block text-xs text-surface-300 mb-1">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-surface-800 border border-surface-700 rounded-lg px-3 py-2 text-sm text-surface-100 placeholder:text-surface-300/50 outline-none focus:border-accent-500/50"
      />
      {help && <p className="text-xs text-surface-300/60 mt-1">{help}</p>}
    </div>
  );
}

function Select({ label, value, onChange, options, help }) {
  return (
    <div className="mb-3">
      <label className="block text-xs text-surface-300 mb-1">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-surface-800 border border-surface-700 rounded-lg px-3 py-2 text-sm text-surface-100 outline-none focus:border-accent-500/50"
      >
        <option value="">Select...</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
      {help && <p className="text-xs text-surface-300/60 mt-1">{help}</p>}
    </div>
  );
}

const CARRIERS = [
  { value: "att", label: "AT&T" },
  { value: "tmobile", label: "T-Mobile" },
  { value: "verizon", label: "Verizon" },
  { value: "sprint", label: "Sprint" },
  { value: "cricket", label: "Cricket" },
  { value: "metro", label: "Metro by T-Mobile" },
  { value: "mint", label: "Mint Mobile" },
  { value: "visible", label: "Visible" },
  { value: "googlefi", label: "Google Fi" },
  { value: "boost", label: "Boost Mobile" },
  { value: "uscellular", label: "US Cellular" },
  { value: "xfinity", label: "Xfinity Mobile" },
];

export default function SettingsPage({ onBack }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({});
  const [saved, setSaved] = useState({});

  const [smtp, setSmtp] = useState({ host: "", port: "587", user: "", pass: "" });
  const [imap, setImap] = useState({ host: "imap.gmail.com", user: "", pass: "" });
  const [sms, setSms] = useState({ phone: "", carrier: "" });
  const [gcal, setGcal] = useState({ clientId: "", clientSecret: "", refreshToken: "" });

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const { settings } = await getSettings();
      setSmtp({ host: settings.smtp.host, port: String(settings.smtp.port || 587), user: settings.smtp.user, pass: "" });
      setImap({ host: settings.imap.host, user: settings.imap.user, pass: "" });
      setSms({ phone: settings.sms.phone, carrier: settings.sms.carrier });
      setGcal({ clientId: settings.google.clientId, clientSecret: "", refreshToken: "" });
    } catch {} finally {
      setLoading(false);
    }
  };

  const save = async (section, data) => {
    setSaving((s) => ({ ...s, [section]: true }));
    setSaved((s) => ({ ...s, [section]: false }));
    try {
      await updateSettings(section, data);
      setSaved((s) => ({ ...s, [section]: true }));
      setTimeout(() => setSaved((s) => ({ ...s, [section]: false })), 2000);
    } catch (err) {
      alert("Save failed: " + err.message);
    } finally {
      setSaving((s) => ({ ...s, [section]: false }));
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-950 flex items-center justify-center">
        <Loader2 size={24} className="animate-spin text-accent-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-950 p-4">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={onBack} className="text-surface-300 hover:text-surface-100">
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-xl font-semibold text-surface-100">Settings</h1>
        </div>

        <div className="flex items-center gap-2 px-4 py-3 bg-accent-500/10 border border-accent-500/20 rounded-xl mb-6 text-xs text-accent-300">
          <Shield size={14} />
          All credentials are encrypted and stored securely. They are only used to connect to your services.
        </div>

        <div className="space-y-4">
          {/* SMTP Email */}
          <SettingCard icon={Mail} title="Email (SMTP)" color="text-green-400" onSave={() => save("smtp", smtp)} saving={saving.smtp} saved={saved.smtp}>
            <div className="grid grid-cols-2 gap-3">
              <Input label="SMTP Host" value={smtp.host} onChange={(v) => setSmtp({ ...smtp, host: v })} placeholder="smtp.gmail.com" />
              <Input label="Port" value={smtp.port} onChange={(v) => setSmtp({ ...smtp, port: v })} placeholder="587" />
            </div>
            <Input label="Email Address" value={smtp.user} onChange={(v) => setSmtp({ ...smtp, user: v })} placeholder="you@gmail.com" />
            <Input label="App Password" type="password" value={smtp.pass} onChange={(v) => setSmtp({ ...smtp, pass: v })} placeholder="Leave blank to keep existing" help="Gmail: Create at myaccount.google.com → Security → App Passwords" />
          </SettingCard>

          {/* IMAP Inbox */}
          <SettingCard icon={Inbox} title="AI Email Inbox (IMAP)" color="text-cyan-400" onSave={() => save("imap", imap)} saving={saving.imap} saved={saved.imap}>
            <p className="text-xs text-surface-300 mb-3">Create a separate Gmail for your AI assistant. People can email it, and the AI will read and alert you.</p>
            <Input label="IMAP Host" value={imap.host} onChange={(v) => setImap({ ...imap, host: v })} placeholder="imap.gmail.com" />
            <Input label="AI's Email Address" value={imap.user} onChange={(v) => setImap({ ...imap, user: v })} placeholder="myassistant@gmail.com" />
            <Input label="App Password" type="password" value={imap.pass} onChange={(v) => setImap({ ...imap, pass: v })} placeholder="Leave blank to keep existing" help="Enable IMAP in Gmail Settings → Forwarding and POP/IMAP" />
          </SettingCard>

          {/* SMS */}
          <SettingCard icon={MessageSquare} title="SMS Alerts" color="text-orange-400" onSave={() => save("sms", sms)} saving={saving.sms} saved={saved.sms}>
            <Input label="Phone Number" value={sms.phone} onChange={(v) => setSms({ ...sms, phone: v })} placeholder="5551234567" help="Digits only, no dashes or spaces" />
            <Select label="Carrier" value={sms.carrier} onChange={(v) => setSms({ ...sms, carrier: v })} options={CARRIERS} help="Required to route SMS via your carrier's email gateway" />
          </SettingCard>

          {/* Google Calendar */}
          <SettingCard icon={Calendar} title="Google Calendar" color="text-purple-400" onSave={() => save("google", gcal)} saving={saving.google} saved={saved.google}>
            <p className="text-xs text-surface-300 mb-3">Set up at console.cloud.google.com → Enable Calendar API → Create OAuth credentials</p>
            <Input label="Client ID" value={gcal.clientId} onChange={(v) => setGcal({ ...gcal, clientId: v })} placeholder="xxxx.apps.googleusercontent.com" />
            <Input label="Client Secret" type="password" value={gcal.clientSecret} onChange={(v) => setGcal({ ...gcal, clientSecret: v })} placeholder="Leave blank to keep existing" />
            <Input label="Refresh Token" type="password" value={gcal.refreshToken} onChange={(v) => setGcal({ ...gcal, refreshToken: v })} placeholder="Leave blank to keep existing" help="Use /api/google-auth to generate this" />
          </SettingCard>
        </div>
      </div>
    </div>
  );
}
