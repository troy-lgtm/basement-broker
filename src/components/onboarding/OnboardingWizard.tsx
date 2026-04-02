'use client';

import { useState } from 'react';
import { CheckCircle, Mail, ArrowRight, Building2, Phone, User, ExternalLink, AlertCircle } from 'lucide-react';

interface OnboardingWizardProps {
  onComplete: () => void;
  oauthError?: string;
  oauthSuccess?: string;
}

type Step = 'connect' | 'company' | 'done';

const GMAIL_SETUP_URL = 'https://console.cloud.google.com/apis/credentials';
const OUTLOOK_SETUP_URL = 'https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps';

export function OnboardingWizard({ onComplete, oauthError, oauthSuccess }: OnboardingWizardProps) {
  // If returning from OAuth, skip to company step
  const initialStep: Step = oauthSuccess ? 'company' : 'connect';
  const [step, setStep] = useState<Step>(initialStep);
  const [showManual, setShowManual] = useState(false);
  const [showGoogleSetup, setShowGoogleSetup] = useState(false);
  const [showOutlookSetup, setShowOutlookSetup] = useState(false);

  // Company form
  const [company, setCompany] = useState({ name: '', yourName: '', phone: '' });
  const [saving, setSaving] = useState(false);

  // Manual IMAP form
  const [imap, setImap] = useState({ host: '', port: '993', user: '', pass: '' });
  const [imapTesting, setImapTesting] = useState(false);
  const [imapResult, setImapResult] = useState<{ success: boolean; message?: string; error?: string } | null>(null);

  const saveCompanyAndFinish = async () => {
    setSaving(true);
    try {
      const settings: Record<string, string> = { onboarding_completed: 'true' };
      if (company.yourName) settings.email_signature_name = company.yourName;
      if (company.name) settings.email_signature_company = company.name;
      if (company.phone) settings.email_signature_phone = company.phone;

      await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });

      setStep('done');
    } catch (err) {
      console.error('Failed to save settings:', err);
    }
    setSaving(false);
  };

  const testAndSaveImap = async () => {
    setImapTesting(true);
    setImapResult(null);
    try {
      // Save settings first so test-connection uses them
      await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imap_host: imap.host,
          imap_port: imap.port,
          imap_user: imap.user,
          imap_pass: imap.pass,
          email_provider: 'imap',
          email_agent_enabled: 'true',
        }),
      });

      const res = await fetch('/api/emails/test-connection', { method: 'POST' });
      const data = await res.json();
      setImapResult(data);

      if (data.success) {
        setTimeout(() => setStep('company'), 1000);
      }
    } catch {
      setImapResult({ success: false, error: 'Connection test failed' });
    }
    setImapTesting(false);
  };

  const finishAndEnter = async () => {
    await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ onboarding_completed: 'true' }),
    });
    onComplete();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/80 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden">
        {/* Progress bar */}
        <div className="h-1 bg-gray-100">
          <div
            className="h-full bg-gray-900 transition-all duration-500"
            style={{ width: step === 'connect' ? '33%' : step === 'company' ? '66%' : '100%' }}
          />
        </div>

        <div className="p-8">
          {/* Step 1: Connect email */}
          {step === 'connect' && (
            <ConnectStep
              oauthError={oauthError}
              showManual={showManual}
              setShowManual={setShowManual}
              showGoogleSetup={showGoogleSetup}
              setShowGoogleSetup={setShowGoogleSetup}
              showOutlookSetup={showOutlookSetup}
              setShowOutlookSetup={setShowOutlookSetup}
              imap={imap}
              setImap={setImap}
              imapTesting={imapTesting}
              imapResult={imapResult}
              onTestImap={testAndSaveImap}
            />
          )}

          {/* Step 2: Company info */}
          {step === 'company' && (
            <CompanyStep
              oauthSuccess={oauthSuccess}
              company={company}
              setCompany={setCompany}
              saving={saving}
              onSave={saveCompanyAndFinish}
            />
          )}

          {/* Step 3: Done */}
          {step === 'done' && (
            <DoneStep onEnter={finishAndEnter} />
          )}
        </div>
      </div>
    </div>
  );
}

