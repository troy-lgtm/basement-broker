/**
 * shipment-linker.ts
 *
 * After an email is classified, this module tries to find a matching open shipment
 * using PRO numbers, BOL numbers, or load numbers extracted by the classifier.
 *
 * When a match is found:
 * - Sets email_messages.related_shipment_id
 * - Optionally advances shipment status based on email intent
 * - Adds a shipment timeline event
 * - Updates carrier stats when status transitions happen
 */

import { getDb } from '@/lib/db/index';
import { findShipmentByReference, updateShipmentStatus, addShipmentEvent, resolveAlertsForEntity } from '@/lib/db/shipments';
import { recordCarrierLoad } from '@/lib/db/carriers';
import type { EmailMessage, EnrichedClassification, LoadStatus } from '@/types';

// Map email intent + context to a shipment status transition (if applicable)
const INTENT_TO_STATUS: Record<string, LoadStatus | null> = {
  tracking: null,         // needs more context — check for keywords
  appointments: 'booked', // appointment confirmation → booked
  documents: null,
  rates: null,
  escalation: 'exception',
  rate_request: 'quote',
};

const DISPATCH_KEYWORDS = ['dispatched', 'assigned driver', 'truck assigned', 'driver assigned', 'dispatch confirmed'];
const PICKUP_KEYWORDS = ['picked up', 'loaded', 'departed', 'in transit', 'on its way'];
const DELIVERY_KEYWORDS = ['delivered', 'pod attached', 'proof of delivery', 'consignee signed', 'delivery complete'];
const EXCEPTION_KEYWORDS = ['damaged', 'refused', 'shortage', 'overage', 'delay', 'unable to deliver', 'accident'];

function detectStatusFromBody(body: string): LoadStatus | null {
  const lower = body.toLowerCase();
  if (DELIVERY_KEYWORDS.some((k) => lower.includes(k))) return 'delivered';
  if (PICKUP_KEYWORDS.some((k) => lower.includes(k))) return 'in_transit';
  if (DISPATCH_KEYWORDS.some((k) => lower.includes(k))) return 'dispatched';
  if (EXCEPTION_KEYWORDS.some((k) => lower.includes(k))) return 'exception';
  return null;
}

export function linkEmailToShipment(
  email: EmailMessage,
  classification: EnrichedClassification
): number | null {
  const { entities } = classification;

  // Collect all reference numbers from entities
  const refs: string[] = [];
  if (entities.proNumber) refs.push(entities.proNumber);
  if (entities.proNumber) refs.push(entities.proNumber.replace(/[^0-9]/g, '')); // numeric only variant
  // Also scan body for PRO patterns: "PRO# 123456789" or "Pro Number: 1234567"
  const bodyRefs = extractRefsFromText(email.body_text || '');
  refs.push(...bodyRefs);

  const uniqueRefs = [...new Set(refs.filter(Boolean))];
  if (uniqueRefs.length === 0) return null;

  // Try each reference until we find a match
  let shipment = null;
  for (const ref of uniqueRefs) {
    shipment = findShipmentByReference(ref);
    if (shipment) break;
  }

  if (!shipment) return null;

  // Link the email to the shipment
  const db = getDb();
  db.prepare(
    'UPDATE email_messages SET related_shipment_id = ? WHERE id = ?'
  ).run(shipment.id, email.id);

  // Determine if this email implies a status change
  const primaryIntent = classification.intents[0]?.intent;
  let newStatus: LoadStatus | null = null;

  if (primaryIntent === 'tracking') {
    newStatus = detectStatusFromBody(email.body_text || '');
  } else if (primaryIntent && INTENT_TO_STATUS[primaryIntent] !== undefined) {
    newStatus = INTENT_TO_STATUS[primaryIntent];
  }

  // Only advance status (never go backwards)
  const STATUS_ORDER: LoadStatus[] = ['quote', 'booked', 'dispatched', 'in_transit', 'delivered', 'invoiced', 'paid', 'exception', 'cancelled'];
  const currentIdx = STATUS_ORDER.indexOf(shipment.status);
  const newIdx = newStatus ? STATUS_ORDER.indexOf(newStatus) : -1;

  const exceptionReason = newStatus === 'exception'
    ? `Detected from email: "${email.subject}"`
    : undefined;

  if (newStatus && (newIdx > currentIdx || newStatus === 'exception')) {
    updateShipmentStatus(shipment.id, newStatus, { exception_reason: exceptionReason });

    // Add timeline event
    addShipmentEvent({
      shipment_id: shipment.id,
      event_type: statusToEventType(newStatus),
      event_data: { email_subject: email.subject, from: email.from_address },
      source: 'email',
      source_email_id: email.id,
    });

    // Update carrier stats on delivery
    if (newStatus === 'delivered' && shipment.carrier_name) {
      const isOnTime = !shipment.scheduled_delivery ||
        new Date() <= new Date(shipment.scheduled_delivery);

      recordCarrierLoad({
        carrierName: shipment.carrier_name,
        onTime: isOnTime,
        loadDate: new Date().toISOString().split('T')[0],
      });
    }

    // Resolve any open alerts for this shipment now that it advanced
    if (newStatus === 'delivered' || newStatus === 'in_transit') {
      resolveAlertsForEntity('missing_pickup', shipment.id);
      resolveAlertsForEntity('shipment_delayed', shipment.id);
    }
  } else {
    // No status change — just log that the email was received
    addShipmentEvent({
      shipment_id: shipment.id,
      event_type: 'note',
      event_data: { email_subject: email.subject, from: email.from_address, intent: primaryIntent },
      source: 'email',
      source_email_id: email.id,
    });
  }

  return shipment.id;
}

function statusToEventType(status: LoadStatus): LoadEvent['event_type'] {
  const map: Partial<Record<LoadStatus, LoadEvent['event_type']>> = {
    booked: 'booked',
    dispatched: 'dispatched',
    in_transit: 'pickup_confirmed',
    delivered: 'delivered',
    exception: 'exception',
    invoiced: 'invoiced',
    paid: 'paid',
  };
  return map[status] || 'note';
}

type LoadEvent = import('@/types').LoadEvent;

// Load-centric alias
export const linkEmailToLoad = linkEmailToShipment;

// Extract PRO / BOL / Load numbers from free text
function extractRefsFromText(text: string): string[] {
  const refs: string[] = [];

  // PRO number patterns: "PRO# 123456789", "PRO: 1234567890", "Pro Number 12345"
  const proMatterns = [
    /\bPRO\s*[:#]?\s*([0-9]{7,12})\b/gi,
    /\bPro\s+[Nn]umber\s*[:#]?\s*([0-9]{7,12})\b/gi,
    /\bP\.?R\.?O\.?\s*[:#]?\s*([0-9]{7,12})\b/gi,
  ];

  // BOL patterns
  const bolPatterns = [
    /\bBOL\s*[:#]?\s*([A-Z0-9]{6,20})\b/gi,
    /\b[Bb]ill\s+of\s+[Ll]ading\s*[:#]?\s*([A-Z0-9]{6,20})\b/gi,
  ];

  // Load number patterns
  const loadPatterns = [
    /\b[Ll]oad\s*[#:]?\s*([A-Z0-9]{4,20})\b/gi,
    /\b[Oo]rder\s*[#:]?\s*([A-Z0-9]{4,20})\b/gi,
  ];

  for (const pattern of [...proMatterns, ...bolPatterns, ...loadPatterns]) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      if (match[1]) refs.push(match[1]);
    }
  }

  return refs;
}
