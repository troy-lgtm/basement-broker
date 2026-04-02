import type { ExtractedEntities } from '@/types';

interface ShipmentData {
  status?: string;
  carrier_name?: string;
  ship_date?: string;
  booked_rate?: number;
}

interface TrackingResponse {
  text: string;
  html: string;
}

const STATUS_COLORS: Record<string, string> = {
  delivered: '#4caf50',
  in_transit: '#2196f3',
  planned: '#9e9e9e',
  booked: '#9e9e9e',
};

function statusDot(status: string): string {
  const color = STATUS_COLORS[status] || '#9e9e9e';
  return `<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background-color:${color};margin-right:6px;vertical-align:middle;"></span>`;
}

export function generateTrackingResponse(
  entities: ExtractedEntities,
  shipment?: ShipmentData | null
): TrackingResponse {
  const pro = entities.proNumber || '[reference number]';

  if (shipment) {
    const statusMap: Record<string, string> = {
      planned: 'scheduled for pickup',
      booked: 'booked and confirmed',
      in_transit: 'in transit',
      delivered: 'delivered',
    };

    const statusText = statusMap[shipment.status || ''] || shipment.status || 'unknown';
    const carrier = shipment.carrier_name || 'the assigned carrier';
    const shipDate = shipment.ship_date || 'the scheduled date';

    const text = `Thank you for your inquiry regarding shipment ${pro}.

Current Status: ${statusText}
Carrier: ${carrier}
Ship Date: ${shipDate}

Please let me know if you need any additional information.

Best regards`;

    const html = `<p style="margin:0 0 16px 0;">Thank you for your inquiry regarding shipment <strong>${escapeHtml(pro)}</strong>.</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;border:1px solid #e0e0e0;border-radius:4px;margin-bottom:16px;">
  <tr>
    <td style="padding:16px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:22px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;">
        <tr>
          <td style="padding:4px 0;color:#666666;width:100px;">Status:</td>
          <td style="padding:4px 0;font-weight:bold;">${statusDot(shipment.status || '')}${escapeHtml(statusText)}</td>
        </tr>
        <tr>
          <td style="padding:4px 0;color:#666666;">Carrier:</td>
          <td style="padding:4px 0;">${escapeHtml(carrier)}</td>
        </tr>
        <tr>
          <td style="padding:4px 0;color:#666666;">Ship Date:</td>
          <td style="padding:4px 0;">${escapeHtml(shipDate)}</td>
        </tr>
      </table>
    </td>
  </tr>
</table>
<p style="margin:0;">Please let me know if you need any additional information.</p>`;

    return { text, html };
  }

  // No shipment data found
  const text = `Thank you for your inquiry regarding shipment ${pro}.

I'm looking into the current status of this shipment and will get back to you with an update shortly.

Please let me know if you have any additional details such as a BOL number or carrier reference that could help me locate this shipment faster.

Best regards`;

  const html = `<p style="margin:0 0 16px 0;">Thank you for your inquiry regarding shipment <strong>${escapeHtml(pro)}</strong>.</p>
<p style="margin:0 0 16px 0;">I'm looking into the current status of this shipment and will get back to you with an update shortly.</p>
<p style="margin:0;">Please let me know if you have any additional details such as a BOL number or carrier reference that could help me locate this shipment faster.</p>`;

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
