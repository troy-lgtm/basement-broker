'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Plus, RefreshCw, ChevronDown, ChevronUp, Truck,
  AlertTriangle, CheckCircle, Clock, Package, XCircle,
  DollarSign, Send, CreditCard, FileText, Download, Link, Check,
} from 'lucide-react';
import type { Load, LoadStatus, LoadEvent, LoadDocument } from '@/types';

const STATUS_CONFIG: Record<LoadStatus, { label: string; bg: string; color: string; icon: React.ReactNode }> = {
  quote:      { label: 'Quote',      bg: '#F9FAFB', color: '#6B7280', icon: <Clock size={12} /> },
  booked:     { label: 'Booked',     bg: '#EFF6FF', color: '#2563EB', icon: <Package size={12} /> },
  dispatched: { label: 'Dispatched', bg: '#FEF3C7', color: '#D97706', icon: <Send size={12} /> },
  in_transit: { label: 'In Transit', bg: '#FFF7ED', color: '#EA580C', icon: <Truck size={12} /> },
  delivered:  { label: 'Delivered',  bg: '#F0FDF4', color: '#16A34A', icon: <CheckCircle size={12} /> },
  exception:  { label: 'Exception',  bg: '#FEF2F2', color: '#DC2626', icon: <AlertTriangle size={12} /> },
  cancelled:  { label: 'Cancelled',  bg: '#F9FAFB', color: '#9CA3AF', icon: <XCircle size={12} /> },
  invoiced:   { label: 'Invoiced',   bg: '#F5F3FF', color: '#7C3AED', icon: <DollarSign size={12} /> },
  paid:       { label: 'Paid',       bg: '#ECFDF5', color: '#059669', icon: <CreditCard size={12} /> },
};

const TABS: { id: LoadStatus | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'quote', label: 'Quotes' },
  { id: 'booked', label: 'Booked' },
  { id: 'dispatched', label: 'Dispatched' },
  { id: 'in_transit', label: 'In Transit' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'exception', label: 'Exceptions' },
];

const EVENT_LABELS: Record<string, string> = {
  quoted: 'Rate quoted',
  booked: 'Load booked',
  dispatched: 'Carrier dispatched',
  pickup_confirmed: 'Pickup confirmed',
  in_transit: 'In transit',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  delayed: 'Delay flagged',
  exception: 'Exception reported',
  invoiced: 'Invoice submitted',
  paid: 'Payment received',
  note: 'Note',
};

