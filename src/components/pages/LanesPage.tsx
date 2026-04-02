'use client';

import { useEffect, useState } from 'react';
import { Card, CardHeader } from '@/components/shared/Card';
import { Badge } from '@/components/shared/Badge';
import { EmptyState } from '@/components/shared/EmptyState';
import { Plus, Trash2, ArrowDown, ArrowUp, Route } from 'lucide-react';
import { DEFAULT_LANE } from '@/lib/constants';

interface LaneData {
  id: number;
  origin_zip: string;
  origin_city: string;
  dest_zip: string;
  dest_city: string;
  shipment_type: string;
  vehicle_type: string | null;
  latestRate: number | null;
  latestCarrier: string | null;
  previousRate: number | null;
  rateDelta: number | null;
  quoteCount: number;
}

export function LanesPage() {
  const [lanes, setLanes] = useState<LaneData[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<{
    origin_zip: string;
    origin_city: string;
    dest_zip: string;
    dest_city: string;
    shipment_type: string;
    vehicle_type: string;
  }>({
    origin_zip: DEFAULT_LANE.originZip,
    origin_city: DEFAULT_LANE.originCity,
    dest_zip: DEFAULT_LANE.destZip,
    dest_city: DEFAULT_LANE.destCity,
    shipment_type: 'LTL',
    vehicle_type: '',
  });

  const fetchLanes = () => {
    fetch('/api/lanes')
      .then((r) => r.json())
      .then(setLanes)
      .catch(console.error);
  };

  useEffect(() => { fetchLanes(); }, []);

  const addLane = async () => {
    await fetch('/api/lanes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        vehicle_type: form.shipment_type === 'FTL' ? (form.vehicle_type || 'STRAIGHT_TRUCK_26') : undefined,
      }),
    });
    setShowForm(false);
    setForm({
      origin_zip: '',
      origin_city: '',
      dest_zip: '',
      dest_city: '',
      shipment_type: 'LTL',
      vehicle_type: '',
    });
    fetchLanes();
  };

  const removeLane = async (id: number) => {
    await fetch(`/api/lanes?id=${id}`, { method: 'DELETE' });
    fetchLanes();
  };

  return (
    <div className="space-y-section max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-heading-2 text-gray-900">Lane portfolio</h2>
          <p className="text-sm text-gray-500 mt-1">
            Lanes your agents monitor for rate changes and savings
          </p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="btn-primary flex items-center gap-2">
          <Plus size={16} />
          Add lane
        </button>
      </div>

      {showForm && (
        <Card>
          <CardHeader title="Add a new lane" />
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Origin zip</label>
              <input
                className="input"
                value={form.origin_zip}
                onChange={(e) => setForm({ ...form, origin_zip: e.target.value })}
                placeholder="90012"
              />
            </div>
            <div>
              <label className="label">Origin city</label>
              <input
                className="input"
                value={form.origin_city}
                onChange={(e) => setForm({ ...form, origin_city: e.target.value })}
                placeholder="Los Angeles, CA"
              />
            </div>
            <div>
              <label className="label">Destination zip</label>
              <input
                className="input"
                value={form.dest_zip}
                onChange={(e) => setForm({ ...form, dest_zip: e.target.value })}
                placeholder="94105"
              />
            </div>
            <div>
              <label className="label">Destination city</label>
              <input
                className="input"
                value={form.dest_city}
                onChange={(e) => setForm({ ...form, dest_city: e.target.value })}
                placeholder="San Francisco, CA"
              />
            </div>
            <div>
              <label className="label">Shipment type</label>
              <select
                className="input"
                value={form.shipment_type}
                onChange={(e) => setForm({ ...form, shipment_type: e.target.value })}
              >
                <option value="LTL">LTL</option>
                <option value="FTL">FTL</option>
              </select>
            </div>
            {form.shipment_type === 'FTL' && (
              <div>
                <label className="label">Vehicle type</label>
                <select
                  className="input"
                  value={form.vehicle_type}
                  onChange={(e) => setForm({ ...form, vehicle_type: e.target.value })}
                >
                  <option value="STRAIGHT_TRUCK_26">26ft box truck</option>
                  <option value="DRY_VAN_53">53ft dry van</option>
                  <option value="CARGO_VAN">Cargo van</option>
                </select>
              </div>
            )}
          </div>
          <div className="flex gap-3 mt-6">
            <button onClick={addLane} className="btn-primary">Add lane</button>
            <button onClick={() => setShowForm(false)} className="btn-secondary">Cancel</button>
          </div>
        </Card>
      )}

      {lanes.length === 0 ? (
        <EmptyState
          icon={<Route size={48} strokeWidth={1.5} />}
          title="No lanes registered"
          description="Add your first lane to start monitoring rates and finding savings."
          action={
            <button onClick={() => setShowForm(true)} className="btn-primary">
              Add your first lane
            </button>
          }
        />
      ) : (
        <Card>
          <table className="w-full">
            <thead>
              <tr className="border-b border-DEFAULT">
                <th className="text-left text-xs font-medium text-gray-400 uppercase tracking-wide pb-3">Lane</th>
                <th className="text-left text-xs font-medium text-gray-400 uppercase tracking-wide pb-3">Type</th>
                <th className="text-right text-xs font-medium text-gray-400 uppercase tracking-wide pb-3">Best rate</th>
                <th className="text-right text-xs font-medium text-gray-400 uppercase tracking-wide pb-3">Change</th>
                <th className="text-right text-xs font-medium text-gray-400 uppercase tracking-wide pb-3">Carrier</th>
                <th className="text-right text-xs font-medium text-gray-400 uppercase tracking-wide pb-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-DEFAULT">
              {lanes.map((lane) => (
                <tr key={lane.id} className="hover:bg-gray-50">
                  <td className="py-4">
                    <p className="text-sm font-medium text-gray-900">
                      {lane.origin_city} to {lane.dest_city}
                    </p>
                    <p className="text-xs text-gray-400">
                      {lane.origin_zip} to {lane.dest_zip}
                    </p>
                  </td>
                  <td className="py-4">
                    <Badge variant="neutral">{lane.shipment_type}</Badge>
                    {lane.vehicle_type && (
                      <span className="text-xs text-gray-400 ml-2">{lane.vehicle_type}</span>
                    )}
                  </td>
                  <td className="py-4 text-right">
                    {lane.latestRate ? (
                      <span className="text-lg font-semibold text-gray-900">
                        ${lane.latestRate.toLocaleString('en-US', { minimumFractionDigits: 0 })}
                      </span>
                    ) : (
                      <span className="text-sm text-gray-400">No quotes</span>
                    )}
                  </td>
                  <td className="py-4 text-right">
                    {lane.rateDelta !== null && lane.rateDelta !== 0 && (
                      <span className={`inline-flex items-center gap-1 text-sm font-medium ${lane.rateDelta < 0 ? 'text-savings' : 'text-danger'}`}>
                        {lane.rateDelta < 0 ? <ArrowDown size={14} /> : <ArrowUp size={14} />}
                        ${Math.abs(lane.rateDelta).toFixed(0)}
                      </span>
                    )}
                  </td>
                  <td className="py-4 text-right">
                    {lane.latestCarrier && (
                      <span className="text-sm text-gray-600">{lane.latestCarrier}</span>
                    )}
                  </td>
                  <td className="py-4 text-right">
                    <button
                      onClick={() => removeLane(lane.id)}
                      className="p-2 hover:bg-gray-100 rounded-card transition-colors"
                      title="Remove lane"
                    >
                      <Trash2 size={14} className="text-gray-400" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
