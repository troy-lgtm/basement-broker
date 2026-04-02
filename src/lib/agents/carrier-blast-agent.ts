import { AgentRunner } from './types';
import { getDb } from '@/lib/db/index';
import {
  createBlast,
  addBlastRecipient,
  markRecipientSent,
  updateBlastStatus,
  getBlastByEmailId,
  markBlastAcknowledged,
} from '@/lib/db/blasts';
import { findMatchingCarriers } from '@/lib/db/carrier-contacts';
import { getSetting, getAllSettings } from '@/lib/db/settings';
import { sendAcknowledgment, sendCarrierBlastEmail } from '@/lib/email/blast-sender';
import type {
  AgentRunResult,
  AgentFinding,
  EmailMessage,
  EnrichedClassification,
} from '@/types';

interface UnblastedEmail {
  id: number;
  from_address: string;
  reply_to_address: string | null;
  subject: string;
  message_id: string;
  references_header: string | null;
  classification: string | null;
}

function getUnblastedRateRequests(): UnblastedEmail[] {
  const db = getDb();
  return db.prepare(
    `SELECT id, from_address, reply_to_address, subject, message_id, references_header, classification
     FROM email_messages
     WHERE classification IS NOT NULL
       AND id NOT IN (SELECT email_id FROM carrier_blasts)
       AND direction = 'inbound'
     ORDER BY received_at ASC`
  ).all() as UnblastedEmail[];
}

function parseEntities(classificationJson: string | null): Record<string, string> {
  if (!classificationJson) return {};
  try {
    const parsed = JSON.parse(classificationJson);
    // Support both old {intent, entities} and new {intents, entities} shapes
    return parsed?.entities || {};
  } catch {
    return {};
  }
}

function getPrimaryIntent(classificationJson: string | null): { intent: string; confidence: number } {
  if (!classificationJson) return { intent: 'unknown', confidence: 0 };
  try {
    const parsed = JSON.parse(classificationJson);
    if (Array.isArray(parsed?.intents) && parsed.intents.length > 0) {
      return parsed.intents[0];
    }
    if (parsed?.intent) {
      return { intent: parsed.intent, confidence: parsed.confidence ?? 0 };
    }
  } catch {
    // fall through
  }
  return { intent: 'unknown', confidence: 0 };
}

function getBrokerEmail(settings: Record<string, string>): string {
  return (
    settings.smtp_user ||
    settings.gmail_email ||
    settings.outlook_email ||
    settings.imap_user ||
    ''
  );
}

