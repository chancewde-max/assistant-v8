import React, { useState } from "react";
import { Bot, Mail, ArrowRight, Loader2 } from "lucide-react";
import { sendMagicLink } from "../services/api";

export default function LoginPage({ onCheckToken }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError("");

    try {
      const result = await sendMagicLink(email.trim());
      if (result.success) {
        setSent(true);
      } else {
        setError(result.error || "Failed to send link");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-950 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-accent-500/20 flex items-center justify-center mx-auto mb-4">
            <Bot size={32} className="text-accent-400" />
          </div>
          <h1 className="text-2xl font-semibold text-surface-100 mb-2">
            Claude Assistant
          </h1>
          <p className="text-surface-300 text-sm">
            Your personal AI with search, email, calendar & SMS
          </p>
        </div>

        {!sent ? (
          <form onSubmit={handleSubmit}>
            <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6">
              <label className="block text-sm text-surface-200 mb-2">
                Sign in with your email
              </label>
              <div className="flex gap-2">
                <div className="flex-1 flex items-center gap-2 bg-surface-800 border border-surface-700 rounded-lg px-3">
                  <Mail size={16} className="text-surface-300 shrink-0" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@email.com"
                    className="flex-1 bg-transparent text-sm text-surface-100 placeholder:text-surface-300 py-2.5 outline-none"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading || !email.trim()}
                  className="bg-accent-600 hover:bg-accent-500 disabled:bg-surface-700 text-white px-4 rounded-lg transition-colors flex items-center"
                >
                  {loading ? <Loader2 size={18} className="animate-spin" /> : <ArrowRight size={18} />}
                </button>
              </div>
              <p className="text-xs text-surface-300 mt-3">
                We'll send you a magic link — no password needed.
              </p>
              {error && (
                <p className="text-xs text-red-400 mt-2">{error}</p>
              )}
            </div>
          </form>
        ) : (
          <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-4">
              <Mail size={24} className="text-green-400" />
            </div>
            <h3 className="text-lg font-medium text-surface-100 mb-2">
              Check your email
            </h3>
            <p className="text-sm text-surface-300 mb-4">
              We sent a sign-in link to <span className="text-surface-100 font-medium">{email}</span>
            </p>
            <p className="text-xs text-surface-300">
              Link expires in 15 minutes.{" "}
              <button
                onClick={() => { setSent(false); setError(""); }}
                className="text-accent-400 underline"
              >
                Try again
              </button>
            </p>
          </div>
        )}

        <p className="text-center text-xs text-surface-300/60 mt-6">
          14-day free trial • No credit card required
        </p>
      </div>
    </div>
  );
}
