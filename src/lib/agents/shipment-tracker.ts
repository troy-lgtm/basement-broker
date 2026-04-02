import { AgentRunner } from './types';
import {
  getOverdueShipments,
  getMissingPickups,
  getActiveShipments,
  createAlert,
  addShipmentEvent,
  updateShipmentStatus,
} from '@/lib/db/shipments';
import { getDb } from '@/lib/db/index';
import { getEmailsByFromAddress } from '@/lib/db/emails';
import { getCarrierSummaries, computeCarrierScore } from '@/lib/db/carriers';
import { sendNotification } from '@/lib/notifications/notify';
import { generateResponse } from '@/lib/email/responder';
import { updateEmailDraft } from '@/lib/db/emails';
import type { AgentRunResult, AgentFinding } from '@/types';

// Days of inactivity before customer is flagged
const CUSTOMER_INACTIVE_DAYS = 14;
// Carrier score below this triggers a declining alert
const CARRIER_SCORE_WARN_THRESHOLD = 60;
// Min loads before we trust the score
const MIN_LOADS_FOR_SCORE = 3;

export class ShipmentTracker extends AgentRunner {
  agentId = 'shipment_tracker' as const;

  async run(): Promise<AgentRunResult> {
    const findings: AgentFinding[] = [];
    let alertsCreated = 0;
    const db = getDb();

    // --- 1. Overdue shipments (past scheduled delivery) ---
    const overdue = getOverdueShipments();
    for (const shipment of overdue) {
      const daysLate = shipment.scheduled_delivery
        ? Math.floor((Date.now() - new Date(shipment.scheduled_delivery).getTime()) / 86400000)
        : 1;

      const severity: AgentFinding['severity'] = daysLate >= 2 ? 'high' : 'medium';

      createAlert({
        type: 'shipment_delayed',
        entity_type: 'shipment',
        entity_id: shipment.id,
        entity_name: shipment.pro_number || `Shipment #${shipment.id}`,
        message: `${shipment.carrier_name || 'Carrier'} shipment to ${shipment.delivery_address || 'destination'} is ${daysLate} day(s) overdue (${shipment.pro_number || `#${shipment.id}`})`,
        severity,
      });

      addShipmentEvent({
        shipment_id: shipment.id,
        event_type: 'delayed',
        event_data: { days_late: daysLate, scheduled_delivery: shipment.scheduled_delivery },
        source: 'agent',
      });

      // If a customer email is available, generate a proactive customer update draft
      if (shipment.customer_email) {
        try {
          await this.generateDelayNotification(shipment, daysLate);
        } catch (err) {
          console.error(`[shipment-tracker] Failed to generate delay notification for shipment ${shipment.id}:`, err);
        }
      }

      findings.push({
        type: 'email_classified',
        lane: shipment.carrier_name || 'unknown carrier',
        description: `Shipment ${shipment.pro_number || `#${shipment.id}`} is ${daysLate}d overdue — ${shipment.delivery_address || 'destination unknown'}`,
        currentRate: 0,
        severity,
      });

      alertsCreated++;
    }

    // --- 2. Missing pickups (booked but no pickup confirmed 6h+ after window) ---
    const missingPickups = getMissingPickups();
    for (const shipment of missingPickups) {
      createAlert({
        type: 'missing_pickup',
        entity_type: 'shipment',
        entity_id: shipment.id,
        entity_name: shipment.pro_number || `Shipment #${shipment.id}`,
        message: `No pickup confirmation for ${shipment.carrier_name || 'carrier'} shipment (${shipment.pro_number || `#${shipment.id}`}) — scheduled ${shipment.scheduled_pickup}`,
        severity: 'high',
      });

      findings.push({
        type: 'email_classified',
        lane: shipment.carrier_name || 'unknown carrier',
        description: `Missing pickup: ${shipment.pro_number || `#${shipment.id}`} — no confirmation since ${shipment.scheduled_pickup}`,
        currentRate: 0,
        severity: 'high',
      });

      alertsCreated++;
    }

    // --- 2b. Dispatched but no pickup confirmation after 12h ---
    const dispatchedNoPickup = db.prepare(
      `SELECT * FROM shipments
       WHERE status = 'dispatched'
       AND scheduled_pickup IS NOT NULL
       AND scheduled_pickup < datetime('now', '-12 hours')
       AND actual_pickup IS NULL
       ORDER BY scheduled_pickup ASC`
    ).all() as import('@/types').Load[];

    for (const load of dispatchedNoPickup) {
      createAlert({
        type: 'missing_pickup',
        entity_type: 'shipment',
        entity_id: load.id,
        entity_name: load.pro_number || `Load #${load.id}`,
        message: `Dispatched load ${load.pro_number || `#${load.id}`} — no pickup confirmation 12h+ after scheduled pickup (${load.scheduled_pickup})`,
        severity: 'high',
      });

      findings.push({
        type: 'email_classified',
        lane: load.carrier_name || 'unknown carrier',
        description: `Dispatched no pickup: ${load.pro_number || `#${load.id}`}`,
        currentRate: 0,
        severity: 'high',
      });

      alertsCreated++;
    }

    // --- 3. Customer inactivity check ---
    const inactiveCustomers = await this.findInactiveCustomers();
    for (const { email, daysSince } of inactiveCustomers) {
      createAlert({
        type: 'customer_inactive',
        entity_type: 'customer',
        entity_name: email,
        message: `No contact from ${email} in ${daysSince} days — possible churn risk`,
        severity: daysSince > 30 ? 'high' : 'medium',
      });

      findings.push({
        type: 'email_classified',
        lane: email,
        description: `Customer ${email} inactive for ${daysSince} days`,
        currentRate: 0,
        severity: daysSince > 30 ? 'high' : 'medium',
      });

      alertsCreated++;
    }

    // --- 4. Carrier performance decline ---
    const carriers = getCarrierSummaries();
    for (const carrier of carriers) {
      if (carrier.total_loads < MIN_LOADS_FOR_SCORE) continue;

      const score = computeCarrierScore(carrier);
      carrier.score = score;

      if (score < CARRIER_SCORE_WARN_THRESHOLD) {
        const onTimeRate = carrier.total_loads > 0
          ? Math.round((carrier.on_time_count / carrier.total_loads) * 100)
          : 0;

        createAlert({
          type: 'carrier_declining',
          entity_type: 'carrier',
          entity_name: carrier.carrier_name,
          message: `${carrier.carrier_name} performance declining: score ${score}/100, ${onTimeRate}% on-time (${carrier.total_loads} loads)`,
          severity: score < 40 ? 'high' : 'medium',
        });

        findings.push({
          type: 'email_classified',
          lane: carrier.carrier_name,
          description: `${carrier.carrier_name} score: ${score}/100 — ${onTimeRate}% on-time, ${carrier.damage_count} damage incidents`,
          currentRate: 0,
          severity: score < 40 ? 'high' : 'medium',
        });

        alertsCreated++;
      }
    }

    // --- 5. Send digest notification if there are alerts ---
    if (alertsCreated > 0) {
      const overdueCount = overdue.length;
      const pickupCount = missingPickups.length;
      const inactiveCount = inactiveCustomers.length;

      const lines = [
        overdueCount > 0 ? `• ${overdueCount} overdue shipment(s)` : null,
        pickupCount > 0 ? `• ${pickupCount} missing pickup confirmation(s)` : null,
        inactiveCount > 0 ? `• ${inactiveCount} inactive customer(s)` : null,
      ].filter(Boolean);

      try {
        await sendNotification({
          subject: `[freight-agent] ${alertsCreated} monitoring alert(s) need attention`,
          body: `Load monitoring found ${alertsCreated} issue(s):\n\n${lines.join('\n')}\n\nReview at /loads`,
        });
      } catch { /* best-effort */ }
    }

    return {
      agentId: this.agentId,
      status: 'completed',
      summary: alertsCreated > 0
        ? `Created ${alertsCreated} alert(s): ${overdue.length} overdue, ${missingPickups.length} missing pickups.`
        : 'All loads on track. No issues found.',
      findings,
      lanesChecked: getActiveShipments().length,
      quotesFetched: 0,
      savingsFound: 0,
      duration: 0,
    };
  }

