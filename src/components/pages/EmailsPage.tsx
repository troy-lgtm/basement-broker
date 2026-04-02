'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Mail,
  Search,
  Play,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Paperclip,
  AlertTriangle,
  CheckCircle,
  Clock,
  X,
  Settings,
  Truck,
  ArrowRight,
} from 'lucide-react';
import type { EmailMessage, EmailStatus, EnrichedClassification } from '@/types';
import { useFreightStore } from '@/store/useFreightStore';

type TabStatus = 'all' | 'new' | 'draft_ready' | 'escalated' | 'sent' | 'ignored';

const TABS: { id: TabStatus; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'new', label: 'New' },
  { id: 'draft_ready', label: 'Drafts' },
  { id: 'escalated', label: 'Escalated' },
  { id: 'sent', label: 'Sent' },
  { id: 'ignored', label: 'Ignored' },
];

const STATUS_STYLES: Record<string, { bg: string; color: string; label: string }> = {
  new: { bg: '#EFF6FF', color: '#2563EB', label: 'New' },
  classified: { bg: '#F0FDF4', color: '#16A34A', label: 'Classified' },
  draft_ready: { bg: '#FFF7ED', color: '#EA580C', label: 'Draft Ready' },
  approved: { bg: '#F0FDF4', color: '#16A34A', label: 'Approved' },
  sent: { bg: '#F0FDF4', color: '#059669', label: 'Sent' },
  escalated: { bg: '#FEF2F2', color: '#DC2626', label: 'Escalated' },
  ignored: { bg: '#F9FAFB', color: '#6B7280', label: 'Ignored' },
};

const INTENT_STYLES: Record<string, { bg: string; color: string }> = {
  tracking: { bg: '#EFF6FF', color: '#2563EB' },
  documents: { bg: '#F5F3FF', color: '#7C3AED' },
  rates: { bg: '#FFF7ED', color: '#EA580C' },
  appointments: { bg: '#F0FDF4', color: '#16A34A' },
  escalation: { bg: '#FEF2F2', color: '#DC2626' },
};

const PRIORITY_COLORS = ['#6B7280', '#2563EB', '#D97706', '#DC2626'];

