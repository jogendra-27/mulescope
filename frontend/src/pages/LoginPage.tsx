import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Lock, Mail, ShieldAlert, Sparkles, ArrowRight } from 'lucide-react';
import { api } from '../api/client';
import { UserProfile } from '../types';

interface LoginPageProps {
  onLogin: (user: UserProfile) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin }) => {
  const [email, setEmail] = useState('analyst@mulescope.ai');
  const [password, setPassword] = useState('demo1234');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.login(email, password);
      if (rememberMe) {
        localStorage.setItem('mulescope_user', JSON.stringify(res.user));
      }
      onLogin(res.user);
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setEmail('analyst@mulescope.ai');
    setPassword('demo1234');
    setError('');
    setLoading(true);
    try {
      const res = await api.login('analyst@mulescope.ai', 'demo1234');
      localStorage.setItem('mulescope_user', JSON.stringify(res.user));
      onLogin(res.user);
    } catch (err: any) {
      setError(err.message || 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050814] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Ambient glows */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-violet-600/15 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-8 items-center relative z-10">
        {/* Left: Cybersecurity Illustration & Brand */}
        <motion.div
          initial={{ opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
          className="hidden lg:flex flex-col space-y-6 pr-6"
        >
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500 to-violet-600 flex items-center justify-center shadow-lg shadow-cyan-500/25">
              <ShieldAlert className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-wider text-white">MULESCOPE</h1>
              <p className="text-xs text-cyan-400 uppercase tracking-widest">
                Financial Cybersecurity Intelligence
              </p>
            </div>
          </div>

          <h2 className="text-3xl font-bold text-slate-100 leading-tight">
            Detect Cross-Bank Mule Networks{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-violet-400">
              Before Funds Disappear
            </span>
          </h2>

          <p className="text-sm text-slate-400 leading-relaxed">
            A real-time hybrid AI & graph analytics platform combining behavioral velocity, temporal
            burst detection, and multi-hop network intelligence across five simulated banking
            institutions.
          </p>

          {/* SVG Network Graph Illustration */}
          <div className="glass-card p-5 relative overflow-hidden">
            <svg viewBox="0 0 420 190" className="w-full h-44">
              <defs>
                <linearGradient id="edgeCyan" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#ef4444" stopOpacity="0.9" />
                </linearGradient>
              </defs>
              {/* Edges */}
              <line x1="60" y1="95" x2="160" y2="45" stroke="#06b6d4" strokeWidth="2" strokeOpacity="0.5" />
              <line x1="60" y1="95" x2="160" y2="145" stroke="#06b6d4" strokeWidth="2" strokeOpacity="0.5" />
              <line x1="160" y1="45" x2="265" y2="95" stroke="url(#edgeCyan)" strokeWidth="2.5" strokeDasharray="5 4" />
              <line x1="160" y1="145" x2="265" y2="95" stroke="url(#edgeCyan)" strokeWidth="2.5" strokeDasharray="5 4" />
              <line x1="265" y1="95" x2="365" y2="50" stroke="#ef4444" strokeWidth="2.5" />
              <line x1="265" y1="95" x2="365" y2="140" stroke="#ef4444" strokeWidth="2.5" />

              {/* Nodes */}
              <circle cx="60" cy="95" r="16" fill="#0f172a" stroke="#10b981" strokeWidth="2.5" />
              <text x="60" y="99" textAnchor="middle" fill="#10b981" fontSize="9" fontFamily="monospace">ANB</text>

              <circle cx="160" cy="45" r="15" fill="#0f172a" stroke="#f59e0b" strokeWidth="2.5" />
              <text x="160" y="49" textAnchor="middle" fill="#f59e0b" fontSize="9" fontFamily="monospace">VTB</text>

              <circle cx="160" cy="145" r="15" fill="#0f172a" stroke="#f59e0b" strokeWidth="2.5" />
              <text x="160" y="149" textAnchor="middle" fill="#f59e0b" fontSize="9" fontFamily="monospace">HMB</text>

              <circle cx="265" cy="95" r="20" fill="#2a0a12" stroke="#ef4444" strokeWidth="3" />
              <text x="265" y="99" textAnchor="middle" fill="#fca5a5" fontSize="9" fontWeight="bold" fontFamily="monospace">MULE</text>

              <circle cx="365" cy="50" r="14" fill="#0f172a" stroke="#ef4444" strokeWidth="2" />
              <text x="365" y="54" textAnchor="middle" fill="#fca5a5" fontSize="8" fontFamily="monospace">CFB</text>

              <circle cx="365" cy="140" r="14" fill="#0f172a" stroke="#ef4444" strokeWidth="2" />
              <text x="365" y="144" textAnchor="middle" fill="#fca5a5" fontSize="8" fontFamily="monospace">SCB</text>
            </svg>
            <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
              <span>5 Simulated Banks • 5,000 Accounts</span>
              <span className="text-red-400 font-mono">Multi-Hop Layering Signal</span>
            </div>
          </div>
        </motion.div>

        {/* Right: Login Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="glass-card p-8 w-full max-w-md mx-auto"
        >
          <div className="lg:hidden flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-violet-600 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="text-lg font-bold text-white">MULESCOPE</div>
              <div className="text-[11px] text-cyan-400">Mule Account Intelligence</div>
            </div>
          </div>

          <h3 className="text-xl font-bold text-white">Investigator Sign In</h3>
          <p className="text-xs text-slate-400 mt-1 mb-6">
            Access the synthetic cross-bank fraud command center
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full bg-slate-900/80 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                  placeholder="analyst@mulescope.ai"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full bg-slate-900/80 border border-slate-700/80 rounded-xl pl-10 pr-10 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-200"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-900 text-cyan-500 focus:ring-cyan-500"
                />
                Remember me
              </label>
              <span className="text-slate-500 font-mono">Demo: demo1234</span>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 hover:from-cyan-400 hover:to-violet-500 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20 transition-all disabled:opacity-50"
            >
              {loading ? 'Authenticating...' : 'Sign In'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-4 pt-4 border-t border-slate-800/80">
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-cyan-500/30 text-cyan-300 font-medium text-sm flex items-center justify-center gap-2 transition-all"
            >
              <Sparkles className="w-4 h-4 text-cyan-400" />
              Instant Demo Login (analyst@mulescope.ai)
            </button>
          </div>

          <p className="text-[11px] text-slate-500 text-center mt-5">
            Academic Design Thinking Prototype • Synthetic Data Only
          </p>
        </motion.div>
      </div>
    </div>
  );
};
