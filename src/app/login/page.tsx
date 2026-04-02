'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Package, Lock } from 'lucide-react';

export default function LoginPage() {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isFirstRun, setIsFirstRun] = useState(false);
  const [checking, setChecking] = useState(true);
  const router = useRouter();

  useEffect(() => {
    // Check if already authenticated or if password is set
    fetch('/api/auth/check')
      .then(async (r) => {
        const data = await r.json();
        if (data.authenticated) {
          router.replace('/');
          return;
        }
        setIsFirstRun(!data.passwordSet);
        setChecking(false);
      })
      .catch(() => setChecking(false));
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || 'Login failed');
        setLoading(false);
        return;
      }

      router.replace('/');
    } catch {
      setError('Something went wrong');
      setLoading(false);
    }
  };

  if (checking) return null;

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gray-900 text-white mb-4">
            <Package size={28} />
          </div>
          <h1 className="text-2xl font-semibold text-gray-900">freight agent</h1>
          <p className="text-sm text-gray-400 mt-2">
            {isFirstRun ? 'Set a password to secure your TMS' : 'Enter your password to continue'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white border border-gray-100 rounded-xl p-6">
          <div className="mb-4">
            <label className="text-xs text-gray-500 mb-1 block">
              {isFirstRun ? 'Create password' : 'Password'}
            </label>
            <div className="relative">
              <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="password"
                required
                autoFocus
                className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-gray-400"
                placeholder={isFirstRun ? 'Choose a strong password' : 'Enter password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
            </div>
          </div>

          {error && (
            <div className="text-sm text-red-600 mb-4 p-3 bg-red-50 rounded-lg">{error}</div>
          )}

          <button
            type="submit"
            disabled={loading || !password}
            className="w-full px-4 py-2.5 text-sm font-medium bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors disabled:opacity-50"
          >
            {loading ? 'Loading...' : isFirstRun ? 'Set password and enter' : 'Log in'}
          </button>
        </form>
      </div>
    </div>
  );
}
