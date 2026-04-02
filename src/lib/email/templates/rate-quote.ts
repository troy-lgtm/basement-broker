import type { ExtractedEntities, NormalizedQuote } from '@/types';

interface RateQuoteResponse {
  text: string;
  html: string;
}

export function generateRateQuoteResponse(
  entities: ExtractedEntities,
  quotes: NormalizedQuote[],
  customerName?: string
): RateQuoteResponse {
  const origin = entities.origin || '[origin]';
  const destination = entities.destination || '[destination]';
  const weight = entities.weight ? `${entities.weight} lbs` : '';
  const pallets = entities.palletCount ? `${entities.palletCount} pallet(s)` : '';
  const shipmentDesc = [pallets, weight].filter(Boolean).join(', ');
  const laneDesc = `${origin} to ${destination}${shipmentDesc ? ` (${shipmentDesc})` : ''}`;

  const greeting = customerName
    ? `${escapeHtml(customerName)},`
    : '';

  if (quotes.length === 0) {
    const text = `${customerName ? `${customerName},\n\n` : ''}Thank you for your rate inquiry for ${laneDesc}.

I'm working on getting competitive rates for this lane and will follow up with options shortly.

Could you confirm the following details?
- Commodity description
- Freight class (if LTL)
- Pickup and delivery dates
- Any accessorial requirements (liftgate, inside delivery, etc.)

Best regards`;

    const html = `${greeting ? `<p style="margin:0 0 16px 0;">${greeting}</p>` : ''}<p style="margin:0 0 16px 0;">Thank you for your rate inquiry for <strong>${escapeHtml(laneDesc)}</strong>.</p>
<p style="margin:0 0 16px 0;">I'm working on getting competitive rates for this lane and will follow up with options shortly.</p>
<p style="margin:0 0 8px 0;">Could you confirm the following details?</p>
<ul style="margin:0 0 16px 0;padding-left:24px;color:#333333;">
  <li style="margin-bottom:4px;">Commodity description</li>
  <li style="margin-bottom:4px;">Freight class (if LTL)</li>
  <li style="margin-bottom:4px;">Pickup and delivery dates</li>
  <li style="margin-bottom:4px;">Any accessorial requirements (liftgate, inside delivery, etc.)</li>
</ul>`;

    return { text, html };
  }

  // Sort by total cost to find cheapest
  const sorted = [...quotes].sort((a, b) => (a.rate + a.fuelSurcharge) - (b.rate + b.fuelSurcharge));
  const cheapestTotal = sorted[0].rate + sorted[0].fuelSurcharge;
  const topQuotes = sorted.slice(0, 5);

  // Plain text version
  let quoteTable = 'Here are the current rate options:\n\n';
  for (let i = 0; i < topQuotes.length; i++) {
    const q = topQuotes[i];
    const total = q.rate + q.fuelSurcharge;
    quoteTable += `Option ${i + 1}: ${q.carrierName}\n`;
    quoteTable += `  Rate: $${q.rate.toFixed(2)}`;
    if (q.fuelSurcharge > 0) {
      quoteTable += ` (+ $${q.fuelSurcharge.toFixed(2)} fuel)`;
    }
    quoteTable += ` = $${total.toFixed(2)} total\n`;
    if (q.transitDays) {
      quoteTable += `  Transit: ${q.transitDays} business day(s)\n`;
    }
    if (q.serviceLevel) {
      quoteTable += `  Service: ${q.serviceLevel}\n`;
    }
    quoteTable += '\n';
  }

  const text = `${customerName ? `${customerName},\n\n` : ''}Thank you for your rate inquiry for ${laneDesc}.

${quoteTable}All rates are subject to standard terms and conditions. Rates are valid for 24 hours from this quote.

Would you like to proceed with any of these options? Please let me know and I'll get the booking confirmed.

Best regards`;

  // HTML version with table
  let htmlRows = '';
  for (const q of topQuotes) {
    const total = q.rate + q.fuelSurcharge;
    const isCheapest = total === cheapestTotal;
    const rowBg = isCheapest ? 'background-color:#e8f5e9;' : '';
    htmlRows += `<tr style="${rowBg}">
      <td style="padding:10px 12px;border-bottom:1px solid #e0e0e0;font-family:Arial,Helvetica,sans-serif;font-size:14px;">${escapeHtml(q.carrierName)}</td>
      <td style="padding:10px 12px;border-bottom:1px solid #e0e0e0;font-family:Arial,Helvetica,sans-serif;font-size:14px;text-align:right;">$${q.rate.toFixed(2)}</td>
      <td style="padding:10px 12px;border-bottom:1px solid #e0e0e0;font-family:Arial,Helvetica,sans-serif;font-size:14px;text-align:right;">$${q.fuelSurcharge.toFixed(2)}</td>
      <td style="padding:10px 12px;border-bottom:1px solid #e0e0e0;font-family:Arial,Helvetica,sans-serif;font-size:14px;text-align:right;font-weight:bold;">$${total.toFixed(2)}</td>
      <td style="padding:10px 12px;border-bottom:1px solid #e0e0e0;font-family:Arial,Helvetica,sans-serif;font-size:14px;text-align:center;">${q.transitDays || '-'}</td>
      <td style="padding:10px 12px;border-bottom:1px solid #e0e0e0;font-family:Arial,Helvetica,sans-serif;font-size:14px;">${escapeHtml(q.serviceLevel || '-')}</td>
    </tr>`;
  }

  const html = `${greeting ? `<p style="margin:0 0 16px 0;">${greeting}</p>` : ''}<p style="margin:0 0 16px 0;">Thank you for your rate inquiry for <strong>${escapeHtml(laneDesc)}</strong>.</p>
<p style="margin:0 0 12px 0;">Here are the current rate options:</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;border:1px solid #e0e0e0;border-radius:4px;border-collapse:collapse;margin-bottom:16px;">
  <tr style="background-color:#f5f5f5;">
    <th style="padding:10px 12px;text-align:left;font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:bold;color:#666666;border-bottom:2px solid #e0e0e0;">Carrier</th>
    <th style="padding:10px 12px;text-align:right;font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:bold;color:#666666;border-bottom:2px solid #e0e0e0;">Rate</th>
    <th style="padding:10px 12px;text-align:right;font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:bold;color:#666666;border-bottom:2px solid #e0e0e0;">Fuel</th>
    <th style="padding:10px 12px;text-align:right;font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:bold;color:#666666;border-bottom:2px solid #e0e0e0;">Total</th>
    <th style="padding:10px 12px;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:bold;color:#666666;border-bottom:2px solid #e0e0e0;">Transit</th>
    <th style="padding:10px 12px;text-align:left;font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:bold;color:#666666;border-bottom:2px solid #e0e0e0;">Service</th>
  </tr>
  ${htmlRows}
</table>
<p style="margin:0 0 8px 0;font-size:13px;color:#666666;">All rates are subject to standard terms and conditions. Rates are valid for 24 hours from this quote.</p>
<p style="margin:0;">Would you like to proceed with any of these options? Please let me know and I'll get the booking confirmed.</p>`;

  return { text, html };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
