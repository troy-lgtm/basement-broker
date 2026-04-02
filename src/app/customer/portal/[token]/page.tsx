'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import {
  Package, Truck, CheckCircle, Clock, AlertTriangle, Send,
  FileText, Download, DollarSign, MapPin, ChevronDown, ChevronUp,
} from 'lucide-react';
import type { LoadStatus, LoadEvent } from '@/types';

interface CustomerInfo {
  email_address: string;
  name: string | null;
  company: string | null;
}

interface DashboardStats {
  total_loads: number;
  active_loads: number;
  delivered_loads: number;
  total_spent: number;
}

interface CustomerLoad {
  id: number;
  status: LoadStatus;
  pro_number: string | null;
  bol_number: string | null;
  load_number: string | null;
  customer_name: string | null;
  carrier_name: string | null;
  equipment_type: string | null;
  commodity: string | null;
  pickup_address: string | null;
  delivery_address: string | null;
  scheduled_pickup: string | null;
  scheduled_delivery: string | null;
  actual_pickup: string | null;
  actual_delivery: string | null;
  exception_reason: string | null;
  shipper_rate: number | null;
  created_at: string;
}

interface LoadDocument {
  id: number;
  document_type: string;
  filename: string;
  uploaded_at: string;
}

interface CompanyInfo {
  name: string;
  phone: string;
}

const STATUS_CONFIG: Record<string, { label: string; bg: string; color: string; icon: React.ReactNode }> = {
  booked:     { label: 'Booked',     bg: '#EFF6FF', color: '#2563EB', icon: <Package size={12} /> },
  dispatched: { label: 'Dispatched', bg: '#FEF3C7', color: '#D97706', icon: <Send size={12} /> },
  in_transit: { label: 'In Transit', bg: '#FFF7ED', color: '#EA580C', icon: <Truck size={12} /> },
  delivered:  { label: 'Delivered',  bg: '#F0FDF4', color: '#16A34A', icon: <CheckCircle size={12} /> },
  invoiced:   { label: 'Invoiced',   bg: '#F5F3FF', color: '#7C3AED', icon: <DollarSign size={12} /> },
  paid:       { label: 'Paid',       bg: '#ECFDF5', color: '#059669', icon: <CheckCircle size={12} /> },
  exception:  { label: 'Exception',  bg: '#FEF2F2', color: '#DC2626', icon: <AlertTriangle size={12} /> },
  cancelled:  { label: 'Cancelled',  bg: '#F9FAFB', color: '#9CA3AF', icon: <Package size={12} /> },
};

const EVENT_LABELS: Record<string, string> = {
  quoted: 'Rate quoted', booked: 'Load booked', dispatched: 'Carrier dispatched',
  pickup_confirmed: 'Pickup confirmed', in_transit: 'In transit', delivered: 'Delivered',
  delayed: 'Delay reported', exception: 'Exception reported', invoiced: 'Invoice sent',
  paid: 'Payment received', note: 'Update',
};

const DOC_TYPE_LABELS: Record<string, string> = {
  rate_con: 'Rate confirmation', invoice: 'Invoice', bol: 'Bill of lading', pod: 'Proof of delivery', other: 'Document',
};

