import { AgentRunner } from './types';
import type { AgentRunResult, AgentFinding } from '@/types';
import { getSetting } from '@/lib/db/settings';
import {
  getPendingBlastFollowUps,
  getPendingShipperFollowUps,
  recordFollowUpSent,
  updateQuoteFollowUp,
  updateBlastStatus,
} from '@/lib/db/blasts';
import {
  sendCarrierFollowUp,
  sendShipperFollowUp,
} from '@/lib/email/blast-sender';

// Maximum number of follow-ups to send per carrier per blast or per shipper quote
const MAX_FOLLOW_UPS = 2;

export class FollowUpAgent extends AgentRunner {
  agentId = 'follow_up_agent' as const;

  async run(): Promise<AgentRunResult> {
    const findings: AgentFinding[] = [];
    let followUpsSent = 0;

    // Resolve broker identity from settings once
    const brokerEmail =
      getSetting('smtp_user') ||
      getSetting('gmail_email') ||
      getSetting('outlook_email') ||
      '';

    const brokerName =
      getSetting('email_signature_name') ||
      getSetting('email_signature_company') ||
      'Your Broker';

    // =========================================================
    // PART 1: Carrier follow-ups
    // =========================================================

    const carrierFollowUpHours = parseInt(
      getSetting('carrier_follow_up_hours') ?? '2',
      10
    );

    const pendingBlasts = getPendingBlastFollowUps(carrierFollowUpHours);

    for (const blast of pendingBlasts) {
      for (const recipient of blast.pending_recipients) {
        // Skip if they already responded
        if (recipient.responded_at) continue;

        // Enforce max follow-up cap
        if ((recipient.follow_up_count ?? 0) >= MAX_FOLLOW_UPS) continue;

        try {
          await sendCarrierFollowUp({
            to: recipient.carrier_email ?? '',
            brokerEmail,
            brokerName,
            carrierName: recipient.carrier_name ?? 'Carrier',
            contactName: recipient.contact_name ?? undefined,
            blastId: blast.id,
            originCity: blast.origin_city ?? undefined,
            destCity: blast.destination_city ?? undefined,
            equipmentType: blast.equipment_type ?? '',
            pickupDate: blast.pickup_date ?? undefined,
          });

          recordFollowUpSent(blast.id, recipient.carrier_contact_id);

          findings.push({
            type: 'email_classified',
            lane: recipient.carrier_email ?? '',
            description: `Follow-up sent to ${recipient.carrier_name ?? 'Carrier'} for blast #${blast.id}`,
            currentRate: 0,
            severity: 'low',
          });

          followUpsSent++;
        } catch (err) {
          console.error(
            `[follow-up-agent] Failed to send carrier follow-up to ${recipient.carrier_email} for blast #${blast.id}:`,
            err
          );
          findings.push({
            type: 'email_classified',
            lane: recipient.carrier_email ?? '',
            description: `Failed to send carrier follow-up to ${recipient.carrier_name ?? 'Carrier'} for blast #${blast.id}: ${err instanceof Error ? err.message : String(err)}`,
            currentRate: 0,
            severity: 'high',
          });
        }
      }

      // If every recipient has either responded or hit the cap, mark the blast done
      const allCapped = blast.pending_recipients.every(
        (r) => r.responded_at || (r.follow_up_count ?? 0) >= MAX_FOLLOW_UPS
      );

      if (allCapped) {
        try {
          updateBlastStatus(blast.id, 'follow_up_complete');
        } catch (err) {
          console.error(
            `[follow-up-agent] Failed to update blast #${blast.id} status:`,
            err
          );
        }
      }
    }

    // =========================================================
    // PART 2: Shipper quote follow-ups
    // =========================================================

    const shipperFollowUpHours = parseInt(
      getSetting('shipper_follow_up_hours') ?? '2',
      10
    );

    const pendingShipperFollowUps = getPendingShipperFollowUps(shipperFollowUpHours);

    for (const followUp of pendingShipperFollowUps) {
      // Enforce max follow-up cap
      if ((followUp.follow_up_count ?? 0) >= MAX_FOLLOW_UPS) continue;

      try {
        await sendShipperFollowUp({
          to: followUp.shipper_email,
          originalSubject: 'Your freight quote',
          quoteAmount: followUp.quote_amount,
          followUpCount: (followUp.follow_up_count ?? 0) + 1,
        });

        updateQuoteFollowUp(followUp.id, {
          follow_up_count: (followUp.follow_up_count ?? 0) + 1,
          last_follow_up_at: new Date().toISOString(),
          // Keep status as 'pending' until shipper responds; caller can flip to
          // 'expired' or 'accepted' via other flows
        });

        findings.push({
          type: 'email_classified',
          lane: followUp.shipper_email,
          description: `Quote follow-up sent to shipper ${followUp.shipper_email} for blast #${followUp.blast_id}`,
          currentRate: followUp.quote_amount ?? 0,
          severity: 'low',
        });

        followUpsSent++;
      } catch (err) {
        console.error(
          `[follow-up-agent] Failed to send shipper follow-up to ${followUp.shipper_email} for blast #${followUp.blast_id}:`,
          err
        );
        findings.push({
          type: 'email_classified',
          lane: followUp.shipper_email ?? '',
          description: `Failed to send shipper follow-up to ${followUp.shipper_email ?? 'unknown'} for blast #${followUp.blast_id}: ${err instanceof Error ? err.message : String(err)}`,
          currentRate: followUp.quote_amount ?? 0,
          severity: 'high',
        });
      }
    }

    return {
      agentId: this.agentId,
      status: 'completed',
      summary:
        followUpsSent > 0
          ? `Sent ${followUpsSent} follow-up(s).`
          : 'No follow-ups needed.',
      findings,
      lanesChecked: 0,
      quotesFetched: followUpsSent,
      savingsFound: 0,
      duration: 0,
    };
  }
}