function priorityColor(score: number): string {
  if (score >= 8) return PRIORITY_COLORS[3];
  if (score >= 5) return PRIORITY_COLORS[2];
  if (score >= 3) return PRIORITY_COLORS[1];
  return PRIORITY_COLORS[0];
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffH = diffMs / 3600000;
  if (diffH < 24) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (diffH < 48) return 'Yesterday';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

interface CarrierBlast {
  id: number;
  email_id: number;
  origin_city: string | null;
  origin_zip: string | null;
  destination_city: string | null;
  destination_zip: string | null;
  equipment_type: string;
  weight_lbs: number | null;
  pickup_date: string | null;
  delivery_date: string | null;
  commodity: string | null;
  shipper_email: string | null;
  acknowledgment_sent: number;
  acknowledgment_sent_at: string | null;
  status: string;
  response_deadline: string | null;
  created_at: string;
}

interface BlastRecipient {
  id: number;
  blast_id: number;
  carrier_contact_id: number;
  blast_sent_at: string | null;
  responded_at: string | null;
  rate_quoted: number | null;
  available: number | null;
  response_notes: string | null;
  follow_up_sent_at: string | null;
  follow_up_count: number;
  carrier_name: string;
  contact_name: string | null;
  carrier_email: string;
}

interface EnrichedEmail extends EmailMessage {
  classificationParsed: EnrichedClassification | null;
}

export function EmailsPage() {
  const { setActivePage } = useFreightStore();
  const [emails, setEmails] = useState<EnrichedEmail[]>([]);
  const [total, setTotal] = useState(0);
  const [tab, setTab] = useState<TabStatus>('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [editedDraft, setEditedDraft] = useState<string>('');
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [batchLoading, setBatchLoading] = useState(false);
  const [imapConfigured, setImapConfigured] = useState<boolean | null>(null);

  // Blast state
  const [blast, setBlast] = useState<CarrierBlast | null>(null);
  const [blastRecipients, setBlastRecipients] = useState<BlastRecipient[]>([]);
  const [blastLoading, setBlastLoading] = useState(false);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  const fetchEmails = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '100', offset: '0' });
      if (tab !== 'all') params.set('status', tab);
      if (debouncedSearch) params.set('search', debouncedSearch);

      const res = await fetch(`/api/emails?${params}`);
      const data = await res.json();
      setEmails(
        (data.emails || []).map((e: EmailMessage & { classification: EnrichedClassification | null }) => ({
          ...e,
          classificationParsed: e.classification,
        }))
      );
      setTotal(data.total || 0);
    } catch (err) {
      console.error('Failed to fetch emails:', err);
    }
    setLoading(false);
  }, [tab, debouncedSearch]);

  // Check if IMAP is configured
  useEffect(() => {
    fetch('/api/emails/health')
      .then((r) => r.json())
      .then((d) => setImapConfigured(d.imap_connected !== undefined ? d.imap_configured ?? true : true))
      .catch(() => setImapConfigured(true)); // assume configured if health fails
  }, []);

  useEffect(() => {
    fetchEmails();
  }, [fetchEmails]);

  // Close expanded email when switching tabs
  useEffect(() => {
    setExpandedId(null);
    setSelectedIds(new Set());
  }, [tab]);

  // Load blast data when a rate_request email is expanded
  useEffect(() => {
    if (!expandedId) {
      setBlast(null);
      setBlastRecipients([]);
      return;
    }
    const email = emails.find((e) => e.id === expandedId);
    if (!email) return;

    const intents = email.classificationParsed?.intents ?? [];
    const isRFQ = intents.some(
      (i) => i.intent === 'rate_request' || i.intent === 'rates'
    );
    if (!isRFQ) {
      setBlast(null);
      setBlastRecipients([]);
      return;
    }

    setBlastLoading(true);
    fetch('/api/blasts')
      .then((r) => r.json())
      .then(async (blasts: CarrierBlast[]) => {
        const found = blasts.find((b) => b.email_id === expandedId);
        if (!found) {
          setBlast(null);
          setBlastRecipients([]);
          return;
        }
        setBlast(found);
        try {
          const r2 = await fetch(`/api/blasts/${found.id}`);
          const data = await r2.json();
          if (data?.recipients) setBlastRecipients(data.recipients);
        } catch (err) {
          console.error('Failed to fetch blast recipients:', err);
        }
      })
      .catch(console.error)
      .finally(() => setBlastLoading(false));
  }, [expandedId, emails]);

  const handleProcessNow = async () => {
    setProcessing(true);
    try {
      await fetch('/api/emails', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'process' }) });
      await fetchEmails();
    } catch (err) {
      console.error('Process failed:', err);
    }
    setProcessing(false);
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === emails.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(emails.map((e) => e.id)));
    }
  };

  const handleExpand = (email: EnrichedEmail) => {
    if (expandedId === email.id) {
      setExpandedId(null);
    } else {
      setExpandedId(email.id);
      setEditedDraft(email.draft_response || '');
    }
  };

  const handleApprove = async (emailId: number, approved_by = 'user') => {
    setActionLoading(emailId);
    const email = emails.find((e) => e.id === emailId);
    try {
      const body: Record<string, string> = { approved_by };
      if (editedDraft && email && editedDraft !== email.draft_response) {
        body.edited_draft = editedDraft;
      }
      await fetch(`/api/emails/${emailId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      setExpandedId(null);
      await fetchEmails();
    } catch (err) {
      console.error('Approve failed:', err);
    }
    setActionLoading(null);
  };

  const handleStatusChange = async (emailId: number, status: EmailStatus) => {
    setActionLoading(emailId);
    try {
      await fetch(`/api/emails/${emailId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      setExpandedId(null);
      await fetchEmails();
    } catch (err) {
      console.error('Status change failed:', err);
    }
    setActionLoading(null);
  };

  const handleBatchAction = async (action: 'approve' | 'escalate' | 'ignore') => {
    setBatchLoading(true);
    try {
      await fetch('/api/emails/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ids: Array.from(selectedIds), approved_by: 'batch-user' }),
      });
      setSelectedIds(new Set());
      await fetchEmails();
    } catch (err) {
      console.error('Batch action failed:', err);
    }
    setBatchLoading(false);
  };

  const handleBlastAction = async (action: 'quote_sent' | 'close', extra: Record<string, unknown>) => {
    if (!blast) return;
    try {
      await fetch('/api/blasts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, blast_id: blast.id, ...extra }),
      });
      // Refresh blast data
      const r = await fetch(`/api/blasts/${blast.id}`);
      const data = await r.json();
      if (data?.blast) setBlast(data.blast);
      if (data?.recipients) setBlastRecipients(data.recipients);
    } catch (err) {
      console.error('Blast action failed:', err);
    }
  };

  const expandedEmail = emails.find((e) => e.id === expandedId);

  // Determine if expanded email is a rate request
  const expandedIsRFQ = expandedEmail
    ? (expandedEmail.classificationParsed?.intents ?? []).some(
        (i) => i.intent === 'rate_request' || i.intent === 'rates'
      )
    : false;

  // Empty state: no IMAP configured
  if (imapConfigured === false) {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-center">
        <Mail size={48} className="text-gray-300 mb-4" />
        <h3 className="text-lg font-semibold text-gray-700 mb-2">Connect your email inbox</h3>
        <p className="text-sm text-gray-400 mb-6 max-w-sm">
          Configure your IMAP credentials in Settings to start receiving and processing freight emails.
        </p>
        <button
          onClick={() => setActivePage('settings')}
          className="btn-primary flex items-center gap-2"
        >
          <Settings size={16} />
          Go to Settings
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-semibold text-gray-900">Inbox</h2>
          <p className="text-sm text-gray-400 mt-0.5">{total} email{total !== 1 ? 's' : ''}</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              className="pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent w-64"
              placeholder="Search emails..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button
            onClick={fetchEmails}
            disabled={loading}
            className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors"
            title="Refresh"
          >
            <RefreshCw size={16} className={`text-gray-500 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={handleProcessNow}
            disabled={processing}
            className="btn-primary flex items-center gap-2"
          >
            <Play size={14} />
            {processing ? 'Processing...' : 'Process Now'}
          </button>
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 mb-4 border-b border-gray-100">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors -mb-px ${
              tab === t.id
                ? 'border-gray-900 text-gray-900'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Batch action bar */}
      {selectedIds.size > 0 && (
        <div className="flex items-center gap-3 px-4 py-3 bg-gray-900 text-white rounded-lg mb-3">
          <span className="text-sm font-medium">{selectedIds.size} selected</span>
          <div className="flex gap-2 ml-auto">
            <button
              onClick={() => handleBatchAction('approve')}
              disabled={batchLoading}
              className="px-3 py-1.5 text-xs font-medium bg-green-600 hover:bg-green-500 rounded-md transition-colors disabled:opacity-50"
            >
              Approve Selected
            </button>
            <button
              onClick={() => handleBatchAction('escalate')}
              disabled={batchLoading}
              className="px-3 py-1.5 text-xs font-medium bg-red-600 hover:bg-red-500 rounded-md transition-colors disabled:opacity-50"
            >
              Escalate Selected
            </button>
            <button
              onClick={() => handleBatchAction('ignore')}
              disabled={batchLoading}
              className="px-3 py-1.5 text-xs font-medium bg-gray-600 hover:bg-gray-500 rounded-md transition-colors disabled:opacity-50"
            >
              Ignore Selected
            </button>
            <button
              onClick={() => setSelectedIds(new Set())}
              className="p-1.5 hover:bg-gray-700 rounded transition-colors"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Email list */}
      <div className="flex-1 overflow-auto">
        {loading && emails.length === 0 ? (
          <div className="flex items-center justify-center h-40 text-gray-400 text-sm">Loading...</div>
        ) : emails.length === 0 ? (
          <EmptyInbox tab={tab} />
        ) : (
          <div className="border border-gray-100 rounded-xl overflow-hidden">
            {/* Select-all header */}
            <div className="flex items-center gap-3 px-4 py-2 bg-gray-50 border-b border-gray-100">
              <input
                type="checkbox"
                checked={selectedIds.size === emails.length && emails.length > 0}
                onChange={toggleSelectAll}
                className="rounded border-gray-300"
              />
              <span className="text-xs text-gray-400 font-medium uppercase tracking-wide">
                {emails.length} email{emails.length !== 1 ? 's' : ''}
              </span>
            </div>

            {emails.map((email) => (
              <div key={email.id} className="border-b border-gray-100 last:border-0">
                <EmailRow
                  email={email}
                  selected={selectedIds.has(email.id)}
                  expanded={expandedId === email.id}
                  onSelect={() => toggleSelect(email.id)}
                  onExpand={() => handleExpand(email)}
                />

                {expandedId === email.id && expandedEmail && (
                  <EmailDetail
                    email={expandedEmail}
                    editedDraft={editedDraft}
                    onDraftChange={setEditedDraft}
                    onApprove={() => handleApprove(email.id)}
                    onEscalate={() => handleStatusChange(email.id, 'escalated')}
                    onIgnore={() => handleStatusChange(email.id, 'ignored')}
                    actionLoading={actionLoading === email.id}
                    isRFQ={expandedIsRFQ}
                    blast={blast}
                    blastRecipients={blastRecipients}
                    blastLoading={blastLoading}
                    onBlastAction={handleBlastAction}
                    onGoToCarriers={() => setActivePage('carriers')}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// --- EmailRow ---

interface EmailRowProps {
  email: EnrichedEmail;
  selected: boolean;
  expanded: boolean;
  onSelect: () => void;
  onExpand: () => void;
}

function EmailRow({ email, selected, expanded, onSelect, onExpand }: EmailRowProps) {
  const status = STATUS_STYLES[email.status] || STATUS_STYLES.new;
  const classification = email.classificationParsed;
  const primaryIntent = classification?.intents?.[0];
  const intentStyle = primaryIntent ? INTENT_STYLES[primaryIntent.intent] : null;
  const pColor = priorityColor(email.priority || 0);

  return (
    <div
      className={`flex items-center gap-3 px-4 py-3 hover:bg-gray-50 cursor-pointer transition-colors ${
        selected ? 'bg-blue-50' : ''
      } ${expanded ? 'bg-gray-50' : ''}`}
    >
      <input
        type="checkbox"
        checked={selected}
        onChange={onSelect}
        onClick={(e) => e.stopPropagation()}
        className="rounded border-gray-300 flex-shrink-0"
      />

      {/* Priority dot */}
      <div
        className="w-2 h-2 rounded-full flex-shrink-0"
        style={{ backgroundColor: pColor }}
        title={`Priority: ${email.priority}`}
      />

      <div className="flex-1 min-w-0" onClick={onExpand}>
        <div className="flex items-center gap-2 mb-0.5">
          <span className="text-sm font-medium text-gray-900 truncate max-w-[200px]">
            {email.from_address}
          </span>
          {email.has_attachments ? (
            <Paperclip size={12} className="text-gray-400 flex-shrink-0" />
          ) : null}
          <span className="text-sm text-gray-600 truncate flex-1">{email.subject}</span>
        </div>

        <div className="flex items-center gap-2">
          {intentStyle && primaryIntent && (
            <span
              className="text-xs px-2 py-0.5 rounded-full font-medium"
              style={{ backgroundColor: intentStyle.bg, color: intentStyle.color }}
            >
              {primaryIntent.intent}
              {primaryIntent.confidence ? ` ${Math.round(primaryIntent.confidence * 100)}%` : ''}
            </span>
          )}
          {classification?.intents && classification.intents.length > 1 && (
            <span className="text-xs text-gray-400">+{classification.intents.length - 1}</span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 flex-shrink-0">
        <span
          className="text-xs px-2 py-0.5 rounded-full font-medium"
          style={{ backgroundColor: status.bg, color: status.color }}
        >
          {status.label}
        </span>
        <span className="text-xs text-gray-400 w-16 text-right">{formatTime(email.received_at)}</span>
        <button onClick={onExpand} className="text-gray-400 hover:text-gray-600 transition-colors">
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>
    </div>
  );
}

// --- EmailDetail ---

interface EmailDetailProps {
  email: EnrichedEmail;
  editedDraft: string;
  onDraftChange: (v: string) => void;
  onApprove: () => void;
  onEscalate: () => void;
  onIgnore: () => void;
  actionLoading: boolean;
  isRFQ: boolean;
  blast: CarrierBlast | null;
  blastRecipients: BlastRecipient[];
  blastLoading: boolean;
  onBlastAction: (action: 'quote_sent' | 'close', extra: Record<string, unknown>) => Promise<void>;
  onGoToCarriers: () => void;
}

function EmailDetail({
  email,
  editedDraft,
  onDraftChange,
  onApprove,
  onEscalate,
  onIgnore,
  actionLoading,
  isRFQ,
  blast,
  blastRecipients,
  blastLoading,
  onBlastAction,
  onGoToCarriers,
}: EmailDetailProps) {
  const classification = email.classificationParsed;
  const canApprove = !!email.draft_response && email.status !== 'sent';

  return (
    <div className="border-t border-gray-100 bg-white">
      {/* Classification summary bar */}
      {classification && (
        <div className="flex items-center gap-4 px-6 py-2 bg-gray-50 border-b border-gray-100 text-xs text-gray-500">
          <span>
            Intents:{' '}
            {classification.intents.map((i) => (
              <span key={i.intent} className="font-medium text-gray-700 mr-2">
                {i.intent} ({Math.round(i.confidence * 100)}%)
              </span>
            ))}
          </span>
          {classification.senderType && (
            <span>
              Sender: <span className="font-medium text-gray-700">{classification.senderType}</span>
            </span>
          )}
          {classification.priority && (
            <span>
              Priority: <span className="font-medium text-gray-700">{classification.priority.score}/10</span>
              {classification.priority.factors?.length > 0 && (
                <span className="text-gray-400 ml-1">({classification.priority.factors.join(', ')})</span>
              )}
            </span>
          )}
          {classification.entities && Object.keys(classification.entities).length > 0 && (
            <span>
              Entities:{' '}
              {Object.entries(classification.entities)
                .filter(([, v]) => v != null)
                .slice(0, 4)
                .map(([k, v]) => (
                  <span key={k} className="font-medium text-gray-700 mr-2">
                    {k}: {String(v)}
                  </span>
                ))}
            </span>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 divide-x divide-gray-100">
        {/* Left: original email */}
        <div className="p-6">
          <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-3">Original Email</div>
          <div className="space-y-1 mb-4 text-sm text-gray-700">
            <div><span className="text-gray-400">From:</span> {email.from_address}</div>
            <div><span className="text-gray-400">To:</span> {email.to_address}</div>
            {email.cc_addresses && (
              <div><span className="text-gray-400">CC:</span> {email.cc_addresses}</div>
            )}
            <div><span className="text-gray-400">Subject:</span> {email.subject}</div>
            <div><span className="text-gray-400">Received:</span> {new Date(email.received_at).toLocaleString()}</div>
          </div>

          <div className="text-sm text-gray-700 whitespace-pre-wrap bg-gray-50 rounded-lg p-4 max-h-64 overflow-y-auto text-xs leading-relaxed">
            {email.body_text || <span className="text-gray-400 italic">No text content</span>}
          </div>

          {/* Attachments */}
          {email.has_attachments ? (
            <div className="mt-3">
              <span className="text-xs text-gray-400 flex items-center gap-1">
                <Paperclip size={12} /> Attachments available — download via API
              </span>
            </div>
          ) : null}

          {/* Carrier Blast Panel */}
          {isRFQ && (
            <div className="mt-4">
              <BlastPanel
                blast={blast}
                recipients={blastRecipients}
                loading={blastLoading}
                shipperEmail={email.from_address}
                onBlastAction={onBlastAction}
                onGoToCarriers={onGoToCarriers}
              />
            </div>
          )}
        </div>

        {/* Right: draft response */}
        <div className="p-6 flex flex-col">
          <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-3">
            Draft Response
          </div>

          {email.draft_response ? (
            <>
              <textarea
                className="flex-1 text-sm text-gray-700 bg-gray-50 rounded-lg p-4 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-900 resize-none min-h-[200px] font-mono leading-relaxed"
                value={editedDraft}
                onChange={(e) => onDraftChange(e.target.value)}
              />
              {editedDraft !== email.draft_response && (
                <div className="flex items-center gap-1 mt-1 text-xs text-amber-600">
                  <AlertTriangle size={12} /> Draft edited — will be saved on approval
                </div>
              )}
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center bg-gray-50 rounded-lg border border-dashed border-gray-200">
              <div className="text-center text-gray-400">
                <Clock size={24} className="mx-auto mb-2" />
                <p className="text-sm">No draft yet</p>
                <p className="text-xs mt-1">Run &quot;Process Now&quot; to generate</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Action bar */}
      <div className="flex items-center gap-3 px-6 py-4 border-t border-gray-100 bg-gray-50">
        {canApprove && (
          <button
            onClick={onApprove}
            disabled={actionLoading}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-gray-900 text-white rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50"
          >
            <CheckCircle size={14} />
            {actionLoading ? 'Sending...' : editedDraft !== email.draft_response ? 'Edit & Approve' : 'Approve & Send'}
          </button>
        )}

        {email.status !== 'escalated' && (
          <button
            onClick={onEscalate}
            disabled={actionLoading}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-white border border-gray-200 text-red-600 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-50"
          >
            <AlertTriangle size={14} />
            Escalate
          </button>
        )}

        {email.status !== 'ignored' && email.status !== 'sent' && (
          <button
            onClick={onIgnore}
            disabled={actionLoading}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-white border border-gray-200 text-gray-500 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            <X size={14} />
            Ignore
          </button>
        )}

        {email.status === 'sent' && (
          <span className="flex items-center gap-2 text-sm text-green-600 font-medium">
            <CheckCircle size={14} />
            Sent {email.sent_at ? formatTime(email.sent_at) : ''}
          </span>
        )}
      </div>
    </div>
  );
}

// --- BlastPanel ---

const BLAST_STATUS_STYLES: Record<string, { bg: string; color: string; label: string }> = {
  pending:           { bg: '#F9FAFB', color: '#6B7280', label: 'Pending' },
  blasted:           { bg: '#EFF6FF', color: '#2563EB', label: 'Blasted' },
  partial_responses: { bg: '#FFF7ED', color: '#EA580C', label: 'Partial Responses' },
  quote_sent:        { bg: '#F0FDF4', color: '#16A34A', label: 'Quote Sent' },
  won:               { bg: '#F0FDF4', color: '#059669', label: 'Won' },
  lost:              { bg: '#FEF2F2', color: '#DC2626', label: 'Lost' },
  expired:           { bg: '#F9FAFB', color: '#9CA3AF', label: 'Expired' },
};

interface BlastPanelProps {
  blast: CarrierBlast | null;
  recipients: BlastRecipient[];
  loading: boolean;
  shipperEmail: string;
  onBlastAction: (action: 'quote_sent' | 'close', extra: Record<string, unknown>) => Promise<void>;
  onGoToCarriers: () => void;
}

function BlastPanel({ blast, recipients, loading, shipperEmail, onBlastAction, onGoToCarriers }: BlastPanelProps) {
  const [quoteAmount, setQuoteAmount] = useState('');
  const [actionPending, setActionPending] = useState(false);

  if (loading) {
    return (
      <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <Truck size={14} />
          <span className="font-medium uppercase tracking-wide">Carrier Blast</span>
        </div>
        <p className="text-xs text-gray-400 mt-2">Loading blast data...</p>
      </div>
    );
  }

  if (!blast) {
    return (
      <div className="border border-dashed border-gray-200 rounded-lg p-4 bg-gray-50">
        <div className="flex items-center gap-2 text-xs text-gray-400 mb-2">
          <Truck size={14} />
          <span className="font-medium uppercase tracking-wide">Carrier Blast</span>
        </div>
        <p className="text-sm text-gray-500 mb-3">No blast sent yet.</p>
        <p className="text-xs text-gray-400 mb-3">Add carrier contacts to enable auto-blast on rate requests.</p>
        <button
          onClick={onGoToCarriers}
          className="flex items-center gap-1.5 text-xs font-medium text-gray-700 hover:text-gray-900 transition-colors"
        >
          Go to Carrier Contacts
          <ArrowRight size={12} />
        </button>
      </div>
    );
  }

  const statusStyle = BLAST_STATUS_STYLES[blast.status] ?? BLAST_STATUS_STYLES.pending;
  const sentCount = recipients.filter((r) => r.blast_sent_at).length;
  const respondedCount = recipients.filter((r) => r.responded_at).length;
  const isClosed = blast.status === 'won' || blast.status === 'lost' || blast.status === 'expired';

  const handleLogQuote = async () => {
    if (!quoteAmount || isNaN(Number(quoteAmount))) return;
    setActionPending(true);
    await onBlastAction('quote_sent', {
      shipper_email: shipperEmail,
      quote_amount: Number(quoteAmount),
    });
    setQuoteAmount('');
    setActionPending(false);
  };

  const handleClose = async (outcome: 'won' | 'lost') => {
    setActionPending(true);
    await onBlastAction('close', { outcome });
    setActionPending(false);
  };

  return (
    <div className="border border-gray-200 rounded-lg bg-white overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-gray-50 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <Truck size={14} className="text-gray-500" />
          <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Carrier Blast</span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="text-xs px-2 py-0.5 rounded-full font-medium"
            style={{ backgroundColor: statusStyle.bg, color: statusStyle.color }}
          >
            {statusStyle.label}
          </span>
          {blast.acknowledgment_sent === 1 && (
            <span className="text-xs text-green-600 flex items-center gap-1">
              <CheckCircle size={11} /> Ack sent
            </span>
          )}
        </div>
      </div>

      <div className="px-4 py-3 space-y-3">
        {/* Route summary */}
        <div className="text-xs text-gray-600 flex flex-wrap items-center gap-x-2 gap-y-1">
          {(blast.origin_city || blast.origin_zip) && (
            <span className="font-medium text-gray-800">
              {blast.origin_city ?? blast.origin_zip}
            </span>
          )}
          {(blast.origin_city || blast.origin_zip) && (blast.destination_city || blast.destination_zip) && (
            <ArrowRight size={11} className="text-gray-400" />
          )}
          {(blast.destination_city || blast.destination_zip) && (
            <span className="font-medium text-gray-800">
              {blast.destination_city ?? blast.destination_zip}
            </span>
          )}
          {blast.equipment_type && (
            <span className="text-gray-500">| {blast.equipment_type.replace(/_/g, ' ')}</span>
          )}
          {blast.pickup_date && (
            <span className="text-gray-500">
              | Pickup: {new Date(blast.pickup_date).toLocaleDateString([], { month: 'short', day: 'numeric' })}
            </span>
          )}
          {blast.weight_lbs && (
            <span className="text-gray-500">| {blast.weight_lbs.toLocaleString()} lbs</span>
          )}
        </div>

        {/* Recipient count */}
        {recipients.length > 0 && (
          <div>
            <div className="text-xs text-gray-500 mb-1.5">
              Carrier Responses ({sentCount} sent, {respondedCount} responded)
            </div>
            <div className="border border-gray-100 rounded-lg overflow-hidden divide-y divide-gray-50">
              {recipients.map((r) => (
                <div key={r.id} className="flex items-center gap-3 px-3 py-2 text-xs">
                  <span className="font-medium text-gray-800 w-28 truncate" title={r.carrier_name}>
                    {r.carrier_name}
                  </span>
                  <span className="text-gray-400 flex-1 truncate">{r.carrier_email}</span>
                  <span className="w-16 text-right font-medium text-gray-700">
                    {r.rate_quoted != null ? `$${r.rate_quoted.toLocaleString()}` : '—'}
                  </span>
                  <span className={`w-24 text-right ${r.responded_at ? 'text-green-600' : 'text-gray-400'}`}>
                    {r.responded_at
                      ? r.available === 1
                        ? '✓ Available'
                        : r.available === 0
                        ? '✗ Unavailable'
                        : '✓ Responded'
                      : '⏳ Awaiting'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quote + close actions (only if not closed) */}
        {!isClosed && (
          <div className="pt-1 space-y-2">
            {blast.status !== 'quote_sent' && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500 whitespace-nowrap">Quote to shipper:</span>
                <div className="relative flex-1">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs">$</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    placeholder="0"
                    value={quoteAmount}
                    onChange={(e) => setQuoteAmount(e.target.value)}
                    className="w-full pl-5 pr-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 bg-white"
                  />
                </div>
                <button
                  onClick={handleLogQuote}
                  disabled={!quoteAmount || actionPending}
                  className="px-3 py-1.5 text-xs font-medium bg-gray-900 text-white rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-40 whitespace-nowrap"
                >
                  {actionPending ? 'Saving...' : 'Log Quote Sent'}
                </button>
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                onClick={() => handleClose('won')}
                disabled={actionPending}
                className="px-3 py-1.5 text-xs font-medium bg-green-600 text-white rounded-lg hover:bg-green-500 transition-colors disabled:opacity-40"
              >
                Mark Won
              </button>
              <button
                onClick={() => handleClose('lost')}
                disabled={actionPending}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-gray-200 text-red-600 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-40"
              >
                Mark Lost
              </button>
            </div>
          </div>
        )}

        {isClosed && (
          <div className={`text-xs font-medium ${blast.status === 'won' ? 'text-green-600' : blast.status === 'lost' ? 'text-red-500' : 'text-gray-400'}`}>
            Load {blast.status === 'won' ? 'won' : blast.status === 'lost' ? 'lost' : 'expired'}.
          </div>
        )}
      </div>
    </div>
  );
}

// --- EmptyInbox ---

function EmptyInbox({ tab }: { tab: TabStatus }) {
  const messages: Record<TabStatus, { icon: React.ReactNode; title: string; desc: string }> = {
    all: {
      icon: <Mail size={40} className="text-gray-300" />,
      title: 'No emails yet',
      desc: 'Waiting for new messages. Make sure your IMAP connection is configured.',
    },
    new: {
      icon: <Mail size={40} className="text-gray-300" />,
      title: 'Inbox is clear',
      desc: 'No new unprocessed emails.',
    },
    draft_ready: {
      icon: <Clock size={40} className="text-gray-300" />,
      title: 'No drafts waiting',
      desc: 'Drafts ready for approval will appear here.',
    },
    escalated: {
      icon: <AlertTriangle size={40} className="text-gray-300" />,
      title: 'No escalations',
      desc: 'Emails requiring human attention will appear here.',
    },
    sent: {
      icon: <CheckCircle size={40} className="text-gray-300" />,
      title: 'Nothing sent yet',
      desc: 'Approved and sent emails will appear here.',
    },
    ignored: {
      icon: <X size={40} className="text-gray-300" />,
      title: 'Nothing ignored',
      desc: 'Emails marked as ignored will appear here.',
    },
  };

  const m = messages[tab];
  return (
    <div className="flex flex-col items-center justify-center h-64 text-center">
      <div className="mb-3">{m.icon}</div>
      <h3 className="text-base font-semibold text-gray-600 mb-1">{m.title}</h3>
      <p className="text-sm text-gray-400 max-w-xs">{m.desc}</p>
    </div>
  );
}
