'use client';

import { useEffect, useState } from 'react';
import { Card, CardHeader } from '@/components/shared/Card';
import { Badge } from '@/components/shared/Badge';
import { AGENT_REGISTRY, ALL_AGENT_IDS } from '@/lib/agents/registry';
import { Clock, Mail, MessageSquare, Key, Server, User, Sliders, CheckCircle, XCircle, Loader2 } from 'lucide-react';

export function SettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [testingNotif, setTestingNotif] = useState(false);
  const [testingImap, setTestingImap] = useState(false);
  const [imapResult, setImapResult] = useState<{ success: boolean; message?: string; error?: string } | null>(null);

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => r.json())
      .then(setSettings)
      .catch(console.error);
  }, []);

  const updateSetting = (key: string, value: string) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const saveSettings = async () => {
    setSaving(true);
    try {
      await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
    } catch (error) {
      console.error('Failed to save settings:', error);
    }
    setSaving(false);
  };

  const testNotification = async () => {
    setTestingNotif(true);
    try {
      await fetch('/api/notifications', { method: 'POST' });
    } catch (error) {
      console.error('Notification test failed:', error);
    }
    setTestingNotif(false);
  };

  const testImapConnection = async () => {
    setTestingImap(true);
    setImapResult(null);
    // Save current settings first so test uses latest values
    await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    try {
      const res = await fetch('/api/emails/test-connection', { method: 'POST' });
      const data = await res.json();
      setImapResult(data);
    } catch {
      setImapResult({ success: false, error: 'Request failed' });
    }
    setTestingImap(false);
  };

  return (
    <div className="space-y-section max-w-3xl">
      <div>
        <h2 className="text-heading-2 text-gray-900">Settings</h2>
        <p className="text-sm text-gray-500 mt-1">
          Configure your freight agent
        </p>
      </div>

      <Card>
        <CardHeader
          title="AI analysis"
          subtitle="Claude API key for intelligent analysis and weekly reports"
        />
        <div className="flex items-center gap-3 mb-4">
          <Key size={18} className="text-gray-400" />
          <input
            className="input"
            type="password"
            placeholder="sk-ant-..."
            value={settings.anthropic_api_key || ''}
            onChange={(e) => updateSetting('anthropic_api_key', e.target.value)}
          />
        </div>
        <p className="text-xs text-gray-400">
          Set via ANTHROPIC_API_KEY environment variable for production. This field is for convenience only.
        </p>
      </Card>

      <Card>
        <CardHeader title="Notifications" subtitle="Get alerted when agents find savings" />

        <div className="space-y-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Mail size={16} className="text-gray-400" />
              <label className="label mb-0">Email notifications</label>
            </div>
            <input
              className="input"
              type="email"
              placeholder="you@company.com"
              value={settings.notification_email || ''}
              onChange={(e) => updateSetting('notification_email', e.target.value)}
            />
          </div>

          <div>
            <div className="flex items-center gap-2 mb-2">
              <MessageSquare size={16} className="text-gray-400" />
              <label className="label mb-0">Slack webhook URL</label>
            </div>
            <input
              className="input"
              type="url"
              placeholder="https://hooks.slack.com/services/..."
              value={settings.slack_webhook_url || ''}
              onChange={(e) => updateSetting('slack_webhook_url', e.target.value)}
            />
          </div>

          <button
            onClick={testNotification}
            disabled={testingNotif}
            className="btn-secondary"
          >
            {testingNotif ? 'Sending...' : 'Send test notification'}
          </button>
        </div>
      </Card>

      <Card>
        <CardHeader title="Agent schedules" subtitle="When each agent runs automatically" />
        <div className="space-y-3">
          {ALL_AGENT_IDS.map((id) => {
            const agent = AGENT_REGISTRY[id];
            return (
              <div key={id} className="flex items-center justify-between py-2">
                <div className="flex items-center gap-3">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: agent.color }}
                  />
                  <span className="text-sm font-medium text-gray-700">{agent.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock size={14} className="text-gray-400" />
                  <span className="text-sm text-gray-500">{agent.schedule}</span>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Email Connection */}
      <Card>
        <CardHeader
          title="Email connection"
          subtitle="IMAP credentials for your freight inbox"
        />
        <div className="space-y-4">
          {/* OAuth connect buttons */}
          <div className="grid grid-cols-2 gap-3 mb-4">
            <a
              href="/api/auth/gmail"
              className="flex items-center justify-center gap-2 px-4 py-3 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors text-sm font-medium text-gray-700"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M22 6C22 4.9 21.1 4 20 4H4C2.9 4 2 4.9 2 6V18C2 19.1 2.9 20 4 20H20C21.1 20 22 19.1 22 18V6ZM20 6L12 11L4 6H20ZM20 18H4V8L12 13L20 8V18Z" fill="#EA4335"/></svg>
              Connect Gmail
            </a>
            <a
              href="/api/auth/outlook"
              className="flex items-center justify-center gap-2 px-4 py-3 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors text-sm font-medium text-gray-700"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><rect x="2" y="4" width="13" height="16" rx="2" fill="#0078D4"/><rect x="9" y="8" width="13" height="10" rx="1" fill="#50B0F8"/><circle cx="8" cy="12" r="3" fill="white"/></svg>
              Connect Outlook
            </a>
          </div>

          {/* OAuth credentials (for self-hosters) */}
          <details className="mb-4">
            <summary className="text-xs text-gray-400 cursor-pointer hover:text-gray-600 select-none">
              OAuth credentials (required before connecting)
            </summary>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <div>
                <label className="label text-xs">Google Client ID</label>
                <input className="input" type="password" placeholder="123....apps.googleusercontent.com"
                  value={settings.google_client_id || ''} onChange={(e) => updateSetting('google_client_id', e.target.value)} />
              </div>
              <div>
                <label className="label text-xs">Google Client Secret</label>
                <input className="input" type="password" placeholder="GOCSPX-..."
                  value={settings.google_client_secret || ''} onChange={(e) => updateSetting('google_client_secret', e.target.value)} />
              </div>
              <div>
                <label className="label text-xs">Microsoft Client ID</label>
                <input className="input" type="password" placeholder="xxxxxxxx-xxxx-..."
                  value={settings.microsoft_client_id || ''} onChange={(e) => updateSetting('microsoft_client_id', e.target.value)} />
              </div>
              <div>
                <label className="label text-xs">Microsoft Client Secret</label>
                <input className="input" type="password" placeholder="~xxxxxxxx..."
                  value={settings.microsoft_client_secret || ''} onChange={(e) => updateSetting('microsoft_client_secret', e.target.value)} />
              </div>
            </div>
            <p className="text-xs text-gray-400 mt-2">Or set GOOGLE_CLIENT_ID / MICROSOFT_CLIENT_ID environment variables.</p>
          </details>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">IMAP Host</label>
              <div className="flex items-center gap-2">
                <Server size={16} className="text-gray-400 flex-shrink-0" />
                <input
                  className="input"
                  type="text"
                  placeholder="imap.gmail.com"
                  value={settings.imap_host || ''}
                  onChange={(e) => updateSetting('imap_host', e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="label">IMAP Port</label>
              <input
                className="input"
                type="number"
                placeholder="993"
                value={settings.imap_port || '993'}
                onChange={(e) => updateSetting('imap_port', e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Email address</label>
              <div className="flex items-center gap-2">
                <Mail size={16} className="text-gray-400 flex-shrink-0" />
                <input
                  className="input"
                  type="email"
                  placeholder="freight@yourcompany.com"
                  value={settings.imap_user || ''}
                  onChange={(e) => updateSetting('imap_user', e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="label">Password / App Password</label>
              <div className="flex items-center gap-2">
                <Key size={16} className="text-gray-400 flex-shrink-0" />
                <input
                  className="input"
                  type="password"
                  placeholder="••••••••••••••••"
                  value={settings.imap_pass || ''}
                  onChange={(e) => updateSetting('imap_pass', e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <label className="label mb-0">Enable email agent</label>
            <button
              onClick={() => updateSetting('email_agent_enabled', settings.email_agent_enabled === 'true' ? 'false' : 'true')}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                settings.email_agent_enabled === 'true' ? 'bg-gray-900' : 'bg-gray-200'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  settings.email_agent_enabled === 'true' ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={testImapConnection}
              disabled={testingImap}
              className="btn-secondary flex items-center gap-2"
            >
              {testingImap ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Server size={14} />
              )}
              {testingImap ? 'Testing...' : 'Test Connection'}
            </button>

            {imapResult && (
              <div className={`flex items-center gap-2 text-sm font-medium ${imapResult.success ? 'text-green-600' : 'text-red-600'}`}>
                {imapResult.success ? <CheckCircle size={14} /> : <XCircle size={14} />}
                {imapResult.success ? imapResult.message : imapResult.error}
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Email Signature */}
      <Card>
        <CardHeader
          title="Email signature"
          subtitle="Appended to all outbound responses"
        />
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Name</label>
              <div className="flex items-center gap-2">
                <User size={16} className="text-gray-400 flex-shrink-0" />
                <input
                  className="input"
                  type="text"
                  placeholder="Jane Smith"
                  value={settings.email_signature_name || ''}
                  onChange={(e) => updateSetting('email_signature_name', e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="label">Company</label>
              <input
                className="input"
                type="text"
                placeholder="Acme Freight LLC"
                value={settings.email_signature_company || ''}
                onChange={(e) => updateSetting('email_signature_company', e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Phone</label>
              <input
                className="input"
                type="tel"
                placeholder="+1 (555) 000-0000"
                value={settings.email_signature_phone || ''}
                onChange={(e) => updateSetting('email_signature_phone', e.target.value)}
              />
            </div>
            <div>
              <label className="label">Logo URL (optional)</label>
              <input
                className="input"
                type="url"
                placeholder="https://yourcompany.com/logo.png"
                value={settings.email_signature_logo_url || ''}
                onChange={(e) => updateSetting('email_signature_logo_url', e.target.value)}
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Company Info & Invoicing */}
      <Card>
        <CardHeader
          title="Company info and invoicing"
          subtitle="Used on rate confirmations and invoices"
        />
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Company address</label>
              <input
                className="input"
                type="text"
                placeholder="123 Main St"
                value={settings.company_address || ''}
                onChange={(e) => updateSetting('company_address', e.target.value)}
              />
            </div>
            <div>
              <label className="label">City, state, zip</label>
              <input
                className="input"
                type="text"
                placeholder="Chicago, IL 60601"
                value={settings.company_city_state_zip || ''}
                onChange={(e) => updateSetting('company_city_state_zip', e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="label">Tax ID</label>
              <input
                className="input"
                type="text"
                placeholder="XX-XXXXXXX"
                value={settings.company_tax_id || ''}
                onChange={(e) => updateSetting('company_tax_id', e.target.value)}
              />
            </div>
            <div>
              <label className="label">Invoice starting number</label>
              <input
                className="input"
                type="number"
                placeholder="1000"
                value={settings.invoice_number_sequence || '1000'}
                onChange={(e) => updateSetting('invoice_number_sequence', e.target.value)}
              />
            </div>
            <div>
              <label className="label">Payment terms</label>
              <input
                className="input"
                type="text"
                placeholder="Net 30"
                value={settings.invoice_payment_terms || 'Net 30'}
                onChange={(e) => updateSetting('invoice_payment_terms', e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="label">Payment instructions</label>
            <textarea
              className="input"
              rows={3}
              placeholder="Wire to: Bank Name, Routing: XXXXXXXXX, Account: XXXXXXXXX"
              value={settings.invoice_payment_instructions || ''}
              onChange={(e) => updateSetting('invoice_payment_instructions', e.target.value)}
            />
          </div>
        </div>
      </Card>

      {/* Email Processing */}
      <Card>
        <CardHeader
          title="Email processing"
          subtitle="Control how the agent handles incoming emails"
        />
        <div className="space-y-5">
          <div>
            <label className="label">Sync start date</label>
            <p className="text-xs text-gray-400 mb-2">Only fetch emails received on or after this date. Prevents flooding on first connect.</p>
            <input
              className="input w-48"
              type="date"
              value={settings.email_sync_start_date || ''}
              onChange={(e) => updateSetting('email_sync_start_date', e.target.value)}
            />
          </div>

          <div>
            <label className="label flex items-center gap-2">
              <Sliders size={14} className="text-gray-400" />
              Max Claude requests per minute: {settings.max_claude_rpm || '20'}
            </label>
            <input
              className="w-full"
              type="range"
              min="1"
              max="60"
              value={settings.max_claude_rpm || '20'}
              onChange={(e) => updateSetting('max_claude_rpm', e.target.value)}
            />
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>1</span><span>60</span>
            </div>
          </div>

          <div>
            <label className="label flex items-center gap-2">
              <Sliders size={14} className="text-gray-400" />
              Max concurrent classifications: {settings.max_concurrent_classify || '3'}
            </label>
            <input
              className="w-full"
              type="range"
              min="1"
              max="10"
              value={settings.max_concurrent_classify || '3'}
              onChange={(e) => updateSetting('max_concurrent_classify', e.target.value)}
            />
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>1</span><span>10</span>
            </div>
          </div>

          <div>
            <label className="label flex items-center gap-2">
              <Sliders size={14} className="text-gray-400" />
              Escalation confidence threshold: {Math.round(parseFloat(settings.escalation_confidence_threshold || '0.4') * 100)}%
            </label>
            <p className="text-xs text-gray-400 mb-2">Emails classified below this confidence are escalated for human review.</p>
            <input
              className="w-full"
              type="range"
              min="0"
              max="100"
              step="5"
              value={Math.round(parseFloat(settings.escalation_confidence_threshold || '0.4') * 100)}
              onChange={(e) => updateSetting('escalation_confidence_threshold', String(parseInt(e.target.value) / 100))}
            />
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>0%</span><span>100%</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <label className="label mb-0">Auto-respond (skip approval)</label>
            <button
              onClick={() => updateSetting('auto_respond_enabled', settings.auto_respond_enabled === 'true' ? 'false' : 'true')}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                settings.auto_respond_enabled === 'true' ? 'bg-gray-900' : 'bg-gray-200'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  settings.auto_respond_enabled === 'true' ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
            {settings.auto_respond_enabled === 'true' && (
              <span className="text-xs text-amber-600 font-medium">Emails will be sent without approval</span>
            )}
          </div>
        </div>
      </Card>

      <button onClick={saveSettings} disabled={saving} className="btn-primary">
        {saving ? 'Saving...' : 'Save settings'}
      </button>
    </div>
  );
}
