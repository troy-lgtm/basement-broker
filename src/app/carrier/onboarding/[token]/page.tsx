'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import {
  Upload, Truck, FileText, Trash2, CheckCircle, Clock, AlertTriangle, Shield, Search, XCircle,
} from 'lucide-react';

interface CarrierProfile {
  id: number;
  carrier_name: string;
  contact_name: string | null;
  email: string;
  phone: string | null;
  equipment_types: string;
  mc_number: string | null;
  dot_number: string | null;
  insurance_provider: string | null;
  insurance_policy_number: string | null;
  insurance_expiry: string | null;
  onboarding_status: string;
  w9_on_file: number;
  insurance_on_file: number;
  authority_on_file: number;
  fmcsa_verified: number;
  fmcsa_operating_status: string | null;
  fmcsa_legal_name: string | null;
  fmcsa_verified_at: string | null;
}

interface FMCSAData {
  dot_number: string;
  legal_name: string;
  dba_name: string | null;
  operating_status: string;
  entity_type: string;
  physical_address: string;
  phone: string | null;
  mc_number: string | null;
  insurance_bipd: number | null;
  insurance_cargo: number | null;
  insurance_bond: number | null;
  out_of_service: boolean;
  verified: boolean;
}

interface CarrierDoc {
  id: number;
  document_type: string;
  filename: string;
  uploaded_at: string;
}

interface CompanyInfo {
  name: string;
  phone: string;
}

const EQUIPMENT_OPTIONS = [
  { value: 'dry_van', label: 'Dry van' },
  { value: 'reefer', label: 'Reefer' },
  { value: 'flatbed', label: 'Flatbed' },
  { value: 'step_deck', label: 'Step deck' },
  { value: 'box_truck', label: 'Box truck' },
];

const DOC_TYPES = [
  { value: 'insurance', label: 'Insurance certificate', icon: Shield },
  { value: 'w9', label: 'W-9', icon: FileText },
  { value: 'authority', label: 'Operating authority', icon: FileText },
];

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  pending: { label: 'Pending', color: '#D97706', bg: '#FEF3C7' },
  submitted: { label: 'Submitted', color: '#2563EB', bg: '#EFF6FF' },
  approved: { label: 'Approved', color: '#059669', bg: '#ECFDF5' },
  rejected: { label: 'Rejected', color: '#DC2626', bg: '#FEF2F2' },
};