export async function triggerBlastForEmail(
  email: EmailMessage,
  classification: EnrichedClassification
): Promise<void> {
  // Guard: skip if a blast already exists for this email (prevents double-blasting on retries)
  if (getBlastByEmailId(email.id)) {
    console.log(`[carrier-blast-agent] Blast already exists for email ${email.id} — skipping`);
    return;
  }

  const settings = getAllSettings();
  const ackEnabled = getSetting('blast_acknowledgment_enabled') === 'true';
  const autoBlast = getSetting('auto_blast_on_rfq') === 'true';

  if (!autoBlast) {
    console.log(`[carrier-blast-agent] auto_blast_on_rfq is disabled — skipping blast for email ${email.id}`);
    return;
  }

  const entities = classification.entities || {};
  const originCity = (entities.originCity as string) || (entities.origin as string) || '';
  const originZip = (entities.originZip as string) || '';
  const destCity =
    (entities.destCity as string) ||
    (entities.destination as string) ||
    (entities.destinationCity as string) ||
    '';
  const destZip = (entities.destinationZip as string) || '';
  const equipmentType =
    (entities.equipmentType as string) ||
    (entities.equipment as string) ||
    'dry_van';
  const pickupDate = (entities.pickupDate as string) || (entities.shipDate as string) || '';
  const weightLbs = entities.weight ? parseInt(String(entities.weight)) : null;
  const commodity = (entities.commodity as string) || '';

  const brokerEmail = getBrokerEmail(settings);
  const brokerName =
    settings.email_signature_name || settings.email_signature_company || 'Your Freight Broker';

  const shipperEmail = email.reply_to_address || email.from_address;

  // 1. Send acknowledgment
  if (ackEnabled) {
    try {
      await sendAcknowledgment({
        to: shipperEmail,
        subject: email.subject,
        originalSubject: email.subject,
        originCity: originCity || undefined,
        destCity: destCity || undefined,
        equipmentType: equipmentType || undefined,
        pickupDate: pickupDate || undefined,
        messageId: email.message_id,
        referencesHeader: email.references_header || undefined,
      });
      console.log(`[carrier-blast-agent] Acknowledgment sent for email ${email.id}`);
    } catch (err) {
      console.warn(`[carrier-blast-agent] Acknowledgment failed for email ${email.id}:`, (err as Error).message);
    }
  }

  // 2. Find matching carriers
  const carriers = findMatchingCarriers(equipmentType, originZip || undefined, destZip || undefined);

  if (carriers.length === 0) {
    console.log(
      `[carrier-blast-agent] No matching carriers found for email ${email.id} ` +
      `(equipment: ${equipmentType}). Broker needs to add carrier contacts.`
    );
    // Still create a blast record so we don't retry unnecessarily
    const deadlineHours = parseInt(settings.blast_response_deadline_hours || '2');
    const blastId = createBlast({
      email_id: email.id,
      origin_city: originCity || null,
      origin_zip: originZip || null,
      destination_city: destCity || null,
      destination_zip: destZip || null,
      equipment_type: equipmentType,
      weight_lbs: isNaN(weightLbs as number) ? null : weightLbs,
      pickup_date: pickupDate || null,
      delivery_date: null,
      commodity: commodity || null,
      special_instructions: null,
      shipper_email: shipperEmail,
      response_deadline: new Date(Date.now() + deadlineHours * 3600000).toISOString(),
    });
    if (ackEnabled) markBlastAcknowledged(blastId);
    updateBlastStatus(blastId, 'blasted');
    return;
  }

  // 3. Create blast record
  const deadlineHours = parseInt(settings.blast_response_deadline_hours || '2');
  const blastId = createBlast({
    email_id: email.id,
    origin_city: originCity || null,
    origin_zip: originZip || null,
    destination_city: destCity || null,
    destination_zip: destZip || null,
    equipment_type: equipmentType,
    weight_lbs: isNaN(weightLbs as number) ? null : weightLbs,
    pickup_date: pickupDate || null,
    delivery_date: null,
    commodity: commodity || null,
    special_instructions: null,
    shipper_email: shipperEmail,
    response_deadline: new Date(Date.now() + deadlineHours * 3600000).toISOString(),
  });

  if (ackEnabled) markBlastAcknowledged(blastId);

  // 4. Add recipients and send emails
  for (const carrier of carriers) {
    addBlastRecipient(blastId, carrier.id);
    try {
      await sendCarrierBlastEmail({
        to: carrier.email,
        carrierName: carrier.carrier_name,
        contactName: carrier.contact_name,
        blastId,
        originCity: originCity || undefined,
        originZip: originZip || undefined,
        destCity: destCity || undefined,
        destZip: destZip || undefined,
        equipmentType,
        weightLbs: isNaN(weightLbs as number) ? null : weightLbs,
        pickupDate: pickupDate || undefined,
        commodity: commodity || undefined,
        brokerEmail,
        brokerName,
      });
      markRecipientSent(blastId, carrier.id);
    } catch (err) {
      console.error(
        `[carrier-blast-agent] Failed to send blast to carrier ${carrier.carrier_name} (${carrier.email}):`,
        (err as Error).message
      );
      // Continue — one failed send does not abort the whole blast
    }
  }

  // 5. Mark blast as sent
  updateBlastStatus(blastId, 'blasted');
  console.log(
    `[carrier-blast-agent] Blast #${blastId} sent to ${carriers.length} carrier(s) for email ${email.id}`
  );
}

export class CarrierBlastAgent extends AgentRunner {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  agentId = 'carrier_blast' as any;

