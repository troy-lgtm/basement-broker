import { NextRequest, NextResponse } from 'next/server';
import { getOpenAlerts, acknowledgeAlert, resolveAlert } from '@/lib/db/shipments';
import { getDb } from '@/lib/db/index';
import type { MonitoringAlert } from '@/types';

export async function GET() {
  try {
    const alerts = getOpenAlerts();
    return NextResponse.json({ alerts, total: alerts.length });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch alerts: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, id } = body as { action: string; id: number };

    if (!action || !id) {
      return NextResponse.json({ error: 'action and id required' }, { status: 400 });
    }

    if (action === 'acknowledge') {
      acknowledgeAlert(id);
      return NextResponse.json({ message: `Alert ${id} acknowledged` });
    }

    if (action === 'resolve') {
      resolveAlert(id);
      return NextResponse.json({ message: `Alert ${id} resolved` });
    }

    if (action === 'run') {
      // Manually trigger the shipment tracker
      const { getRunner } = await import('@/lib/cron/scheduler');
      const runner = getRunner('shipment_tracker');
      if (!runner) return NextResponse.json({ error: 'shipment_tracker not available' }, { status: 500 });
      const result = await runner.execute();
      return NextResponse.json(result);
    }

    return NextResponse.json(
      { error: 'action must be acknowledge, resolve, or run' },
      { status: 400 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: `Monitoring action failed: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}

// GET all alerts including resolved (for history)
export async function PUT() {
  try {
    const db = getDb();
    const alerts = db.prepare(
      'SELECT * FROM monitoring_alerts ORDER BY created_at DESC LIMIT 200'
    ).all() as MonitoringAlert[];
    return NextResponse.json({ alerts, total: alerts.length });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch alert history: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
