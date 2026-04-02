'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import {
  Package, Truck, Send, CheckCircle, AlertTriangle, Clock,
  MapPin, Calendar,
} from 'lucide-react';
import type { LoadStatus } from '@/types';

interface TrackingLoad {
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
  created_at: string;
}

interface TrackingEvent {
  id: number;
  event_type: string;
  event_data: string | null;
  source: string;
  created_at: string;
}

interface CompanyInfo {
  name: string;
  phone: string;
  logo_url: string;
}

const TRACKING_STEPS = [
  { status: 'booked', label: 'Booked', icon: Package },
  { status: 'dispatched', label: 'Dispatched', icon: Send },
  { status: 'in_transit', label: 'In Transit', icon: Truck },
  { status: 'delivered', label: 'Delivered', icon: CheckCircle },
];

const STATUS_INDEX: Record<string, number> = {
  quote: -1,
  booked: 0,
  dispatched: 1,
  in_transit: 2,
  delivered: 3,
  invoiced: 3,
  paid: 3,
};

const EVENT_LABELS: Record<string, string> = {
  quoted: 'Rate quoted',
  booked: 'Load booked',
  dispatched: 'Carrier dispatched',
  pickup_confirmed: 'Pickup confirmed',
  in_transit: 'In transit',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  delayed: 'Delay reported',
  exception: 'Exception reported',
  invoiced: 'Invoice submitted',
  paid: 'Payment received',
  note: 'Update',
};