function formatDate(iso: string | null): string {
  if (!iso) return '\u2014';
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '\u2014';
  return new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatCurrency(amount: number | null): string {
  if (amount == null) return '\u2014';
  return `$${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function LoadsPage() {
  const [loads, setLoads] = useState<Load[]>([]);
  const [total, setTotal] = useState(0);
  const [tab, setTab] = useState<LoadStatus | 'all'>('all');
  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [events, setEvents] = useState<LoadEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [alerts, setAlerts] = useState<import('@/types').MonitoringAlert[]>([]);

  const fetchLoads = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '200' });
      if (tab !== 'all') params.set('status', tab);
      const res = await fetch(`/api/loads?${params}`);
      const data = await res.json();
      setLoads(data.loads || []);
      setTotal(data.total || 0);
    } catch (err) {
      console.error('Failed to fetch loads:', err);
    }
    setLoading(false);
  }, [tab]);

  const fetchAlerts = useCallback(async () => {
    try {
      const res = await fetch('/api/monitoring');
      const data = await res.json();
      setAlerts((data.alerts || []).filter((a: import('@/types').MonitoringAlert) =>
        ['shipment_delayed', 'missing_pickup', 'shipment_exception'].includes(a.type)
      ));
    } catch { /* silent */ }
  }, []);

  useEffect(() => { fetchLoads(); }, [fetchLoads]);
  useEffect(() => { fetchAlerts(); }, [fetchAlerts]);
  useEffect(() => { setExpandedId(null); }, [tab]);

  const handleExpand = async (id: number) => {
    if (expandedId === id) { setExpandedId(null); return; }
    setExpandedId(id);
    setEventsLoading(true);
    try {
      const res = await fetch(`/api/loads/${id}/events`);
      const data = await res.json();
      setEvents(data.events || []);
    } catch { setEvents([]); }
    setEventsLoading(false);
  };

  const handleStatusChange = async (id: number, status: LoadStatus) => {
    await fetch(`/api/loads/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    fetchLoads();
    fetchAlerts();
    if (expandedId === id) {
      const res = await fetch(`/api/loads/${id}/events`);
      const data = await res.json();
      setEvents(data.events || []);
    }
  };

  const handleRunTracker = async () => {
    await fetch('/api/monitoring', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'run' }),
    });
    fetchLoads();
    fetchAlerts();
  };

  const expanded = loads.find((s) => s.id === expandedId);

  const countByStatus = loads.reduce<Record<string, number>>((acc, s) => {
    acc[s.status] = (acc[s.status] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="text-2xl font-semibold text-gray-900">Loads</h2>
          <p className="text-sm text-gray-400 mt-0.5">{total} total</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleRunTracker}
            className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors"
            title="Run load tracker now"
          >
            <RefreshCw size={16} className="text-gray-500" />
          </button>
          <button
            onClick={() => setShowCreateForm(!showCreateForm)}
            className="btn-primary flex items-center gap-2"
          >
            <Plus size={14} />
            Add Load
          </button>
        </div>
      </div>

      {/* Alert bar */}
      {alerts.length > 0 && (
        <div className="flex items-center gap-3 px-4 py-3 bg-red-50 border border-red-100 rounded-xl mb-4">
          <AlertTriangle size={16} className="text-red-500 flex-shrink-0" />
          <div className="flex-1 text-sm text-red-700">
            <span className="font-medium">{alerts.length} alert{alerts.length !== 1 ? 's' : ''} need attention:</span>{' '}
            {alerts.slice(0, 2).map((a) => a.message).join(' \u2022 ')}
            {alerts.length > 2 && ` \u2022 +${alerts.length - 2} more`}
          </div>
        </div>
      )}

      {/* Create form */}
      {showCreateForm && (
        <CreateLoadForm
          onCreated={() => { setShowCreateForm(false); fetchLoads(); }}
          onCancel={() => setShowCreateForm(false)}
        />
      )}

      {/* Tabs */}
      <div className="flex gap-1 mb-4 border-b border-gray-100 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors -mb-px ${
              tab === t.id ? 'border-gray-900 text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {t.label}
            {t.id !== 'all' && countByStatus[t.id] > 0 && (
              <span className="ml-2 text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded-full">
                {countByStatus[t.id]}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Load list */}
      <div className="flex-1 overflow-auto">
        {loading && loads.length === 0 ? (
          <div className="flex items-center justify-center h-40 text-gray-400 text-sm">Loading...</div>
        ) : loads.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <Truck size={40} className="text-gray-300 mb-3" />
            <h3 className="text-base font-semibold text-gray-600 mb-1">No loads yet</h3>
            <p className="text-sm text-gray-400">Add loads manually or they&apos;ll be created automatically when a blast is won.</p>
          </div>
        ) : (
          <div className="border border-gray-100 rounded-xl overflow-hidden">
            {loads.map((load) => {
              const cfg = STATUS_CONFIG[load.status];
              const isExpanded = expandedId === load.id;
              const loadAlerts = alerts.filter((a) => a.entity_id === load.id);
              const margin = (load.shipper_rate != null && load.carrier_rate != null)
                ? load.shipper_rate - load.carrier_rate
                : null;

              return (
                <div key={load.id} className="border-b border-gray-100 last:border-0">
                  <div
                    className={`flex items-center gap-4 px-4 py-3 hover:bg-gray-50 cursor-pointer transition-colors ${isExpanded ? 'bg-gray-50' : ''}`}
                    onClick={() => handleExpand(load.id)}
                  >
                    {/* Status badge */}
                    <span
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium flex-shrink-0"
                      style={{ backgroundColor: cfg.bg, color: cfg.color }}
                    >
                      {cfg.icon}
                      {cfg.label}
                    </span>

                    {/* PRO / reference */}
                    <div className="w-32 flex-shrink-0">
                      <div className="text-sm font-mono font-medium text-gray-900">
                        {load.pro_number || load.bol_number || `#${load.id}`}
                      </div>
                      {load.load_number && (
                        <div className="text-xs text-gray-400">Load {load.load_number}</div>
                      )}
                    </div>

                    {/* Carrier + customer */}
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-900 truncate">
                        {load.carrier_name || <span className="text-gray-400 font-normal">No carrier</span>}
                      </div>
                      {load.customer_name && (
                        <div className="text-xs text-gray-400 truncate">{load.customer_name}</div>
                      )}
                    </div>

                    {/* Route */}
                    <div className="hidden md:block flex-1 min-w-0 text-sm text-gray-500 truncate">
                      {load.pickup_address && load.delivery_address ? (
                        <span>{load.pickup_address} \u2192 {load.delivery_address}</span>
                      ) : load.ship_date ? (
                        <span>Ship: {formatDate(load.ship_date)}</span>
                      ) : null}
                    </div>

                    {/* Margin + rates */}
                    <div className="w-24 md:w-36 flex-shrink-0 text-right">
                      {margin != null ? (
                        <div className={`text-xs font-medium ${margin >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          Margin: {formatCurrency(margin)}
                        </div>
                      ) : load.carrier_rate ? (
                        <div className="text-xs text-gray-500">
                          Rate: {formatCurrency(load.carrier_rate)}
                        </div>
                      ) : load.booked_rate ? (
                        <div className="text-xs text-gray-400">{formatCurrency(load.booked_rate)}</div>
                      ) : null}
                      {load.scheduled_delivery ? (
                        <div className={`text-xs ${
                          load.status === 'in_transit' && new Date(load.scheduled_delivery) < new Date()
                            ? 'text-red-600 font-medium' : 'text-gray-400'
                        }`}>
                          Del: {formatDate(load.scheduled_delivery)}
                        </div>
                      ) : null}
                    </div>

                    {/* Alert indicator */}
                    {loadAlerts.length > 0 && (
                      <AlertTriangle size={14} className="text-red-500 flex-shrink-0" />
                    )}

                    <button className="text-gray-400 hover:text-gray-600 flex-shrink-0">
                      {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>
                  </div>

                  {/* Expanded detail */}
                  {isExpanded && expanded && expanded.id === load.id && (
                    <LoadDetail
                      load={expanded}
                      events={events}
                      eventsLoading={eventsLoading}
                      alerts={loadAlerts}
                      onStatusChange={(status) => handleStatusChange(load.id, status)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// Keep old export name for backward compat
export const ShipmentsPage = LoadsPage;

// --- LoadDetail ---

function LoadDetail({
  load,
  events,
  eventsLoading,
  alerts,
  onStatusChange,
}: {
  load: Load;
  events: LoadEvent[];
  eventsLoading: boolean;
  alerts: import('@/types').MonitoringAlert[];
  onStatusChange: (status: LoadStatus) => void;
}) {
  const NEXT_STATUSES: Partial<Record<LoadStatus, LoadStatus[]>> = {
    quote: ['booked', 'cancelled'],
    booked: ['dispatched', 'in_transit', 'exception', 'cancelled'],
    dispatched: ['in_transit', 'exception', 'cancelled'],
    in_transit: ['delivered', 'exception'],
    exception: ['in_transit', 'delivered', 'cancelled'],
    delivered: ['invoiced'],
    invoiced: ['paid'],
  };

  const nextStatuses = NEXT_STATUSES[load.status] || [];

  const margin = (load.shipper_rate != null && load.carrier_rate != null)
    ? load.shipper_rate - load.carrier_rate
    : null;
  const marginPct = (load.shipper_rate && margin != null)
    ? ((margin / load.shipper_rate) * 100).toFixed(1)
    : null;

  return (
    <div className="border-t border-gray-100 bg-white">
      <div className="grid grid-cols-3 divide-x divide-gray-100">
        {/* Left: load details */}
        <div className="p-5 col-span-2">
          <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-3">Load details</div>

          {/* Margin bar */}
          {(load.shipper_rate != null || load.carrier_rate != null) && (
            <div className="flex items-center gap-6 p-3 bg-gray-50 rounded-lg mb-4">
              {load.shipper_rate != null && (
                <div>
                  <div className="text-xs text-gray-400">Shipper rate</div>
                  <div className="text-sm font-medium text-gray-900">{formatCurrency(load.shipper_rate)}</div>
                </div>
              )}
              {load.carrier_rate != null && (
                <div>
                  <div className="text-xs text-gray-400">Carrier rate</div>
                  <div className="text-sm font-medium text-gray-900">{formatCurrency(load.carrier_rate)}</div>
                </div>
              )}
              {margin != null && (
                <div>
                  <div className="text-xs text-gray-400">Margin</div>
                  <div className={`text-sm font-semibold ${margin >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {formatCurrency(margin)} {marginPct && `(${marginPct}%)`}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm mb-4">
            {[
              ['PRO number', load.pro_number],
              ['BOL number', load.bol_number],
              ['Load number', load.load_number],
              ['Carrier', load.carrier_name],
              ['Carrier email', load.carrier_contact_email],
              ['Carrier company', load.carrier_company],
              ['MC number', load.carrier_mc_number],
              ['Customer', load.customer_name],
              ['Customer email', load.customer_email],
              ['Shipper company', load.shipper_company],
              ['Equipment', load.equipment_type],
              ['Commodity', load.commodity],
              ['Pickup address', load.pickup_address],
              ['Delivery address', load.delivery_address],
              ['Scheduled pickup', load.scheduled_pickup ? formatDateTime(load.scheduled_pickup) : null],
              ['Scheduled delivery', load.scheduled_delivery ? formatDateTime(load.scheduled_delivery) : null],
              ['Actual pickup', load.actual_pickup ? formatDateTime(load.actual_pickup) : null],
              ['Actual delivery', load.actual_delivery ? formatDateTime(load.actual_delivery) : null],
            ].filter(([, v]) => v).map(([label, value]) => (
              <div key={label as string}>
                <span className="text-gray-400">{label}: </span>
                <span className="text-gray-900 font-medium">{value}</span>
              </div>
            ))}
          </div>

          {load.special_instructions && (
            <div className="p-3 bg-blue-50 rounded-lg text-sm text-blue-700 mb-3">
              <span className="font-medium">Special instructions:</span> {load.special_instructions}
            </div>
          )}

          {load.source_blast_id && (
            <div className="text-xs text-gray-400 mb-3">
              Auto-created from blast #{load.source_blast_id}
            </div>
          )}

          {/* Copy tracking link */}
          {(load.pro_number || load.bol_number || load.load_number) && (
            <CopyTrackingLink load={load} />
          )}

          {load.exception_reason && (
            <div className="flex items-start gap-2 p-3 bg-red-50 rounded-lg text-sm text-red-700 mb-3">
              <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" />
              <span><span className="font-medium">Exception:</span> {load.exception_reason}</span>
            </div>
          )}

          {alerts.map((a) => (
            <div key={a.id} className="flex items-start gap-2 p-3 bg-amber-50 rounded-lg text-sm text-amber-800 mb-2">
              <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" />
              <span>{a.message}</span>
            </div>
          ))}

          {/* Documents section */}
          <DocumentsSection loadId={load.id} />

          {nextStatuses.length > 0 && (
            <div className="flex items-center gap-2 mt-4">
              <span className="text-xs text-gray-400">Move to:</span>
              {nextStatuses.map((s) => {
                const cfg = STATUS_CONFIG[s];
                return (
                  <button
                    key={s}
                    onClick={() => onStatusChange(s)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border rounded-md transition-colors hover:bg-gray-50"
                    style={{ borderColor: cfg.color, color: cfg.color }}
                  >
                    {cfg.icon}
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: timeline */}
        <div className="p-5">
          <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-3">Timeline</div>

          {eventsLoading ? (
            <div className="text-sm text-gray-400">Loading...</div>
          ) : events.length === 0 ? (
            <div className="text-sm text-gray-400 italic">No events yet</div>
          ) : (
            <div className="space-y-3">
              {events.map((event, i) => {
                let parsedData: Record<string, unknown> = {};
                try { parsedData = event.event_data ? JSON.parse(event.event_data) : {}; } catch { /* */ }
                const isLast = i === events.length - 1;
                return (
                  <div key={event.id} className="relative flex gap-3">
                    {!isLast && (
                      <div className="absolute left-[7px] top-[18px] bottom-0 w-px bg-gray-100" />
                    )}
                    <div className="w-3.5 h-3.5 rounded-full bg-gray-200 border-2 border-white flex-shrink-0 mt-0.5 ring-2 ring-gray-100" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-gray-700">
                        {EVENT_LABELS[event.event_type] || event.event_type}
                      </div>
                      {!!parsedData.email_subject && (
                        <div className="text-xs text-gray-400 truncate">{String(parsedData.email_subject)}</div>
                      )}
                      {!!parsedData.note && (
                        <div className="text-xs text-gray-400 truncate">{String(parsedData.note)}</div>
                      )}
                      <div className="text-xs text-gray-300 mt-0.5">{formatDateTime(event.created_at)}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// --- DocumentsSection ---

// --- CopyTrackingLink ---

function CopyTrackingLink({ load }: { load: Load }) {
  const [copied, setCopied] = useState(false);
  const ref = load.pro_number || load.bol_number || load.load_number;
  if (!ref) return null;

  const trackingUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/track/${encodeURIComponent(ref)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(trackingUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* fallback */ }
  };

  return (
    <div className="flex items-center gap-2 mb-3">
      <button
        onClick={handleCopy}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-gray-200 rounded-md hover:bg-gray-50 transition-colors"
      >
        {copied ? <Check size={12} className="text-green-600" /> : <Link size={12} />}
        {copied ? 'Copied' : 'Copy tracking link'}
      </button>
      <span className="text-xs text-gray-300 truncate max-w-[300px]">{trackingUrl}</span>
    </div>
  );
}

const DOC_TYPE_LABELS: Record<string, string> = {
  rate_con: 'Rate confirmation',
  invoice: 'Invoice',
  bol: 'Bill of lading',
  pod: 'Proof of delivery',
  other: 'Document',
};

function DocumentsSection({ loadId }: { loadId: number }) {
  const [documents, setDocuments] = useState<LoadDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState<string | null>(null);

  const fetchDocuments = useCallback(async () => {
    try {
      const res = await fetch(`/api/loads/${loadId}/documents`);
      const data = await res.json();
      setDocuments(data.documents || []);
    } catch { /* silent */ }
    setLoading(false);
  }, [loadId]);

  useEffect(() => { fetchDocuments(); }, [fetchDocuments]);

  const handleGenerate = async (type: 'rate_con' | 'invoice') => {
    setGenerating(type);
    try {
      const res = await fetch(`/api/loads/${loadId}/documents/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type }),
      });
      if (res.ok) {
        await fetchDocuments();
      }
    } catch (err) {
      console.error('Failed to generate document:', err);
    }
    setGenerating(null);
  };

  return (
    <div className="mt-4 mb-4">
      <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-3">Documents</div>

      {/* Document list */}
      {loading ? (
        <div className="text-sm text-gray-400">Loading...</div>
      ) : documents.length > 0 ? (
        <div className="space-y-2 mb-3">
          {documents.map((doc) => (
            <div key={doc.id} className="flex items-center gap-3 p-2 bg-gray-50 rounded-lg">
              <FileText size={14} className="text-gray-400 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-gray-900 truncate">
                  {DOC_TYPE_LABELS[doc.document_type] || doc.document_type}
                </div>
                <div className="text-xs text-gray-400">{doc.filename}</div>
              </div>
              <div className="text-xs text-gray-400 flex-shrink-0">
                {new Date(doc.uploaded_at).toLocaleDateString()}
              </div>
              <a
                href={`/api/documents/${doc.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded transition-colors"
              >
                <Download size={12} />
                Download
              </a>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-sm text-gray-400 italic mb-3">No documents yet</div>
      )}

      {/* Generate buttons */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => handleGenerate('rate_con')}
          disabled={generating !== null}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-gray-200 rounded-md hover:bg-gray-50 transition-colors disabled:opacity-50"
        >
          <FileText size={12} />
          {generating === 'rate_con' ? 'Generating...' : 'Generate rate confirmation'}
        </button>
        <button
          onClick={() => handleGenerate('invoice')}
          disabled={generating !== null}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-gray-200 rounded-md hover:bg-gray-50 transition-colors disabled:opacity-50"
        >
          <FileText size={12} />
          {generating === 'invoice' ? 'Generating...' : 'Generate invoice'}
        </button>
      </div>
    </div>
  );
}

// --- CreateLoadForm ---

function CreateLoadForm({ onCreated, onCancel }: { onCreated: () => void; onCancel: () => void }) {
  const [form, setForm] = useState({
    ship_date: new Date().toISOString().split('T')[0],
    carrier_name: '',
    pro_number: '',
    customer_name: '',
    customer_email: '',
    pickup_address: '',
    delivery_address: '',
    scheduled_pickup: '',
    scheduled_delivery: '',
    shipper_rate: '',
    carrier_rate: '',
    equipment_type: 'dry_van',
  });
  const [saving, setSaving] = useState(false);

  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const handleSubmit = async () => {
    setSaving(true);
    try {
      const shipperRate = form.shipper_rate ? parseFloat(form.shipper_rate) : undefined;
      const carrierRate = form.carrier_rate ? parseFloat(form.carrier_rate) : undefined;
      await fetch('/api/loads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          shipper_rate: shipperRate,
          carrier_rate: carrierRate,
          booked_rate: carrierRate,
          status: 'booked',
        }),
      });
      onCreated();
    } catch (err) {
      console.error('Failed to create load:', err);
    }
    setSaving(false);
  };

  return (
    <div className="border border-gray-200 rounded-xl p-5 mb-4 bg-white">
      <div className="text-sm font-semibold text-gray-900 mb-4">New load</div>
      <div className="grid grid-cols-3 gap-4 mb-4">
        {[
          ['PRO number', 'pro_number', 'text', 'PRO 123456789'],
          ['Carrier name', 'carrier_name', 'text', 'XYZ Trucking'],
          ['Shipper rate ($)', 'shipper_rate', 'number', '1500'],
          ['Carrier rate ($)', 'carrier_rate', 'number', '1200'],
          ['Customer name', 'customer_name', 'text', 'Acme Corp'],
          ['Customer email', 'customer_email', 'email', 'buyer@acme.com'],
          ['Ship date', 'ship_date', 'date', ''],
          ['Pickup address', 'pickup_address', 'text', 'Los Angeles, CA 90012'],
          ['Delivery address', 'delivery_address', 'text', 'San Francisco, CA 94105'],
          ['Scheduled delivery', 'scheduled_delivery', 'date', ''],
        ].map(([label, key, type, placeholder]) => (
          <div key={key as string}>
            <label className="label">{label}</label>
            <input
              className="input"
              type={type as string}
              placeholder={placeholder as string}
              value={form[key as keyof typeof form]}
              onChange={(e) => set(key as string, e.target.value)}
            />
          </div>
        ))}
        <div>
          <label className="label">Equipment type</label>
          <select
            className="input"
            value={form.equipment_type}
            onChange={(e) => set('equipment_type', e.target.value)}
          >
            <option value="dry_van">Dry van</option>
            <option value="flatbed">Flatbed</option>
            <option value="reefer">Reefer</option>
            <option value="box_truck">Box truck</option>
            <option value="cargo_van">Cargo van</option>
          </select>
        </div>
      </div>
      <div className="flex gap-3">
        <button onClick={handleSubmit} disabled={saving} className="btn-primary">
          {saving ? 'Creating...' : 'Create load'}
        </button>
        <button onClick={onCancel} className="btn-secondary">Cancel</button>
      </div>
    </div>
  );
}
