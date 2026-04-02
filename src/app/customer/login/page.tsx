'use client';

import { useState } from 'react';
import { Package, ArrowRight } from 'lucide-react';

export default function CustomerLoginPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [portalLink, setPortalLink] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/customer-portal/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to find account');
        return;
      }
      // In production, this would send an email with the link.
      // For now, redirect directly.
      setPortalLink(data.link);
      window.location.href = data.link;
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gray-900 text-white mb-4">
            <Package size={28} />
          </div>
          <h1 className="text-2xl font-semibold text-gray-900">Customer portal</h1>
          <p className="text-sm text-gray-400 mt-2">Enter your email to access your shipments</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white border border-gray-100 rounded-xl p-6">
          <div className="mb-4">
            <label className="text-xs text-gray-500 mb-1 block">Email address</label>
            <input
              type="email"
              required
              className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-gray-400"
              placeholder="your@email.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
            />
          </div>

          {error && (
            <div className="text-sm text-red-600 mb-4 p-3 bg-red-50 rounded-lg">{error}</div>
          )}

          {portalLink && (
            <div className="text-sm text-blue-600 mb-4 p-3 bg-blue-50 rounded-lg">
              Redirecting to your portal...
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !email}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors disabled:opacity-50"
          >
            {loading ? 'Loading...' : 'Access portal'}
            {!loading && <ArrowRight size={14} />}
          </button>
        </form>

        <p className="text-xs text-gray-300 text-center mt-6">Powered by freight agent</p>
      </div>
    </div>
  );
}