export default function CarrierOnboardingPage() {
  const params = useParams();
  const token = params.token as string;
  const [carrier, setCarrier] = useState<CarrierProfile | null>(null);
  const [documents, setDocuments] = useState<CarrierDoc[]>([]);
  const [company, setCompany] = useState<CompanyInfo>({ name: '', phone: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [fmcsaData, setFmcsaData] = useState<FMCSAData | null>(null);
  const [fmcsaLoading, setFmcsaLoading] = useState(false);
  const [fmcsaError, setFmcsaError] = useState<string | null>(null);

  const [form, setForm] = useState({
    carrier_name: '',
    contact_name: '',
    phone: '',
    mc_number: '',
    dot_number: '',
    equipment_types: 'dry_van',
    insurance_provider: '',
    insurance_policy_number: '',
    insurance_expiry: '',
  });

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch(`/api/carrier-onboarding/${token}`);
      if (!res.ok) {
        setError('Invalid or expired onboarding link');
        return;
      }
      const data = await res.json();
      setCarrier(data.carrier);
      setDocuments(data.documents || []);
      if (data.company) setCompany(data.company);
      // Populate form
      const c = data.carrier;
      setForm({
        carrier_name: c.carrier_name || '',
        contact_name: c.contact_name || '',
        phone: c.phone || '',
        mc_number: c.mc_number || '',
        dot_number: c.dot_number || '',
        equipment_types: c.equipment_types || 'dry_van',
        insurance_provider: c.insurance_provider || '',
        insurance_policy_number: c.insurance_policy_number || '',
        insurance_expiry: c.insurance_expiry || '',
      });
    } catch {
      setError('Failed to load onboarding data');
    }
    setLoading(false);
  }, [token]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const set = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await fetch(`/api/carrier-onboarding/${token}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      await fetchData();
    } catch { /* silent */ }
    setSaving(false);
  };

  const handleSubmit = async () => {
    setSaving(true);
    try {
      await fetch(`/api/carrier-onboarding/${token}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, onboarding_status: 'submitted' }),
      });
      await fetchData();
    } catch { /* silent */ }
    setSaving(false);
  };

  const handleUpload = async (docType: string, file: File) => {
    setUploading(docType);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('document_type', docType);
      await fetch(`/api/carrier-onboarding/${token}/upload`, {
        method: 'POST',
        body: formData,
      });
      await fetchData();
    } catch { /* silent */ }
    setUploading(null);
  };

  const handleDeleteDoc = async (docId: number) => {
    try {
      await fetch(`/api/carrier-onboarding/${token}/documents/${docId}`, { method: 'DELETE' });
      await fetchData();
    } catch { /* silent */ }
  };

  const handleFMCSAVerify = async () => {
    const dot = form.dot_number.trim();
    if (!dot) {
      setFmcsaError('Enter a DOT number first');
      return;
    }
    setFmcsaLoading(true);
    setFmcsaError(null);
    setFmcsaData(null);
    try {
      const res = await fetch(`/api/fmcsa/${dot.replace(/\D/g, '')}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Carrier not found' }));
        setFmcsaError(err.error || 'Carrier not found in FMCSA database');
        setFmcsaLoading(false);
        return;
      }
      const data: FMCSAData = await res.json();
      setFmcsaData(data);

      // Auto-fill MC# if empty
      if (!form.mc_number && data.mc_number) {
        set('mc_number', data.mc_number);
      }

      // Save FMCSA verification status
      await fetch(`/api/carrier-onboarding/${token}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fmcsa_verified: true,
          fmcsa_operating_status: data.operating_status,
          fmcsa_legal_name: data.legal_name,
        }),
      });
      await fetchData();
    } catch {
      setFmcsaError('FMCSA lookup failed. Try again.');
    }
    setFmcsaLoading(false);
  };

  const fmcsaIsAuthorized = fmcsaData?.operating_status === 'Authorized' || fmcsaData?.operating_status === 'Active';

  const formatCurrency = (amount: number | null) => {
    if (amount === null || amount === undefined) return 'N/A';
    return `$${amount.toLocaleString()}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-400 text-sm">Loading...</div>
      </div>
    );
  }

  if (error || !carrier) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center gap-4">
        <AlertTriangle size={48} className="text-gray-300" />
        <h1 className="text-xl font-semibold text-gray-700">Link expired or invalid</h1>
        <p className="text-sm text-gray-400">Please contact the broker for a new onboarding link.</p>
      </div>
    );
  }

  const statusCfg = STATUS_CONFIG[carrier.onboarding_status] || STATUS_CONFIG.pending;
  const isSubmitted = carrier.onboarding_status === 'submitted' || carrier.onboarding_status === 'approved';

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <div className="text-lg font-semibold text-gray-900">{company.name || 'Carrier onboarding'}</div>
            {company.name && <div className="text-xs text-gray-400">Carrier onboarding</div>}
          </div>
          <span
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium"
            style={{ backgroundColor: statusCfg.bg, color: statusCfg.color }}
          >
            {carrier.onboarding_status === 'approved' ? <CheckCircle size={12} /> : <Clock size={12} />}
            {statusCfg.label}
          </span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-8">
        <h1 className="text-2xl font-semibold text-gray-900 mb-2">Carrier packet</h1>
        <p className="text-sm text-gray-400 mb-8">Complete your carrier profile and upload required documents.</p>

        {/* Company info */}
        <div className="bg-white border border-gray-100 rounded-xl p-6 mb-6">
          <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-4">Company information</div>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Carrier name</label>
              <input className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" value={form.carrier_name} onChange={e => set('carrier_name', e.target.value)} disabled={isSubmitted} />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Contact name</label>
              <input className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" value={form.contact_name} onChange={e => set('contact_name', e.target.value)} disabled={isSubmitted} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4 mb-4">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">MC number</label>
              <input className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" placeholder="MC-123456" value={form.mc_number} onChange={e => set('mc_number', e.target.value)} disabled={isSubmitted} />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">DOT number</label>
              <div className="flex gap-2">
                <input className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" placeholder="1234567" value={form.dot_number} onChange={e => set('dot_number', e.target.value)} disabled={isSubmitted} />
                {!isSubmitted && (
                  <button
                    type="button"
                    onClick={handleFMCSAVerify}
                    disabled={fmcsaLoading || !form.dot_number.trim()}
                    className="px-3 py-2 text-xs font-medium bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap flex items-center gap-1.5"
                  >
                    <Search size={12} />
                    {fmcsaLoading ? 'Verifying...' : 'Verify'}
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Phone</label>
              <input className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" type="tel" value={form.phone} onChange={e => set('phone', e.target.value)} disabled={isSubmitted} />
            </div>
          </div>

          {/* FMCSA Verification Result */}
          {fmcsaError && (
            <div className="mb-4 p-3 rounded-lg border border-red-200 bg-red-50 flex items-start gap-2">
              <XCircle size={16} className="text-red-500 mt-0.5 flex-shrink-0" />
              <span className="text-sm text-red-700">{fmcsaError}</span>
            </div>
          )}

          {fmcsaData && (
            <div className={`mb-4 p-4 rounded-lg border ${fmcsaIsAuthorized && !fmcsaData.out_of_service ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}>
              <div className="flex items-center gap-2 mb-3">
                {fmcsaIsAuthorized && !fmcsaData.out_of_service ? (
                  <CheckCircle size={16} className="text-green-600" />
                ) : (
                  <AlertTriangle size={16} className="text-red-500" />
                )}
                <span className={`text-sm font-medium ${fmcsaIsAuthorized && !fmcsaData.out_of_service ? 'text-green-800' : 'text-red-800'}`}>
                  FMCSA {fmcsaIsAuthorized && !fmcsaData.out_of_service ? 'Verified' : 'Warning'}
                </span>
                <span className={`ml-auto text-xs px-2 py-0.5 rounded-full font-medium ${
                  fmcsaIsAuthorized && !fmcsaData.out_of_service
                    ? 'bg-green-100 text-green-700'
                    : 'bg-red-100 text-red-700'
                }`}>
                  {fmcsaData.out_of_service ? 'Out of Service' : fmcsaData.operating_status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
                <div>
                  <span className="text-gray-500">Legal name:</span>{' '}
                  <span className="text-gray-900 font-medium">{fmcsaData.legal_name}</span>
                </div>
                {fmcsaData.dba_name && (
                  <div>
                    <span className="text-gray-500">DBA:</span>{' '}
                    <span className="text-gray-900">{fmcsaData.dba_name}</span>
                  </div>
                )}
                <div>
                  <span className="text-gray-500">DOT#:</span>{' '}
                  <span className="text-gray-900">{fmcsaData.dot_number}</span>
                </div>
                {fmcsaData.mc_number && (
                  <div>
                    <span className="text-gray-500">MC#:</span>{' '}
                    <span className="text-gray-900">{fmcsaData.mc_number}</span>
                  </div>
                )}
                <div>
                  <span className="text-gray-500">Entity type:</span>{' '}
                  <span className="text-gray-900">{fmcsaData.entity_type}</span>
                </div>
                {fmcsaData.physical_address && (
                  <div>
                    <span className="text-gray-500">Address:</span>{' '}
                    <span className="text-gray-900">{fmcsaData.physical_address}</span>
                  </div>
                )}
                <div>
                  <span className="text-gray-500">BIPD insurance:</span>{' '}
                  <span className="text-gray-900">{formatCurrency(fmcsaData.insurance_bipd)}</span>
                </div>
                <div>
                  <span className="text-gray-500">Cargo insurance:</span>{' '}
                  <span className="text-gray-900">{formatCurrency(fmcsaData.insurance_cargo)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Previously verified indicator (when page loads with existing verification) */}
          {!fmcsaData && carrier.fmcsa_verified === 1 && carrier.fmcsa_legal_name && (
            <div className="mb-4 p-3 rounded-lg border border-green-200 bg-green-50 flex items-center gap-2">
              <CheckCircle size={14} className="text-green-600 flex-shrink-0" />
              <span className="text-sm text-green-800">
                FMCSA verified: {carrier.fmcsa_legal_name} -- {carrier.fmcsa_operating_status}
              </span>
              {carrier.fmcsa_verified_at && (
                <span className="text-xs text-green-500 ml-auto">
                  {new Date(carrier.fmcsa_verified_at).toLocaleDateString()}
                </span>
              )}
            </div>
          )}

          <div>
            <label className="text-xs text-gray-500 mb-1 block">Equipment types</label>
            <div className="flex flex-wrap gap-2">
              {EQUIPMENT_OPTIONS.map(opt => {
                const selected = form.equipment_types.split(',').map(s => s.trim()).includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={isSubmitted}
                    onClick={() => {
                      const current = form.equipment_types.split(',').map(s => s.trim()).filter(Boolean);
                      const next = selected ? current.filter(v => v !== opt.value) : [...current, opt.value];
                      set('equipment_types', next.join(','));
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                      selected ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-500 border-gray-200 hover:border-gray-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Insurance */}
        <div className="bg-white border border-gray-100 rounded-xl p-6 mb-6">
          <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-4">Insurance</div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Provider</label>
              <input className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" value={form.insurance_provider} onChange={e => set('insurance_provider', e.target.value)} disabled={isSubmitted} />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Policy number</label>
              <input className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" value={form.insurance_policy_number} onChange={e => set('insurance_policy_number', e.target.value)} disabled={isSubmitted} />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Expiry date</label>
              <input className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" type="date" value={form.insurance_expiry} onChange={e => set('insurance_expiry', e.target.value)} disabled={isSubmitted} />
            </div>
          </div>
        </div>

        {/* Document uploads */}
        <div className="bg-white border border-gray-100 rounded-xl p-6 mb-6">
          <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-4">Required documents</div>
          <div className="space-y-4">
            {DOC_TYPES.map(dt => {
              const Icon = dt.icon;
              const existingDocs = documents.filter(d => d.document_type === dt.value);
              const hasDoc = existingDocs.length > 0;

              return (
                <div key={dt.value} className={`p-4 rounded-lg border ${hasDoc ? 'border-green-200 bg-green-50' : 'border-gray-200 bg-gray-50'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      {hasDoc ? <CheckCircle size={16} className="text-green-600" /> : <Icon size={16} className="text-gray-400" />}
                      <span className="text-sm font-medium text-gray-900">{dt.label}</span>
                    </div>
                    {!isSubmitted && (
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-gray-200 rounded-md hover:bg-gray-50 cursor-pointer transition-colors">
                        <Upload size={12} />
                        {uploading === dt.value ? 'Uploading...' : 'Upload'}
                        <input
                          type="file"
                          className="hidden"
                          accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                          onChange={e => {
                            const file = e.target.files?.[0];
                            if (file) handleUpload(dt.value, file);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    )}
                  </div>
                  {existingDocs.map(doc => (
                    <div key={doc.id} className="flex items-center justify-between py-1.5 text-sm">
                      <span className="text-gray-600 truncate">{doc.filename}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-400">{new Date(doc.uploaded_at).toLocaleDateString()}</span>
                        {!isSubmitted && (
                          <button onClick={() => handleDeleteDoc(doc.id)} className="text-gray-400 hover:text-red-500 transition-colors">
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>

        {/* Action buttons */}
        {!isSubmitted && (
          <div className="flex items-center gap-3">
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 text-sm font-medium bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
            >
              {saving ? 'Saving...' : 'Save progress'}
            </button>
            <button
              onClick={handleSubmit}
              disabled={saving}
              className="px-4 py-2 text-sm font-medium bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors"
            >
              {saving ? 'Submitting...' : 'Submit for review'}
            </button>
          </div>
        )}

        {isSubmitted && (
          <div className="flex items-center gap-3 p-4 bg-blue-50 border border-blue-100 rounded-xl">
            <CheckCircle size={18} className="text-blue-500" />
            <div className="text-sm text-blue-700">
              Your carrier packet has been submitted. The broker will review your documents and contact you.
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-gray-200 bg-white mt-8">
        <div className="max-w-3xl mx-auto px-6 py-4 text-xs text-gray-300 text-right">
          Powered by freight agent
        </div>
      </footer>
    </div>
  );
}