  private async generateDelayNotification(
    shipment: import('@/types').Shipment,
    daysLate: number
  ): Promise<void> {
    // Find the original customer email for this shipment
    if (!shipment.customer_email) return;

    const customerEmails = getEmailsByFromAddress(shipment.customer_email);
    const originalEmail = customerEmails[0]; // most recent
    if (!originalEmail) return;

    // Only generate if there isn't already a draft for this customer
    const { getEmails } = await import('@/lib/db/emails');
    const pendingDrafts = getEmails({ status: 'draft_ready', limit: 100 });
    const alreadyHasDraft = pendingDrafts.some(
      (e) => e.related_shipment_id === shipment.id && e.from_address !== shipment.customer_email
    );
    if (alreadyHasDraft) return;

    const { insertEmail } = await import('@/lib/db/emails');
    const notifEmailId = insertEmail({
      message_id: `monitor-delay-${shipment.id}-${Date.now()}`,
      from_address: 'freight-agent@internal',
      to_address: shipment.customer_email,
      subject: `Proactive Update: Shipment ${shipment.pro_number || `#${shipment.id}`} Delay`,
      body_text: `System-generated proactive delay notification for shipment ${shipment.pro_number || `#${shipment.id}`}. Carrier: ${shipment.carrier_name}. Days late: ${daysLate}.`,
      direction: 'outbound',
    });

    const draft = await generateResponse(
      { ...originalEmail, subject: `Delay Notification: ${shipment.pro_number || `Shipment #${shipment.id}`}` },
      'tracking',
      0.95,
      {
        proNumber: shipment.pro_number || undefined,
        carrierName: shipment.carrier_name || undefined,
        shipDate: shipment.scheduled_delivery || undefined,
      }
    );

    updateEmailDraft(notifEmailId, draft.text, draft.html);

    const { updateEmailStatus } = await import('@/lib/db/emails');
    updateEmailStatus(notifEmailId, 'draft_ready');

    addShipmentEvent({
      shipment_id: shipment.id,
      event_type: 'note',
      event_data: { note: `Proactive delay notification draft created (email #${notifEmailId})` },
      source: 'agent',
    });
  }

  private async findInactiveCustomers(): Promise<Array<{ email: string; daysSince: number }>> {
    const db = (await import('@/lib/db/index')).getDb();

    // Get distinct customer emails from shipments with customer_email set
    const customers = db.prepare(
      `SELECT DISTINCT customer_email FROM shipments WHERE customer_email IS NOT NULL`
    ).all() as { customer_email: string }[];

    const inactive: Array<{ email: string; daysSince: number }> = [];
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - CUSTOMER_INACTIVE_DAYS);

    for (const { customer_email } of customers) {
      const lastEmail = db.prepare(
        `SELECT received_at FROM email_messages
         WHERE from_address = ? OR to_address = ?
         ORDER BY received_at DESC LIMIT 1`
      ).get(customer_email, customer_email) as { received_at: string } | undefined;

      if (!lastEmail) continue;

      const lastContact = new Date(lastEmail.received_at);
      if (lastContact < cutoff) {
        const daysSince = Math.floor((Date.now() - lastContact.getTime()) / 86400000);
        inactive.push({ email: customer_email, daysSince });
      }
    }

    return inactive;
  }
}
