import React, { useState } from 'react';
import { Shield, Lock, Mail, ArrowRight } from 'lucide-react';
import { APP_META } from '../config/apiConfig';

export default function AdminLogin({ onLogin, onLoginSuccess }) {
  const [email, setEmail] = useState('admin@technonjr.org');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError('Please enter admin email and password.');
      return;
    }

    setError('');
    const sessionPayload = {
      name: 'System Administrator',
      role: 'SUPER_ADMIN',
      email: email.trim(),
      campus: APP_META.institution,
    };

    if (typeof onLogin === 'function') {
      onLogin(sessionPayload);
    } else if (typeof onLoginSuccess === 'function') {
      onLoginSuccess(sessionPayload);
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f4f0] text-zinc-950 flex items-center justify-center p-4 selection:bg-zinc-950 selection:text-white">
      <div className="w-full max-w-md border border-zinc-300 bg-white rounded-2xl p-8 shadow-sm">
        <div className="flex items-center gap-3.5 mb-6">
          <div className="w-11 h-11 rounded-xl bg-zinc-950 text-white flex items-center justify-center font-black text-lg tracking-tighter">
            IIM
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-zinc-950">
              Admin Control Portal
            </h1>
            <p className="text-xs font-medium text-zinc-600">
              {APP_META.institution}
            </p>
          </div>
        </div>

        <div className="border-t border-zinc-200 my-5" />

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 mb-1.5">
              Institutional Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@technonjr.org"
                className="w-full bg-[#f5f4f0] border border-zinc-300 focus:border-zinc-950 focus:bg-white rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium text-zinc-950 placeholder-zinc-400 outline-none transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 mb-1.5">
              Security Passkey
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-[#f5f4f0] border border-zinc-300 focus:border-zinc-950 focus:bg-white rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium text-zinc-950 placeholder-zinc-400 outline-none transition"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs font-bold text-zinc-950 bg-zinc-200 border border-zinc-400 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full bg-zinc-950 text-white hover:bg-zinc-800 font-extrabold text-sm py-3 rounded-xl flex items-center justify-center gap-2 transition cursor-pointer mt-2"
          >
            <Shield className="w-4 h-4" />
            <span>Access Admin Console</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-zinc-200 flex items-center justify-between text-[11px] text-zinc-600">
          <span>{APP_META.affiliation}</span>
          <span className="font-mono font-bold text-zinc-800">v1.0.0</span>
        </div>
      </div>
    </div>
  );
}