import type { ExtractedEntities } from '@/types';

interface AppointmentResponse {
  text: string;
  html: string;
}

function formatAppointmentTime(raw: string): { display: string; date: string; time: string } {
  try {
    const d = new Date(raw);
    if (isNaN(d.getTime())) {
      return { display: raw, date: raw, time: '' };
    }
    const date = d.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const time = d.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    return { display: `${date} at ${time}`, date, time };
  } catch {
    return { display: raw, date: raw, time: '' };
  }
}

export function generateAppointmentResponse(
  entities: ExtractedEntities
): AppointmentResponse {
  const pro = entities.proNumber || '[reference number]';
  const rawDate = entities.appointmentTime || entities.shipDate || '[scheduled date]';
  const facility = entities.facilityName || '';
  const carrier = entities.carrierName || '';

  const appt = formatAppointmentTime(rawDate);

  // Plain text
  let text = `Thank you for the appointment update regarding shipment ${pro}.

I've noted the appointment details:
- Date/Time: ${appt.display}
- Reference: ${pro}`;

  if (facility) text += `\n- Facility: ${facility}`;
  if (carrier) text += `\n- Carrier: ${carrier}`;

  text += `

I will update the shipment record and notify the carrier accordingly. Please let me know if there are any changes or special instructions for this delivery.

If you need to reschedule or make changes, please reply to this email or contact us directly.

Best regards`;

  // HTML version
  let detailRows = `<tr>
      <td style="padding:6px 12px 6px 0;color:#666666;font-size:14px;white-space:nowrap;">Date/Time:</td>
      <td style="padding:6px 0;font-size:14px;font-weight:bold;">${escapeHtml(appt.display)}</td>
    </tr>
    <tr>
      <td style="padding:6px 12px 6px 0;color:#666666;font-size:14px;">Reference:</td>
      <td style="padding:6px 0;font-size:14px;">${escapeHtml(pro)}</td>
    </tr>`;

  if (facility) {
    detailRows += `<tr>
      <td style="padding:6px 12px 6px 0;color:#666666;font-size:14px;">Facility:</td>
      <td style="padding:6px 0;font-size:14px;">${escapeHtml(facility)}</td>
    </tr>`;
  }
  if (carrier) {
    detailRows += `<tr>
      <td style="padding:6px 12px 6px 0;color:#666666;font-size:14px;">Carrier:</td>
      <td style="padding:6px 0;font-size:14px;">${escapeHtml(carrier)}</td>
    </tr>`;
  }

  const html = `<p style="margin:0 0 16px 0;">Thank you for the appointment update regarding shipment <strong>${escapeHtml(pro)}</strong>.</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;border:1px solid #e0e0e0;border-radius:4px;margin-bottom:16px;">
  <tr>
    <td style="padding:16px;font-family:Arial,Helvetica,sans-serif;">
      <p style="margin:0 0 10px 0;font-weight:bold;font-size:13px;color:#666666;text-transform:uppercase;letter-spacing:0.5px;">Appointment Details</p>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;">
        ${detailRows}
      </table>
    </td>
  </tr>
</table>
<p style="margin:0 0 16px 0;">I will update the shipment record and notify the carrier accordingly. Please let me know if there are any changes or special instructions for this delivery.</p>
<p style="margin:0;font-size:13px;color:#666666;">If you need to reschedule or make changes, please reply to this email or contact us directly.</p>`;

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
