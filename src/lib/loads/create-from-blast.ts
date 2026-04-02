import { getDb } from '@/lib/db/index';
import { createShipment, addShipmentEvent } from '@/lib/db/shipments';
import { getBlastById, getBlastRecipients } from '@/lib/db/blasts';
import type { Load } from '@/types';

export function createLoadFromBlast(blastId: number): Load | null {
  const blast = getBlastById(blastId);
  if (!blast) return null;

  // Find winning carrier: lowest rate_quoted where available = 1
  const recipients = getBlastRecipients(blastId);
  const availableCarriers = recipients.filter(r => r.available === 1 && r.rate_quoted != null);

  // Sort by rate (lowest first), then by response time (earliest first)
  availableCarriers.sort((a, b) => {
    if (a.rate_quoted !== b.rate_quoted) return (a.rate_quoted || 0) - (b.rate_quoted || 0);
    return (a.responded_at || '').localeCompare(b.responded_at || '');
  });

  const winner = availableCarriers[0] || null;

  // Get shipper rate from quote_follow_ups (nullable)
  const db = getDb();
  const followUp = db.prepare(
    `SELECT quote_amount FROM quote_follow_ups WHERE blast_id = ? AND quote_amount IS NOT NULL ORDER BY created_at DESC LIMIT 1`
  ).get(blastId) as { quote_amount: number } | undefined;

  const shipperRate = followUp?.quote_amount ?? null;
  const carrierRate = winner?.rate_quoted ?? null;

  // Build pickup/delivery addresses from blast origin/dest
  const pickupAddress = [blast.origin_city, blast.origin_zip].filter(Boolean).join(', ') || null;
  const deliveryAddress = [blast.destination_city, blast.destination_zip].filter(Boolean).join(', ') || null;

  const load = createShipment({
    ship_date: blast.pickup_date || new Date().toISOString().split('T')[0],
    status: 'booked',
    carrier_name: winner?.carrier_name || undefined,
    carrier_contact_email: winner?.carrier_email || undefined,
    booked_rate: carrierRate ?? undefined,
    carrier_rate: carrierRate ?? undefined,
    shipper_rate: shipperRate ?? undefined,
    customer_email: blast.shipper_email || undefined,
    pickup_address: pickupAddress || undefined,
    delivery_address: deliveryAddress || undefined,
    scheduled_pickup: blast.pickup_date || undefined,
    scheduled_delivery: blast.delivery_date || undefined,
    weight: blast.weight_lbs || undefined,
    equipment_type: blast.equipment_type || 'dry_van',
    commodity: blast.commodity || undefined,
    special_instructions: blast.special_instructions || undefined,
    source_blast_id: blastId,
  });

  // Create initial timeline event
  addShipmentEvent({
    shipment_id: load.id,
    event_type: 'booked',
    event_data: {
      source: 'blast_won',
      blast_id: blastId,
      carrier_rate: carrierRate,
      shipper_rate: shipperRate,
      winning_carrier: winner?.carrier_name || 'unknown',
    },
    source: 'system',
  });

  // Link the original RFQ email to the new load
  if (blast.email_id) {
    db.prepare(
      'UPDATE email_messages SET related_shipment_id = ? WHERE id = ?'
    ).run(load.id, blast.email_id);
  }

  return load;
}
