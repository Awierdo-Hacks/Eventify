'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Loader2 } from 'lucide-react';

export function WaitlistAdminLogin() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/waitlist/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Inloggen mislukt.');
        setLoading(false);
        return;
      }
      router.refresh();
    } catch {
      setError('Geen verbinding. Probeer opnieuw.');
      setLoading(false);
    }
  }

  return (
    <main className="min-h-[80vh] flex items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-sm bg-white rounded-3xl border-2 border-gray-100 shadow-eventiphy-lg p-8">
        <div className="w-12 h-12 rounded-2xl gradient-brand flex items-center justify-center mb-4">
          <Lock className="w-6 h-6 text-white" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-1">Wachtlijst beheer</h1>
        <p className="text-sm text-gray-500 mb-6">Log in met je beheeraccount.</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="wl-user" className="block text-sm font-semibold text-gray-700 mb-1.5">
              Gebruikersnaam
            </label>
            <input
              id="wl-user"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              required
              className="w-full h-11 px-4 rounded-xl border-2 border-gray-200 text-gray-900 focus:outline-none focus:border-purple-400 transition-colors"
            />
          </div>
          <div>
            <label htmlFor="wl-pass" className="block text-sm font-semibold text-gray-700 mb-1.5">
              Wachtwoord
            </label>
            <input
              id="wl-pass"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              className="w-full h-11 px-4 rounded-xl border-2 border-gray-200 text-gray-900 focus:outline-none focus:border-purple-400 transition-colors"
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-xl gradient-brand text-white font-semibold hover:opacity-90 transition-opacity disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Inloggen
          </button>
        </form>
      </div>
    </main>
  );
}