function formatDate(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatCurrency(amount: number | null): string {
  if (amount == null) return '$0.00';
  return `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function CustomerPortalPage() {
  const params = useParams();
  const token = params.token as string;
  const [customer, setCustomer] = useState<CustomerInfo | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [company, setCompany] = useState<CompanyInfo>({ name: '', phone: '' });
  const [loads, setLoads] = useState<CustomerLoad[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [expandedData, setExpandedData] = useState<{ events: LoadEvent[]; documents: LoadDocument[] } | null>(null);
  const [expandLoading, setExpandLoading] = useState(false);

  const fetchPortal = useCallback(async () => {
    try {
      const [portalRes, loadsRes] = await Promise.all([
        fetch(`/api/customer-portal/${token}`),
        fetch(`/api/customer-portal/${token}/loads`),
      ]);
      if (!portalRes.ok) { setError('Invalid or expired portal link'); return; }
      const portalData = await portalRes.json();
      const loadsData = await loadsRes.json();
      setCustomer(portalData.customer);
      setStats(portalData.stats);
      if (portalData.company) setCompany(portalData.company);
      setLoads(loadsData.loads || []);
    } catch {
      setError('Failed to load portal');
    }
    setLoading(false);
  }, [token]);

  useEffect(() => { fetchPortal(); }, [fetchPortal]);

  const handleExpand = async (loadId: number) => {
    if (expandedId === loadId) { setExpandedId(null); setExpandedData(null); return; }
    setExpandedId(loadId);
    setExpandLoading(true);
    try {
      const res = await fetch(`/api/customer-portal/${token}/loads/${loadId}`);
      const data = await res.json();
      setExpandedData({ events: data.events || [], documents: data.documents || [] });
    } catch { setExpandedData({ events: [], documents: [] }); }
    setExpandLoading(false);
  };

  if (loading) {
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center"><div className="text-gray-400 text-sm">Loading your portal...</div></div>;
  }

  if (error || !customer) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center gap-4">
        <Package size={48} className="text-gray-300" />
        <h1 className="text-xl font-semibold text-gray-700">Portal access expired</h1>
        <p className="text-sm text-gray-400">Please request a new portal link from your broker.</p>
        <a href="/customer/login" className="text-sm text-blue-600 hover:underline">Back to login</a>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <div className="text-lg font-semibold text-gray-900">{company.name || 'Customer portal'}</div>
            <div className="text-xs text-gray-400">{customer.name || customer.email_address}</div>
          </div>
          {company.phone && <div className="text-sm text-gray-500">{company.phone}</div>}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8">
        <h1 className="text-2xl font-semibold text-gray-900 mb-6">Your shipments</h1>

        {/* Stats row */}
        {stats && (
          <div className="grid grid-cols-4 gap-4 mb-8">
            <div className="bg-white border border-gray-100 rounded-xl p-4">
              <div className="text-xs text-gray-400 mb-1">Total loads</div>
              <div className="text-xl font-semibold text-gray-900">{stats.total_loads}</div>
            </div>
            <div className="bg-white border border-gray-100 rounded-xl p-4">
              <div className="text-xs text-gray-400 mb-1">Active</div>
              <div className="text-xl font-semibold text-blue-600">{stats.active_loads}</div>
            </div>
            <div className="bg-white border border-gray-100 rounded-xl p-4">
              <div className="text-xs text-gray-400 mb-1">Delivered</div>
              <div className="text-xl font-semibold text-green-600">{stats.delivered_loads}</div>
            </div>
            <div className="bg-white border border-gray-100 rounded-xl p-4">
              <div className="text-xs text-gray-400 mb-1">Total spend</div>
              <div className="text-xl font-semibold text-gray-900">{formatCurrency(stats.total_spent)}</div>
            </div>
          </div>
        )}

        {/* Loads list */}
        {loads.length === 0 ? (
          <div className="bg-white border border-gray-100 rounded-xl p-12 text-center">
            <Package size={40} className="text-gray-300 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-gray-600 mb-1">No shipments yet</h3>
            <p className="text-sm text-gray-400">Your shipments will appear here once booked.</p>
          </div>
        ) : (
          <div className="bg-white border border-gray-100 rounded-xl overflow-hidden">
            {loads.map(load => {
              const cfg = STATUS_CONFIG[load.status] || STATUS_CONFIG.booked;
              const isExpanded = expandedId === load.id;

              return (
                <div key={load.id} className="border-b border-gray-100 last:border-0">
                  <div
                    className={`flex items-center gap-4 px-5 py-4 hover:bg-gray-50 cursor-pointer transition-colors ${isExpanded ? 'bg-gray-50' : ''}`}
                    onClick={() => handleExpand(load.id)}
                  >
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium flex-shrink-0" style={{ backgroundColor: cfg.bg, color: cfg.color }}>
                      {cfg.icon} {cfg.label}
                    </span>
                    <div className="w-28 flex-shrink-0">
                      <div className="text-sm font-mono font-medium text-gray-900">{load.pro_number || load.bol_number || `#${load.id}`}</div>
                    </div>
                    <div className="flex-1 text-sm text-gray-500 truncate">
                      {load.pickup_address && load.delivery_address ? `${load.pickup_address} \u2192 ${load.delivery_address}` : ''}
                    </div>
                    {load.shipper_rate != null && (
                      <div className="text-sm font-medium text-gray-900 flex-shrink-0">{formatCurrency(load.shipper_rate)}</div>
                    )}
                    {load.scheduled_delivery && (
                      <div className="text-xs text-gray-400 flex-shrink-0 w-24 text-right">{formatDate(load.scheduled_delivery)}</div>
                    )}
                    <button className="text-gray-400 flex-shrink-0">
                      {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-gray-100 px-5 py-5 bg-white">
                      {expandLoading ? (
                        <div className="text-sm text-gray-400">Loading details...</div>
                      ) : expandedData ? (
                        <div className="grid grid-cols-2 gap-6">
                          {/* Left: details */}
                          <div>
                            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm mb-4">
                              {[
                                ['Carrier', load.carrier_name],
                                ['Equipment', load.equipment_type],
                                ['Pickup', load.pickup_address],
                                ['Delivery', load.delivery_address],
                                ['Scheduled pickup', formatDate(load.scheduled_pickup)],
                                ['Scheduled delivery', formatDate(load.scheduled_delivery)],
                                ['Actual pickup', load.actual_pickup ? formatDateTime(load.actual_pickup) : null],
                                ['Actual delivery', load.actual_delivery ? formatDateTime(load.actual_delivery) : null],
                              ].filter(([, v]) => v).map(([label, value]) => (
                                <div key={label as string}>
                                  <span className="text-gray-400">{label}: </span>
                                  <span className="text-gray-900 font-medium">{value}</span>
                                </div>
                              ))}
                            </div>

                            {load.exception_reason && (
                              <div className="flex items-start gap-2 p-3 bg-red-50 rounded-lg text-sm text-red-700 mb-3">
                                <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" />
                                <span>{load.exception_reason}</span>
                              </div>
                            )}

                            {/* Documents */}
                            {expandedData.documents.length > 0 && (
                              <div className="mt-4">
                                <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-2">Documents</div>
                                <div className="space-y-2">
                                  {expandedData.documents.map(doc => (
                                    <div key={doc.id} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                                      <div className="flex items-center gap-2">
                                        <FileText size={14} className="text-gray-400" />
                                        <span className="text-sm text-gray-700">{DOC_TYPE_LABELS[doc.document_type] || doc.document_type}</span>
                                      </div>
                                      <a
                                        href={`/api/documents/${doc.id}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800"
                                      >
                                        <Download size={12} /> Download
                                      </a>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Right: timeline */}
                          <div>
                            <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-3">Timeline</div>
                            {expandedData.events.length === 0 ? (
                              <div className="text-sm text-gray-400 italic">No events yet</div>
                            ) : (
                              <div className="space-y-3">
                                {[...expandedData.events].reverse().map((event, i) => {
                                  let parsedData: Record<string, unknown> = {};
                                  try { parsedData = event.event_data ? JSON.parse(event.event_data) : {}; } catch { /* */ }
                                  return (
                                    <div key={event.id} className="relative flex gap-3">
                                      {i < expandedData.events.length - 1 && (
                                        <div className="absolute left-[7px] top-[18px] bottom-0 w-px bg-gray-100" />
                                      )}
                                      <div className={`w-3.5 h-3.5 rounded-full border-2 border-white flex-shrink-0 mt-0.5 ring-2 ${i === 0 ? 'bg-green-600 ring-green-100' : 'bg-gray-300 ring-gray-100'}`} />
                                      <div className="min-w-0 flex-1">
                                        <div className={`text-xs ${i === 0 ? 'font-semibold text-gray-900' : 'font-medium text-gray-700'}`}>
                                          {EVENT_LABELS[event.event_type] || event.event_type}
                                        </div>
                                        {!!parsedData.note && <div className="text-xs text-gray-400 mt-0.5">{String(parsedData.note)}</div>}
                                        <div className="text-xs text-gray-300 mt-0.5">{formatDateTime(event.created_at)}</div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      <footer className="border-t border-gray-200 bg-white mt-8">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="text-xs text-gray-400">{company.name}</div>
          <div className="text-xs text-gray-300">Powered by freight agent</div>
        </div>
      </footer>
    </div>
  );
}
