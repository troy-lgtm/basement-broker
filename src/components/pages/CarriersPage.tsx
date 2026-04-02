'use client';

import { useEffect, useState, useCallback } from 'react';
import { RefreshCw, Star, AlertTriangle, TrendingDown, Plus, X, Pencil, Trash2, Users } from 'lucide-react';
import type { CarrierSummary } from '@/lib/db/carriers';

interface CarrierWithScore extends CarrierSummary {
  on_time_rate: number | null;
  acceptance_rate: number | null;
  issue_rate: number | null;
  score: number;
}

interface CarrierContact {
  id: number;
  carrier_name: string;
  contact_name: string | null;
  email: string;
  phone: string | null;
  equipment_types: string;
  preferred_lanes: string | null;
  notes: string | null;
  is_active: number;
  created_at: string;
}

const EQUIPMENT_TYPES = [
  { value: 'dry_van', label: 'Dry Van' },
  { value: 'reefer', label: 'Reefer' },
  { value: 'flatbed', label: 'Flatbed' },
  { value: 'step_deck', label: 'Step Deck' },
  { value: 'box_truck', label: 'Box Truck' },
];

function ScoreBar({ score }: { score: number }) {
  const color = score >= 80 ? '#16A34A' : score >= 60 ? '#D97706' : '#DC2626';
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${score}%`, backgroundColor: color }}
        />
      </div>
      <span className="text-sm font-semibold w-8 text-right" style={{ color }}>
        {score}
      </span>
    </div>
  );
}

function pct(v: number | null): string {
  if (v == null) return '—';
  return `${Math.round(v * 100)}%`;
}

function ScoreBadge({ score }: { score: number }) {
  if (score >= 80) return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700 bg-green-50 px-2 py-0.5 rounded-full">
      <Star size={10} fill="currentColor" /> Preferred
    </span>
  );
  if (score >= 60) return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
      <AlertTriangle size={10} /> Watch
    </span>
  );
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 bg-red-50 px-2 py-0.5 rounded-full">
      <TrendingDown size={10} /> Declining
    </span>
  );
}

// --- Contact form state shape ---
interface ContactFormState {
  carrier_name: string;
  contact_name: string;
  email: string;
  phone: string;
  equipment_types: string[]; // array of values
  preferred_lanes: string;
  notes: string;
  is_active: boolean;
}

const emptyForm = (): ContactFormState => ({
  carrier_name: '',
  contact_name: '',
  email: '',
  phone: '',
  equipment_types: [],
  preferred_lanes: '',
  notes: '',
  is_active: true,
});

// --- ContactModal ---

interface ContactModalProps {
  initial: ContactFormState;
  title: string;
  saving: boolean;
  onSave: (form: ContactFormState) => void;
  onClose: () => void;
}

function ContactModal({ initial, title, saving, onSave, onClose }: ContactModalProps) {
  const [form, setForm] = useState<ContactFormState>(initial);

  const toggleEquipment = (val: string) => {
    setForm((f) => ({
      ...f,
      equipment_types: f.equipment_types.includes(val)
        ? f.equipment_types.filter((v) => v !== val)
        : [...f.equipment_types, val],
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(form);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 className="text-base font-semibold text-gray-900">{title}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-4 space-y-4 max-h-[70vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Carrier Name *</label>
              <input
                required
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900"
                value={form.carrier_name}
                onChange={(e) => setForm((f) => ({ ...f, carrier_name: e.target.value }))}
                placeholder="ACME Trucking"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Contact Name</label>
              <input
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900"
                value={form.contact_name}
                onChange={(e) => setForm((f) => ({ ...f, contact_name: e.target.value }))}
                placeholder="John Smith"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Email *</label>
              <input
                required
                type="email"
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="dispatch@carrier.com"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Phone</label>
              <input
                type="tel"
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="(555) 000-0000"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-2">Equipment Types *</label>
            <div className="flex flex-wrap gap-2">
              {EQUIPMENT_TYPES.map((et) => (
                <label
                  key={et.value}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                    form.equipment_types.includes(et.value)
                      ? 'bg-gray-900 text-white border-gray-900'
                      : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={form.equipment_types.includes(et.value)}
                    onChange={() => toggleEquipment(et.value)}
                  />
                  {et.label}
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">
              Preferred Lanes
              <span className="font-normal text-gray-400 ml-1">(optional — leave blank for all lanes)</span>
            </label>
            <textarea
              rows={2}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 resize-none"
              value={form.preferred_lanes}
              onChange={(e) => setForm((f) => ({ ...f, preferred_lanes: e.target.value }))}
              placeholder="e.g., 606→303, 77002→30301"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Notes</label>
            <textarea
              rows={2}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 resize-none"
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Any notes about this contact..."
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="is_active_toggle"
              checked={form.is_active}
              onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
              className="rounded border-gray-300"
            />
            <label htmlFor="is_active_toggle" className="text-sm text-gray-600 cursor-pointer">
              Active (included in auto-blast)
            </label>
          </div>
        </form>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 bg-gray-50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => onSave(form)}
            disabled={saving || !form.carrier_name || !form.email || form.equipment_types.length === 0}
            className="px-4 py-2 text-sm font-medium bg-gray-900 text-white rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-40"
          >
            {saving ? 'Saving...' : 'Save Contact'}
          </button>
        </div>
      </div>
    </div>
  );
}

// --- Main CarriersPage ---

export function CarriersPage() {
  const [activeTab, setActiveTab] = useState<'scorecards' | 'contacts'>('scorecards');

  // Scorecards state
  const [carriers, setCarriers] = useState<CarrierWithScore[]>([]);
  const [loading, setLoading] = useState(false);
  const [alerts, setAlerts] = useState<import('@/types').MonitoringAlert[]>([]);

  // Contacts state
  const [contacts, setContacts] = useState<CarrierContact[]>([]);
  const [contactsLoading, setContactsLoading] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editContact, setEditContact] = useState<CarrierContact | null>(null);
  const [savingContact, setSavingContact] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const fetchCarriers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/carriers');
      const data = await res.json();
      setCarriers(data.carriers || []);
    } catch (err) {
      console.error('Failed to fetch carriers:', err);
    }
    setLoading(false);
  }, []);

  const fetchContacts = useCallback(async () => {
    setContactsLoading(true);
    try {
      const res = await fetch('/api/carrier-contacts');
      const data = await res.json();
      setContacts(data.contacts || data || []);
    } catch (err) {
      console.error('Failed to fetch contacts:', err);
    }
    setContactsLoading(false);
  }, []);

  useEffect(() => {
    fetchCarriers();
    fetch('/api/monitoring')
      .then((r) => r.json())
      .then((d) => setAlerts(
        (d.alerts || []).filter((a: import('@/types').MonitoringAlert) => a.type === 'carrier_declining')
      ))
      .catch(() => {});
  }, [fetchCarriers]);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  const decliningAlertNames = new Set(alerts.map((a) => a.entity_name));

  // --- Contact CRUD ---

  const handleAddContact = async (form: ContactFormState) => {
    setSavingContact(true);
    try {
      await fetch('/api/carrier-contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          carrier_name: form.carrier_name,
          contact_name: form.contact_name || null,
          email: form.email,
          phone: form.phone || null,
          equipment_types: form.equipment_types.join(','),
          preferred_lanes: form.preferred_lanes || null,
          notes: form.notes || null,
          is_active: form.is_active ? 1 : 0,
        }),
      });
      setShowAddModal(false);
      await fetchContacts();
    } catch (err) {
      console.error('Failed to add contact:', err);
    }
    setSavingContact(false);
  };

  const handleEditContact = async (form: ContactFormState) => {
    if (!editContact) return;
    setSavingContact(true);
    try {
      await fetch(`/api/carrier-contacts/${editContact.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          carrier_name: form.carrier_name,
          contact_name: form.contact_name || null,
          email: form.email,
          phone: form.phone || null,
          equipment_types: form.equipment_types.join(','),
          preferred_lanes: form.preferred_lanes || null,
          notes: form.notes || null,
          is_active: form.is_active ? 1 : 0,
        }),
      });
      setEditContact(null);
      await fetchContacts();
    } catch (err) {
      console.error('Failed to edit contact:', err);
    }
    setSavingContact(false);
  };

  const handleDeleteContact = async (id: number) => {
    if (!confirm('Delete this carrier contact?')) return;
    setDeletingId(id);
    try {
      await fetch(`/api/carrier-contacts/${id}`, { method: 'DELETE' });
      await fetchContacts();
    } catch (err) {
      console.error('Failed to delete contact:', err);
    }
    setDeletingId(null);
  };

  const contactToForm = (c: CarrierContact): ContactFormState => ({
    carrier_name: c.carrier_name,
    contact_name: c.contact_name ?? '',
    email: c.email,
    phone: c.phone ?? '',
    equipment_types: c.equipment_types ? c.equipment_types.split(',').map((s) => s.trim()).filter(Boolean) : [],
    preferred_lanes: c.preferred_lanes ?? '',
    notes: c.notes ?? '',
    is_active: c.is_active === 1,
  });

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-semibold text-gray-900">Carriers</h2>
          <p className="text-sm text-gray-400 mt-0.5">
            {activeTab === 'scorecards'
              ? 'Performance scored automatically from shipment history'
              : 'Contacts used for carrier blast on rate requests'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {activeTab === 'scorecards' && (
            <button
              onClick={fetchCarriers}
              disabled={loading}
              className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors"
              title="Refresh"
            >
              <RefreshCw size={16} className={`text-gray-500 ${loading ? 'animate-spin' : ''}`} />
            </button>
          )}
          {activeTab === 'contacts' && (
            <>
              <button
                onClick={fetchContacts}
                disabled={contactsLoading}
                className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors"
                title="Refresh"
              >
                <RefreshCw size={16} className={`text-gray-500 ${contactsLoading ? 'animate-spin' : ''}`} />
              </button>
              <button
                onClick={() => setShowAddModal(true)}
                className="btn-primary flex items-center gap-2"
              >
                <Plus size={14} />
                Add Contact
              </button>
            </>
          )}
        </div>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-1 mb-4 border-b border-gray-100">
        <button
          onClick={() => setActiveTab('scorecards')}
          className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium border-b-2 transition-colors -mb-px ${
            activeTab === 'scorecards'
              ? 'border-gray-900 text-gray-900'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <Star size={14} />
          Carrier Scorecards
        </button>
        <button
          onClick={() => setActiveTab('contacts')}
          className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium border-b-2 transition-colors -mb-px ${
            activeTab === 'contacts'
              ? 'border-gray-900 text-gray-900'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <Users size={14} />
          Carrier Contacts
          {contacts.length > 0 && (
            <span className="ml-1 text-xs bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded-full">
              {contacts.length}
            </span>
          )}
        </button>
      </div>

      {/* --- SCORECARDS TAB --- */}
      {activeTab === 'scorecards' && (
        <>
          {/* Declining alerts */}
          {alerts.length > 0 && (
            <div className="flex items-center gap-3 px-4 py-3 bg-red-50 border border-red-100 rounded-xl mb-4">
              <TrendingDown size={16} className="text-red-500 flex-shrink-0" />
              <div className="text-sm text-red-700">
                <span className="font-medium">{alerts.length} carrier{alerts.length !== 1 ? 's' : ''} declining:</span>{' '}
                {alerts.map((a) => a.entity_name).join(', ')}
              </div>
            </div>
          )}

          {/* Score legend */}
          <div className="flex items-center gap-6 mb-4 text-xs text-gray-500">
            <span>Score = weighted: 50% on-time + 20% no damage + 15% no disputes + 15% quote acceptance</span>
          </div>

          {loading && carriers.length === 0 ? (
            <div className="flex items-center justify-center h-40 text-gray-400 text-sm">Loading...</div>
          ) : carriers.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-center">
              <Star size={40} className="text-gray-300 mb-3" />
              <h3 className="text-base font-semibold text-gray-600 mb-1">No carrier data yet</h3>
              <p className="text-sm text-gray-400 max-w-xs">
                Carrier scores build automatically as shipments are completed and emails are processed.
              </p>
            </div>
          ) : (
            <div className="border border-gray-100 rounded-xl overflow-hidden">
              {/* Header row */}
              <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_1fr_1.5fr] gap-4 px-4 py-2 bg-gray-50 border-b border-gray-100 text-xs font-medium text-gray-400 uppercase tracking-wide">
                <span>Carrier</span>
                <span>Score</span>
                <span className="text-center">Loads</span>
                <span className="text-center">On-Time</span>
                <span className="text-center">Damages</span>
                <span className="text-center">Quote Acc.</span>
                <span>Last Load</span>
              </div>

              {carriers.map((carrier) => {
                const isDeclining = decliningAlertNames.has(carrier.carrier_name);
                return (
                  <div
                    key={carrier.carrier_name}
                    className={`grid grid-cols-[2fr_1fr_1fr_1fr_1fr_1fr_1.5fr] gap-4 px-4 py-3 border-b border-gray-50 last:border-0 items-center ${
                      isDeclining ? 'bg-red-50/30' : 'hover:bg-gray-50'
                    }`}
                  >
                    {/* Name + badge */}
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-medium text-sm text-gray-900 truncate">{carrier.carrier_name}</span>
                      {carrier.total_loads >= 3 && <ScoreBadge score={carrier.score} />}
                      {isDeclining && <AlertTriangle size={12} className="text-red-500 flex-shrink-0" />}
                    </div>

                    {/* Score bar */}
                    <div>
                      {carrier.total_loads >= 3 ? (
                        <ScoreBar score={carrier.score} />
                      ) : (
                        <span className="text-xs text-gray-400">Need {3 - carrier.total_loads} more loads</span>
                      )}
                    </div>

                    {/* Loads */}
                    <div className="text-center">
                      <span className="text-sm font-medium text-gray-700">{carrier.total_loads}</span>
                    </div>

                    {/* On-time */}
                    <div className="text-center">
                      <span className={`text-sm font-medium ${
                        carrier.on_time_rate == null ? 'text-gray-400' :
                        carrier.on_time_rate >= 0.9 ? 'text-green-600' :
                        carrier.on_time_rate >= 0.7 ? 'text-amber-600' : 'text-red-600'
                      }`}>
                        {pct(carrier.on_time_rate)}
                      </span>
                      {carrier.late_count > 0 && (
                        <div className="text-xs text-gray-400">{carrier.late_count} late</div>
                      )}
                    </div>

                    {/* Damages */}
                    <div className="text-center">
                      <span className={`text-sm font-medium ${
                        carrier.damage_count === 0 ? 'text-green-600' :
                        carrier.damage_count <= 1 ? 'text-amber-600' : 'text-red-600'
                      }`}>
                        {carrier.damage_count === 0 ? '✓ None' : carrier.damage_count}
                      </span>
                    </div>

                    {/* Quote acceptance */}
                    <div className="text-center">
                      <span className={`text-sm font-medium ${
                        carrier.acceptance_rate == null ? 'text-gray-400' :
                        carrier.acceptance_rate >= 0.7 ? 'text-green-600' :
                        carrier.acceptance_rate >= 0.4 ? 'text-amber-600' : 'text-red-600'
                      }`}>
                        {pct(carrier.acceptance_rate)}
                      </span>
                      {carrier.total_quotes_requested > 0 && (
                        <div className="text-xs text-gray-400">
                          {carrier.total_quotes_accepted}/{carrier.total_quotes_requested}
                        </div>
                      )}
                    </div>

                    {/* Last load */}
                    <div className="text-xs text-gray-500">
                      {carrier.last_load_date
                        ? new Date(carrier.last_load_date).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
                        : '—'}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Footer note */}
          {carriers.length > 0 && (
            <p className="text-xs text-gray-400 mt-3">
              Scores update automatically when shipments are delivered and emails are processed.
              Carriers need at least 3 loads for a score to appear.
            </p>
          )}
        </>
      )}

      {/* --- CONTACTS TAB --- */}
      {activeTab === 'contacts' && (
        <>
          {contactsLoading && contacts.length === 0 ? (
            <div className="flex items-center justify-center h-40 text-gray-400 text-sm">Loading...</div>
          ) : contacts.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-center">
              <Users size={40} className="text-gray-300 mb-3" />
              <h3 className="text-base font-semibold text-gray-600 mb-1">No carrier contacts yet</h3>
              <p className="text-sm text-gray-400 max-w-xs mb-4">
                Add carrier contacts to enable auto-blast when rate request emails arrive.
              </p>
              <button
                onClick={() => setShowAddModal(true)}
                className="btn-primary flex items-center gap-2"
              >
                <Plus size={14} />
                Add First Contact
              </button>
            </div>
          ) : (
            <div className="border border-gray-100 rounded-xl overflow-hidden">
              {/* Header row */}
              <div className="grid grid-cols-[2fr_1.5fr_2fr_1.2fr_1.5fr_1fr_auto] gap-3 px-4 py-2 bg-gray-50 border-b border-gray-100 text-xs font-medium text-gray-400 uppercase tracking-wide">
                <span>Carrier</span>
                <span>Contact</span>
                <span>Email</span>
                <span>Phone</span>
                <span>Equipment</span>
                <span>Status</span>
                <span></span>
              </div>

              {contacts.map((contact) => {
                const equipList = contact.equipment_types
                  ? contact.equipment_types.split(',').map((s) => s.trim()).filter(Boolean)
                  : [];

                return (
                  <div
                    key={contact.id}
                    className="grid grid-cols-[2fr_1.5fr_2fr_1.2fr_1.5fr_1fr_auto] gap-3 px-4 py-3 border-b border-gray-50 last:border-0 items-center hover:bg-gray-50 transition-colors"
                  >
                    <span className="font-medium text-sm text-gray-900 truncate">{contact.carrier_name}</span>
                    <span className="text-sm text-gray-600 truncate">{contact.contact_name ?? '—'}</span>
                    <span className="text-sm text-gray-600 truncate">{contact.email}</span>
                    <span className="text-sm text-gray-500">{contact.phone ?? '—'}</span>
                    <div className="flex flex-wrap gap-1">
                      {equipList.slice(0, 3).map((eq) => {
                        const label = EQUIPMENT_TYPES.find((e) => e.value === eq)?.label ?? eq;
                        return (
                          <span key={eq} className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                            {label}
                          </span>
                        );
                      })}
                      {equipList.length > 3 && (
                        <span className="text-xs text-gray-400">+{equipList.length - 3}</span>
                      )}
                    </div>
                    <div>
                      {contact.is_active === 1 ? (
                        <span className="text-xs font-medium text-green-700 bg-green-50 px-2 py-0.5 rounded-full">Active</span>
                      ) : (
                        <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">Inactive</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setEditContact(contact)}
                        className="p-1.5 text-gray-400 hover:text-gray-600 rounded transition-colors"
                        title="Edit"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        onClick={() => handleDeleteContact(contact.id)}
                        disabled={deletingId === contact.id}
                        className="p-1.5 text-gray-400 hover:text-red-500 rounded transition-colors disabled:opacity-40"
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {contacts.length > 0 && (
            <p className="text-xs text-gray-400 mt-3">
              Active contacts are included in carrier blast when a rate request email is received.
              Set preferred lanes to restrict which loads they receive.
            </p>
          )}
        </>
      )}

      {/* Add Contact Modal */}
      {showAddModal && (
        <ContactModal
          initial={emptyForm()}
          title="Add Carrier Contact"
          saving={savingContact}
          onSave={handleAddContact}
          onClose={() => setShowAddModal(false)}
        />
      )}

      {/* Edit Contact Modal */}
      {editContact && (
        <ContactModal
          initial={contactToForm(editContact)}
          title="Edit Carrier Contact"
          saving={savingContact}
          onSave={handleEditContact}
          onClose={() => setEditContact(null)}
        />
      )}
    </div>
  );
}
