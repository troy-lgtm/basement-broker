'use client';

import { useEffect, useState } from 'react';
import { Card, CardHeader } from '@/components/shared/Card';
import { Badge } from '@/components/shared/Badge';
import { ArrowDown, ArrowUp, Minus } from 'lucide-react';

interface LaneData {
  id: number;
  origin_city: string;
  dest_city: string;
  shipment_type: string;
  latestRate: number | null;
  previousRate: number | null;
  rateDelta: number | null;
  quoteCount: number;
}

export function LaneOverview() {
  const [lanes, setLanes] = useState<LaneData[]>([]);

  useEffect(() => {
    fetch('/api/lanes')
      .then((r) => r.json())
      .then(setLanes)
      .catch(console.error);
  }, []);

  return (
    <Card>
      <CardHeader title="Lane portfolio" subtitle={`${lanes.length} active lanes`} />

      {lanes.length === 0 ? (
        <p className="text-sm text-gray-400 py-8 text-center">
          No lanes registered. Your default LA to SF lane will appear after the first agent run.
        </p>
      ) : (
        <div className="space-y-2">
          {lanes.map((lane) => (
            <div
              key={lane.id}
              className="flex items-center justify-between p-3 rounded-card hover:bg-gray-50 transition-colors"
            >
              <div className="flex-1">
                <p className="text-sm font-medium text-gray-900">
                  {lane.origin_city} to {lane.dest_city}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <Badge variant="neutral">{lane.shipment_type}</Badge>
                  {lane.quoteCount > 0 && (
                    <span className="text-xs text-gray-400">
                      {lane.quoteCount} carrier quotes
                    </span>
                  )}
                </div>
              </div>

              <div className="text-right">
                {lane.latestRate ? (
                  <>
                    <p className="text-lg font-semibold text-gray-900">
                      ${lane.latestRate.toLocaleString('en-US', { minimumFractionDigits: 0 })}
                    </p>
                    {lane.rateDelta !== null && lane.rateDelta !== 0 && (
                      <div className={`flex items-center gap-1 justify-end ${lane.rateDelta < 0 ? 'text-savings' : 'text-danger'}`}>
                        {lane.rateDelta < 0 ? <ArrowDown size={12} /> : <ArrowUp size={12} />}
                        <span className="text-xs font-medium">
                          ${Math.abs(lane.rateDelta).toFixed(0)}
                        </span>
                      </div>
                    )}
                    {lane.rateDelta === 0 && (
                      <div className="flex items-center gap-1 justify-end text-gray-400">
                        <Minus size={12} />
                        <span className="text-xs">unchanged</span>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-gray-400">No quotes yet</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