function formatDate(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-US', {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export default function TrackingPage() {
  const params = useParams();
  const ref = params.ref as string;
  const [load, setLoad] = useState<TrackingLoad | null>(null);
  const [events, setEvents] = useState<TrackingEvent[]>([]);
  const [company, setCompany] = useState<CompanyInfo>({ name: '', phone: '', logo_url: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ref) return;
    fetch(`/api/track/${encodeURIComponent(ref)}`)
      .then(async (r) => {
        if (!r.ok) {
          const data = await r.json();
          setError(data.error || 'Shipment not found');
          return;
        }
        const data = await r.json();
        setLoad(data.load);
        setEvents(data.events || []);
        if (data.company) setCompany(data.company);
      })
      .catch(() => setError('Failed to load tracking data'))
      .finally(() => setLoading(false));
  }, [ref]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-400 text-sm">Loading tracking data...</div>
      </div>
    );
  }

  if (error || !load) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center gap-4">
        <Package size={48} className="text-gray-300" />
        <h1 className="text-xl font-semibold text-gray-700">Shipment not found</h1>
        <p className="text-sm text-gray-400 max-w-md text-center">
          We could not find a shipment matching reference &quot;{ref}&quot;.
          Please check the tracking number and try again.
        </p>
      </div>
    );
  }

  const currentStepIndex = STATUS_INDEX[load.status] ?? -1;
  const isException = load.status === 'exception';
  const isCancelled = load.status === 'cancelled';
  const isDelivered = ['delivered', 'invoiced', 'paid'].includes(load.status);

  const references = [
    load.pro_number ? `PRO: ${load.pro_number}` : null,
    load.bol_number ? `BOL: ${load.bol_number}` : null,
    load.load_number ? `Load: ${load.load_number}` : null,
  ].filter(Boolean);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <div className="text-lg font-semibold text-gray-900">
              {company.name || 'Shipment tracking'}
            </div>
            {company.name && (
              <div className="text-xs text-gray-400">Shipment tracking</div>
            )}
          </div>
          {company.phone && (
            <div className="text-sm text-gray-500">{company.phone}</div>
          )}
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-8">
        {/* Reference numbers */}
        <div className="mb-2">
          <h1 className="text-2xl font-semibold text-gray-900">
            {load.pro_number || load.bol_number || load.load_number || `Load #${load.id}`}
          </h1>
          {references.length > 0 && (
            <p className="text-sm text-gray-400 mt-1">{references.join('  |  ')}</p>
          )}
        </div>

        {/* Exception banner */}
        {isException && (
          <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-100 rounded-xl mb-6 mt-4">
            <AlertTriangle size={18} className="text-red-500 flex-shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-red-700">Exception reported</div>
              {load.exception_reason && (
                <div className="text-sm text-red-600 mt-1">{load.exception_reason}</div>
              )}
            </div>
          </div>
        )}

        {isCancelled && (
          <div className="flex items-start gap-3 p-4 bg-gray-100 border border-gray-200 rounded-xl mb-6 mt-4">
            <AlertTriangle size={18} className="text-gray-400 flex-shrink-0 mt-0.5" />
            <div className="text-sm font-semibold text-gray-500">This shipment has been cancelled</div>
          </div>
        )}

        {/* Status stepper */}
        {!isCancelled && (
          <div className="bg-white border border-gray-100 rounded-xl p-4 md:p-6 mb-6 mt-4">
            <div className="flex items-center justify-between">
              {TRACKING_STEPS.map((step, i) => {
                const Icon = step.icon;
                const isCompleted = currentStepIndex > i;
                const isCurrent = currentStepIndex === i;
                const isActive = isCompleted || isCurrent;

                return (
                  <div key={step.status} className="flex-1 flex flex-col items-center relative">
                    {/* Connector line */}
                    {i > 0 && (
                      <div
                        className="absolute top-4 md:top-5 right-1/2 w-full h-0.5"
                        style={{
                          backgroundColor: isActive ? '#059669' : '#E5E7EB',
                        }}
                      />
                    )}
                    {/* Icon circle */}
                    <div
                      className="relative z-10 w-8 h-8 md:w-10 md:h-10 rounded-full flex items-center justify-center border-2"
                      style={{
                        backgroundColor: isActive ? '#059669' : '#FFFFFF',
                        borderColor: isActive ? '#059669' : '#E5E7EB',
                        color: isActive ? '#FFFFFF' : '#9CA3AF',
                      }}
                    >
                      {isCompleted ? <CheckCircle size={18} /> : <Icon size={18} />}
                    </div>
                    <div className={`text-[10px] md:text-xs font-medium mt-1.5 md:mt-2 ${isActive ? 'text-gray-900' : 'text-gray-400'}`}>
                      {step.label}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ETA / delivery info */}
        {isDelivered && load.actual_delivery && (
          <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-100 rounded-xl mb-6">
            <CheckCircle size={18} className="text-green-600 flex-shrink-0" />
            <div>
              <div className="text-sm font-semibold text-green-700">Delivered</div>
              <div className="text-sm text-green-600">{formatDate(load.actual_delivery)}</div>
            </div>
          </div>
        )}

        {!isDelivered && !isCancelled && load.scheduled_delivery && (
          <div className="flex items-center gap-3 p-4 bg-blue-50 border border-blue-100 rounded-xl mb-6">
            <Clock size={18} className="text-blue-500 flex-shrink-0" />
            <div>
              <div className="text-sm font-semibold text-blue-700">Estimated delivery</div>
              <div className="text-sm text-blue-600">{formatDate(load.scheduled_delivery)}</div>
            </div>
          </div>
        )}

        {/* Load details card */}
        <div className="bg-white border border-gray-100 rounded-xl p-6 mb-6">
          <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-4">Shipment details</div>

          <div className="grid grid-cols-2 gap-6">
            {/* Origin */}
            <div className="flex gap-3">
              <MapPin size={16} className="text-gray-400 flex-shrink-0 mt-0.5" />
              <div>
                <div className="text-xs text-gray-400 mb-1">Origin</div>
                <div className="text-sm font-medium text-gray-900">{load.pickup_address || 'N/A'}</div>
                {load.scheduled_pickup && (
                  <div className="text-xs text-gray-400 mt-1">Pickup: {formatDate(load.scheduled_pickup)}</div>
                )}
                {load.actual_pickup && (
                  <div className="text-xs text-green-600 mt-0.5">Picked up: {formatDateTime(load.actual_pickup)}</div>
                )}
              </div>
            </div>

            {/* Destination */}
            <div className="flex gap-3">
              <MapPin size={16} className="text-gray-400 flex-shrink-0 mt-0.5" />
              <div>
                <div className="text-xs text-gray-400 mb-1">Destination</div>
                <div className="text-sm font-medium text-gray-900">{load.delivery_address || 'N/A'}</div>
                {load.scheduled_delivery && (
                  <div className="text-xs text-gray-400 mt-1">Delivery: {formatDate(load.scheduled_delivery)}</div>
                )}
                {load.actual_delivery && (
                  <div className="text-xs text-green-600 mt-0.5">Delivered: {formatDateTime(load.actual_delivery)}</div>
                )}
              </div>
            </div>
          </div>

          {/* Additional info row */}
          <div className="grid grid-cols-3 gap-4 mt-6 pt-4 border-t border-gray-100">
            {load.carrier_name && (
              <div>
                <div className="text-xs text-gray-400">Carrier</div>
                <div className="text-sm font-medium text-gray-900">{load.carrier_name}</div>
              </div>
            )}
            {load.equipment_type && (
              <div>
                <div className="text-xs text-gray-400">Equipment</div>
                <div className="text-sm font-medium text-gray-900">{load.equipment_type}</div>
              </div>
            )}
            {load.commodity && (
              <div>
                <div className="text-xs text-gray-400">Commodity</div>
                <div className="text-sm font-medium text-gray-900">{load.commodity}</div>
              </div>
            )}
          </div>
        </div>

        {/* Event timeline */}
        {events.length > 0 && (
          <div className="bg-white border border-gray-100 rounded-xl p-6 mb-6">
            <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-4">Timeline</div>
            <div className="space-y-4">
              {[...events].reverse().map((event, i) => {
                let parsedData: Record<string, unknown> = {};
                try { parsedData = event.event_data ? JSON.parse(event.event_data) : {}; } catch { /* */ }
                const isFirst = i === 0;

                return (
                  <div key={event.id} className="relative flex gap-3">
                    {i < events.length - 1 && (
                      <div className="absolute left-[7px] top-[18px] bottom-0 w-px bg-gray-100" />
                    )}
                    <div
                      className={`w-3.5 h-3.5 rounded-full border-2 border-white flex-shrink-0 mt-0.5 ring-2 ${isFirst ? 'bg-green-600 ring-green-100' : 'bg-gray-300 ring-gray-100'}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className={`text-sm ${isFirst ? 'font-semibold text-gray-900' : 'font-medium text-gray-700'}`}>
                        {EVENT_LABELS[event.event_type] || event.event_type}
                      </div>
                      {!!parsedData.note && (
                        <div className="text-xs text-gray-400 mt-0.5">{String(parsedData.note)}</div>
                      )}
                      <div className="text-xs text-gray-300 mt-0.5">{formatDateTime(event.created_at)}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-200 bg-white mt-8">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="text-xs text-gray-400">
            {company.name && <span>{company.name}</span>}
            {company.phone && <span className="ml-3">{company.phone}</span>}
          </div>
          <div className="text-xs text-gray-300">Powered by freight agent</div>
        </div>
      </footer>
    </div>
  );
}