// --- Step 1: Connect ---

function ConnectStep({
  oauthError,
  showManual,
  setShowManual,
  showGoogleSetup,
  setShowGoogleSetup,
  showOutlookSetup,
  setShowOutlookSetup,
  imap,
  setImap,
  imapTesting,
  imapResult,
  onTestImap,
}: {
  oauthError?: string;
  showManual: boolean;
  setShowManual: (v: boolean) => void;
  showGoogleSetup: boolean;
  setShowGoogleSetup: (v: boolean) => void;
  showOutlookSetup: boolean;
  setShowOutlookSetup: (v: boolean) => void;
  imap: { host: string; port: string; user: string; pass: string };
  setImap: (v: { host: string; port: string; user: string; pass: string }) => void;
  imapTesting: boolean;
  imapResult: { success: boolean; message?: string; error?: string } | null;
  onTestImap: () => void;
}) {
  return (
    <>
      <div className="mb-6">
        <div className="w-10 h-10 bg-gray-900 rounded-xl flex items-center justify-center mb-4">
          <Mail size={20} className="text-white" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-1">Connect your freight inbox</h2>
        <p className="text-sm text-gray-500">
          freight-agent monitors your inbox and automatically handles the routine emails so you can focus on the loads that matter.
        </p>
      </div>

      {oauthError && (
        <div className="flex items-start gap-2 p-3 bg-red-50 rounded-lg text-sm text-red-700 mb-4">
          <AlertCircle size={14} className="flex-shrink-0 mt-0.5" />
          <span>Connection failed: {oauthError}. Try again or use manual setup below.</span>
        </div>
      )}

      {!showManual ? (
        <>
          {/* Gmail button */}
          <div className="mb-3">
            <button
              onClick={() => setShowGoogleSetup(!showGoogleSetup)}
              className="w-full flex items-center justify-between px-4 py-3.5 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors group"
            >
              <div className="flex items-center gap-3">
                <GmailIcon />
                <div className="text-left">
                  <div className="text-sm font-semibold text-gray-900">Connect Gmail</div>
                  <div className="text-xs text-gray-400">For Google Workspace and @gmail.com</div>
                </div>
              </div>
              <ArrowRight size={16} className="text-gray-400 group-hover:text-gray-600 transition-colors" />
            </button>

            {showGoogleSetup && (
              <div className="mt-2 p-4 bg-blue-50 rounded-xl text-xs text-blue-800 space-y-2">
                <p className="font-semibold">One-time setup required (5 minutes):</p>
                <ol className="list-decimal list-inside space-y-1 text-blue-700">
                  <li>Go to Google Cloud Console → Create project → Enable Gmail API</li>
                  <li>Create OAuth 2.0 credentials (Web application)</li>
                  <li>Add <code className="bg-blue-100 px-1 rounded">http://localhost:3000/api/auth/gmail/callback</code> as redirect URI</li>
                  <li>Copy Client ID + Secret into Settings → Email Connection</li>
                </ol>
                <a
                  href={GMAIL_SETUP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline mt-1"
                >
                  Open Google Cloud Console <ExternalLink size={11} />
                </a>
                <div className="pt-2 border-t border-blue-200">
                  <a
                    href="/api/auth/gmail"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
                  >
                    <GmailIcon small />
                    Connect Gmail →
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Outlook button */}
          <div className="mb-5">
            <button
              onClick={() => setShowOutlookSetup(!showOutlookSetup)}
              className="w-full flex items-center justify-between px-4 py-3.5 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors group"
            >
              <div className="flex items-center gap-3">
                <OutlookIcon />
                <div className="text-left">
                  <div className="text-sm font-semibold text-gray-900">Connect Outlook / Microsoft 365</div>
                  <div className="text-xs text-gray-400">For @outlook.com and Microsoft 365</div>
                </div>
              </div>
              <ArrowRight size={16} className="text-gray-400 group-hover:text-gray-600 transition-colors" />
            </button>

            {showOutlookSetup && (
              <div className="mt-2 p-4 bg-indigo-50 rounded-xl text-xs text-indigo-800 space-y-2">
                <p className="font-semibold">One-time setup required (5 minutes):</p>
                <ol className="list-decimal list-inside space-y-1 text-indigo-700">
                  <li>Go to Azure Portal → App registrations → New registration</li>
                  <li>Add redirect URI: <code className="bg-indigo-100 px-1 rounded">http://localhost:3000/api/auth/outlook/callback</code></li>
                  <li>Add permission: <code className="bg-indigo-100 px-1 rounded">IMAP.AccessAsUser.All</code></li>
                  <li>Copy Application (client) ID + secret into Settings → Email Connection</li>
                </ol>
                <a
                  href={OUTLOOK_SETUP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:underline mt-1"
                >
                  Open Azure Portal <ExternalLink size={11} />
                </a>
                <div className="pt-2 border-t border-indigo-200">
                  <a
                    href="/api/auth/outlook"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
                  >
                    <OutlookIcon small />
                    Connect Outlook →
                  </a>
                </div>
              </div>
            )}
          </div>

          <div className="text-center">
            <button
              onClick={() => setShowManual(true)}
              className="text-xs text-gray-400 hover:text-gray-600 underline transition-colors"
            >
              Set up with IMAP manually instead
            </button>
          </div>
        </>
      ) : (
        /* Manual IMAP form */
        <>
          <div className="space-y-3 mb-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="label text-xs">IMAP Host</label>
                <input
                  className="input"
                  placeholder="imap.gmail.com"
                  value={imap.host}
                  onChange={(e) => setImap({ ...imap, host: e.target.value })}
                />
              </div>
              <div>
                <label className="label text-xs">Port</label>
                <input
                  className="input"
                  placeholder="993"
                  value={imap.port}
                  onChange={(e) => setImap({ ...imap, port: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="label text-xs">Email address</label>
              <input
                className="input"
                type="email"
                placeholder="freight@yourcompany.com"
                value={imap.user}
                onChange={(e) => setImap({ ...imap, user: e.target.value })}
              />
            </div>
            <div>
              <label className="label text-xs">Password / App password</label>
              <input
                className="input"
                type="password"
                placeholder="••••••••••••••••"
                value={imap.pass}
                onChange={(e) => setImap({ ...imap, pass: e.target.value })}
              />
            </div>
          </div>

          {imapResult && (
            <div className={`flex items-center gap-2 p-3 rounded-lg text-sm mb-3 ${
              imapResult.success ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
            }`}>
              {imapResult.success
                ? <><CheckCircle size={14} /> {imapResult.message}</>
                : <><AlertCircle size={14} /> {imapResult.error}</>
              }
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              onClick={onTestImap}
              disabled={imapTesting || !imap.host || !imap.user || !imap.pass}
              className="btn-primary flex-1"
            >
              {imapTesting ? 'Connecting...' : 'Connect'}
            </button>
            <button
              onClick={() => setShowManual(false)}
              className="btn-secondary"
            >
              Back
            </button>
          </div>
        </>
      )}
    </>
  );
}

// --- Step 2: Company ---

function CompanyStep({
  oauthSuccess,
  company,
  setCompany,
  saving,
  onSave,
}: {
  oauthSuccess?: string;
  company: { name: string; yourName: string; phone: string };
  setCompany: (v: { name: string; yourName: string; phone: string }) => void;
  saving: boolean;
  onSave: () => void;
}) {
  return (
    <>
      <div className="mb-6">
        {oauthSuccess && (
          <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 rounded-lg px-3 py-2 mb-4">
            <CheckCircle size={14} />
            {oauthSuccess === 'gmail' ? 'Gmail' : 'Outlook'} connected successfully
          </div>
        )}
        <div className="w-10 h-10 bg-gray-900 rounded-xl flex items-center justify-center mb-4">
          <Building2 size={20} className="text-white" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-1">Your company</h2>
        <p className="text-sm text-gray-500">
          This goes in your email signature. Takes 30 seconds.
        </p>
      </div>

      <div className="space-y-4 mb-6">
        <div>
          <label className="label flex items-center gap-2">
            <User size={14} className="text-gray-400" /> Your name
          </label>
          <input
            className="input"
            placeholder="Jane Smith"
            value={company.yourName}
            onChange={(e) => setCompany({ ...company, yourName: e.target.value })}
          />
        </div>
        <div>
          <label className="label flex items-center gap-2">
            <Building2 size={14} className="text-gray-400" /> Company name
          </label>
          <input
            className="input"
            placeholder="Acme Freight LLC"
            value={company.name}
            onChange={(e) => setCompany({ ...company, name: e.target.value })}
          />
        </div>
        <div>
          <label className="label flex items-center gap-2">
            <Phone size={14} className="text-gray-400" /> Phone <span className="text-gray-400 text-xs font-normal ml-1">optional</span>
          </label>
          <input
            className="input"
            type="tel"
            placeholder="+1 (555) 000-0000"
            value={company.phone}
            onChange={(e) => setCompany({ ...company, phone: e.target.value })}
          />
        </div>
      </div>

      <button
        onClick={onSave}
        disabled={saving}
        className="btn-primary w-full flex items-center justify-center gap-2"
      >
        {saving ? 'Saving...' : <>Continue <ArrowRight size={14} /></>}
      </button>
    </>
  );
}

// --- Step 3: Done ---

function DoneStep({ onEnter }: { onEnter: () => void }) {
  return (
    <div className="text-center py-4">
      <div className="w-16 h-16 bg-gray-900 rounded-2xl flex items-center justify-center mx-auto mb-5">
        <CheckCircle size={32} className="text-white" />
      </div>
      <h2 className="text-xl font-bold text-gray-900 mb-2">You&apos;re ready</h2>
      <p className="text-sm text-gray-500 mb-2 max-w-sm mx-auto">
        freight-agent is now monitoring your inbox. Emails are classified, drafted, and waiting for your approval — nothing sends without you.
      </p>

      <div className="bg-gray-50 rounded-xl p-4 mb-6 text-left space-y-2">
        {[
          'Incoming emails classified by intent',
          'Draft responses generated and queued',
          'Carrier performance tracked automatically',
          'Shipment delays flagged before customers call',
        ].map((item) => (
          <div key={item} className="flex items-center gap-2 text-sm text-gray-600">
            <CheckCircle size={14} className="text-green-500 flex-shrink-0" />
            {item}
          </div>
        ))}
      </div>

      <button
        onClick={onEnter}
        className="btn-primary w-full flex items-center justify-center gap-2 text-base py-3"
      >
        Go to inbox <ArrowRight size={16} />
      </button>
    </div>
  );
}

// --- Icons ---

function GmailIcon({ small }: { small?: boolean }) {
  const size = small ? 16 : 22;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path d="M22 6C22 4.9 21.1 4 20 4H4C2.9 4 2 4.9 2 6V18C2 19.1 2.9 20 4 20H20C21.1 20 22 19.1 22 18V6ZM20 6L12 11L4 6H20ZM20 18H4V8L12 13L20 8V18Z" fill="#EA4335"/>
    </svg>
  );
}

function OutlookIcon({ small }: { small?: boolean }) {
  const size = small ? 16 : 22;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect x="2" y="4" width="13" height="16" rx="2" fill="#0078D4"/>
      <rect x="9" y="8" width="13" height="10" rx="1" fill="#50B0F8"/>
      <circle cx="8" cy="12" r="3" fill="white"/>
    </svg>
  );
}
