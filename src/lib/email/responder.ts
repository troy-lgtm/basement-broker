import type { EmailMessage, ExtractedEntities, EmailIntent, NormalizedQuote } from '@/types';
import { generateTrackingResponse } from './templates/tracking-status';
import { generateRateQuoteResponse } from './templates/rate-quote';
import { generateDocumentResponse } from './templates/document-request';
import { generateAppointmentResponse } from './templates/appointment-confirm';
import { generateEscalationSummary } from './templates/escalation';
import { wrapInHtmlTemplate, getSignatureFromSettings } from './templates/html-base';
import { lookupCustomer } from './customer-lookup';
import { getThreadContext } from './threading';

interface GeneratedResponse {
  text: string;
  html: string;
}

export async function generateResponse(
  email: EmailMessage,
  intent: EmailIntent,
  confidence: number,
  entities: ExtractedEntities
): Promise<GeneratedResponse> {
  const signature = getSignatureFromSettings();

  // Look up customer name for personalization
  let customerName: string | undefined;
  try {
    const customer = lookupCustomer(email.from_address);
    if (customer?.name) {
      customerName = customer.name;
    }
  } catch {
    // Customer lookup is best-effort
  }

  // Get thread context for escalations
  let threadContext: string | undefined;
  if (email.thread_root_id) {
    try {
      threadContext = getThreadContext(email.thread_root_id);
    } catch {
      // Thread context is best-effort
    }
  }

  // Low confidence -> escalate regardless of intent
  if (confidence < 0.4) {
    const result = generateEscalationSummary({
      subject: email.subject,
      body: email.body_text,
      intent,
      confidence,
      entities,
      threadContext,
    });
    return {
      text: result.text,
      html: wrapInHtmlTemplate(result.html, signature),
    };
  }

  let result: { text: string; html: string };

  switch (intent) {
    case 'tracking': {
      let shipmentData = null;
      if (entities.proNumber) {
        try {
          const { getDb } = await import('@/lib/db/index');
          const db = getDb();
          shipmentData = db.prepare(
            "SELECT * FROM shipments WHERE carrier_name LIKE ? OR id = ? LIMIT 1"
          ).get(`%${entities.proNumber}%`, entities.proNumber);
        } catch {
          // No shipment found, template will handle gracefully
        }
      }
      result = generateTrackingResponse(entities, shipmentData as Record<string, unknown> | null);
      break;
    }

    case 'rates': {
      let quotes: NormalizedQuote[] = [];
      if (entities.origin && entities.destination) {
        try {
          const { fetchFreightQuote } = await import('@/lib/api/warp-client');
          const quoteResult = await fetchFreightQuote({
            pickZipcode: entities.origin as string,
            dropZipcode: entities.destination as string,
            shipmentType: 'LTL',
          });
          quotes = quoteResult.quotes;
        } catch (error) {
          console.error('[responder] Warp quote failed:', (error as Error).message);
        }
      }
      result = generateRateQuoteResponse(entities, quotes, customerName);
      break;
    }

    case 'documents':
      result = generateDocumentResponse(entities, false);
      break;

    case 'appointments':
      result = generateAppointmentResponse(entities);
      break;

    case 'escalation':
    default:
      result = generateEscalationSummary({
        subject: email.subject,
        body: email.body_text,
        intent,
        confidence,
        entities,
        threadContext,
      });
      break;
  }

  return {
    text: result.text,
    html: wrapInHtmlTemplate(result.html, signature),
  };
}