  async run(): Promise<AgentRunResult> {
    const findings: AgentFinding[] = [];
    const settings = getAllSettings();
    const brokerEmail = getBrokerEmail(settings);
    const brokerName =
      settings.email_signature_name || settings.email_signature_company || 'Your Freight Broker';

    const autoBlast = getSetting('auto_blast_on_rfq') === 'true';
    if (!autoBlast) {
      console.log('[carrier-blast-agent] auto_blast_on_rfq is disabled — skipping run');
      return {
        agentId: this.agentId,
        status: 'completed',
        summary: 'auto_blast_on_rfq is disabled.',
        findings: [],
        lanesChecked: 0,
        quotesFetched: 0,
        savingsFound: 0,
        duration: 0,
      };
    }

    const emails = getUnblastedRateRequests();

    let blastsSent = 0;
    let totalCarriersContacted = 0;

    for (const email of emails) {
      const { intent, confidence } = getPrimaryIntent(email.classification);

      if ((intent !== 'rate_request' && intent !== 'rates') || confidence < 0.5) {
        continue;
      }

      // Guard: skip if a blast already exists (race condition safety)
      if (getBlastByEmailId(email.id)) continue;

      const entities = parseEntities(email.classification);
      const originCity = entities.originCity || entities.origin || '';
      const originZip = entities.originZip || '';
      const destCity = entities.destCity || entities.destination || entities.destinationCity || '';
      const destZip = entities.destinationZip || '';
      const equipmentType = entities.equipmentType || entities.equipment || 'dry_van';
      const pickupDate = entities.pickupDate || entities.shipDate || '';
      const weightLbs = entities.weight ? parseInt(entities.weight) : null;
      const commodity = entities.commodity || '';

      const shipperEmail = email.reply_to_address || email.from_address;

      // Send acknowledgment
      if (getSetting('blast_acknowledgment_enabled') === 'true') {
        try {
          await sendAcknowledgment({
            to: shipperEmail,
            subject: email.subject,
            originalSubject: email.subject,
            originCity: originCity || undefined,
            destCity: destCity || undefined,
            equipmentType: equipmentType || undefined,
            pickupDate: pickupDate || undefined,
            messageId: email.message_id,
            referencesHeader: email.references_header || undefined,
          });
        } catch (err) {
          console.warn(
            `[carrier-blast-agent] Acknowledgment failed for email ${email.id}:`,
            (err as Error).message
          );
        }
      }

      // Find matching carriers
      const carriers = findMatchingCarriers(equipmentType, originZip || undefined, destZip || undefined);

      const deadlineHours = parseInt(settings.blast_response_deadline_hours || '2');
      const blastId = createBlast({
        email_id: email.id,
        origin_city: originCity || null,
        origin_zip: originZip || null,
        destination_city: destCity || null,
        destination_zip: destZip || null,
        equipment_type: equipmentType,
        weight_lbs: isNaN(weightLbs as number) ? null : weightLbs,
        pickup_date: pickupDate || null,
        delivery_date: null,
        commodity: commodity || null,
        special_instructions: null,
        shipper_email: shipperEmail,
        response_deadline: new Date(Date.now() + deadlineHours * 3600000).toISOString(),
      });

      if (getSetting('blast_acknowledgment_enabled') === 'true') {
        markBlastAcknowledged(blastId);
      }

      if (carriers.length === 0) {
        updateBlastStatus(blastId, 'blasted');
        findings.push({
          type: 'email_classified',
          lane: email.from_address,
          description: `"${email.subject}" — no matching carriers found for ${equipmentType}`,
          currentRate: 0,
          severity: 'medium',
        });
        continue;
      }

      let sent = 0;
      for (const carrier of carriers) {
        addBlastRecipient(blastId, carrier.id);
        try {
          await sendCarrierBlastEmail({
            to: carrier.email,
            carrierName: carrier.carrier_name,
            contactName: carrier.contact_name,
            blastId,
            originCity: originCity || undefined,
            originZip: originZip || undefined,
            destCity: destCity || undefined,
            destZip: destZip || undefined,
            equipmentType,
            weightLbs: isNaN(weightLbs as number) ? null : weightLbs,
            pickupDate: pickupDate || undefined,
            commodity: commodity || undefined,
            brokerEmail,
            brokerName,
          });
          markRecipientSent(blastId, carrier.id);
          sent++;
        } catch (err) {
          console.error(
            `[carrier-blast-agent] Failed to send blast to ${carrier.carrier_name}:`,
            (err as Error).message
          );
        }
      }

      updateBlastStatus(blastId, 'blasted');
      blastsSent++;
      totalCarriersContacted += sent;

      findings.push({
        type: 'email_classified',
        lane: email.from_address,
        description: `"${email.subject}" — blast #${blastId} sent to ${sent}/${carriers.length} carrier(s)`,
        currentRate: 0,
        severity: 'low',
      });
    }

    return {
      agentId: this.agentId,
      status: 'completed',
      summary: emails.length === 0
        ? 'No unblasted rate requests found.'
        : `Processed ${blastsSent} blast(s), contacted ${totalCarriersContacted} carrier(s).`,
      findings,
      lanesChecked: emails.length,
      quotesFetched: blastsSent,
      savingsFound: 0,
      duration: 0,
    };
  }
}
