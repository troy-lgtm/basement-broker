import type { ExtractedEntities, EmailIntent } from '@/types';

interface EscalationResponse {
  text: string;
  html: string;
}

interface EscalationInput {
  subject: string;
  body: string;
  intent: EmailIntent;
  confidence: number;
  entities: ExtractedEntities;
  threadContext?: string;
}

export function generateEscalationSummary(input: EscalationInput): EscalationResponse {
  const { subject, body, intent, confidence, entities, threadContext } = input;
  const confidencePct = (confidence * 100).toFixed(0);

  // Build entities text block
  const entityLines: string[] = [];
  if (entities.proNumber) entityLines.push(`  PRO: ${entities.proNumber}`);
  if (entities.carrierName) entityLines.push(`  Carrier: ${entities.carrierName}`);
  if (entities.origin) entityLines.push(`  Origin: ${entities.origin}`);
  if (entities.destination) entityLines.push(`  Destination: ${entities.destination}`);
  if (entities.weight) entityLines.push(`  Weight: ${entities.weight} lbs`);
  if (entities.shipDate) entityLines.push(`  Date: ${entities.shipDate}`);
  if (entities.facilityName) entityLines.push(`  Facility: ${entities.facilityName}`);
  if (entities.invoiceAmount) entityLines.push(`  Invoice: $${entities.invoiceAmount.toFixed(2)}`);
  if (entities.complaintSeverity) entityLines.push(`  Severity: ${entities.complaintSeverity}`);

  // Reason for escalation
  let reason: string;
  if (confidence < 0.5) {
    reason = `Low confidence classification (${confidencePct}%). Unable to determine clear intent.`;
  } else {
    reason = `Email classified as "${intent}" which requires human judgment to resolve.`;
  }

  // Plain text
  let text = `ESCALATION -- Requires Human Review\n\n`;
  text += `Subject: ${subject}\n`;
  text += `Classification: ${intent} (${confidencePct}% confidence)\n`;
  text += `Reason: ${reason}\n\n`;

  if (entityLines.length > 0) {
    text += `Extracted entities:\n${entityLines.join('\n')}\n\n`;
  }

  if (threadContext) {
    text += `Thread context:\n${threadContext}\n\n`;
  }

  text += `Original email preview:\n${body.slice(0, 500)}${body.length > 500 ? '...' : ''}`;

  // HTML version
  // Entity summary box
  let entityHtmlRows = '';
  const entityPairs: Array<{ label: string; value: string }> = [];
  if (entities.proNumber) entityPairs.push({ label: 'PRO', value: entities.proNumber });
  if (entities.carrierName) entityPairs.push({ label: 'Carrier', value: entities.carrierName });
  if (entities.origin) entityPairs.push({ label: 'Origin', value: entities.origin });
  if (entities.destination) entityPairs.push({ label: 'Destination', value: entities.destination });
  if (entities.weight) entityPairs.push({ label: 'Weight', value: `${entities.weight} lbs` });
  if (entities.shipDate) entityPairs.push({ label: 'Date', value: entities.shipDate });
  if (entities.facilityName) entityPairs.push({ label: 'Facility', value: entities.facilityName });
  if (entities.invoiceAmount) entityPairs.push({ label: 'Invoice', value: `$${entities.invoiceAmount.toFixed(2)}` });
  if (entities.complaintSeverity) entityPairs.push({ label: 'Severity', value: entities.complaintSeverity });

  for (const pair of entityPairs) {
    entityHtmlRows += `<tr>
      <td style="padding:4px 12px 4px 0;color:#666666;font-size:13px;white-space:nowrap;">${escapeHtml(pair.label)}:</td>
      <td style="padding:4px 0;font-size:13px;">${escapeHtml(pair.value)}</td>
    </tr>`;
  }

  const severityColor = confidence < 0.5 ? '#f44336' : '#ff9800';

  // Summary box at top
  const summaryBox = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;background-color:#fff3e0;border:1px solid #ffe0b2;border-radius:4px;margin-bottom:16px;">
  <tr>
    <td style="padding:16px;font-family:Arial,Helvetica,sans-serif;">
      <p style="margin:0 0 8px 0;font-weight:bold;font-size:16px;color:#e65100;">ESCALATION -- Requires Human Review</p>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td style="padding:2px 12px 2px 0;color:#666666;font-size:13px;">Subject:</td>
          <td style="padding:2px 0;font-size:13px;font-weight:bold;">${escapeHtml(subject)}</td>
        </tr>
        <tr>
          <td style="padding:2px 12px 2px 0;color:#666666;font-size:13px;">Classification:</td>
          <td style="padding:2px 0;font-size:13px;">${escapeHtml(intent)} <span style="color:${severityColor};font-weight:bold;">(${confidencePct}%)</span></td>
        </tr>
        <tr>
          <td style="padding:2px 12px 2px 0;color:#666666;font-size:13px;">Reason:</td>
          <td style="padding:2px 0;font-size:13px;">${escapeHtml(reason)}</td>
        </tr>
      </table>
    </td>
  </tr>
</table>`;

  // Entities block
  const entitiesBlock = entityPairs.length > 0
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;border:1px solid #e0e0e0;border-radius:4px;margin-bottom:16px;">
  <tr>
    <td style="padding:12px 16px;font-family:Arial,Helvetica,sans-serif;">
      <p style="margin:0 0 8px 0;font-weight:bold;font-size:13px;color:#666666;text-transform:uppercase;letter-spacing:0.5px;">Extracted Entities</p>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0">${entityHtmlRows}</table>
    </td>
  </tr>
</table>`
    : '';

  // Thread context timeline
  let threadBlock = '';
  if (threadContext) {
    const threadLines = threadContext.split('\n').filter(l => l.trim());
    let timelineHtml = '';
    for (const line of threadLines) {
      timelineHtml += `<tr>
        <td style="padding:6px 0;border-left:2px solid #e0e0e0;padding-left:12px;font-size:13px;color:#333333;">${escapeHtml(line)}</td>
      </tr>`;
    }
    threadBlock = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin-bottom:16px;">
  <tr>
    <td style="font-family:Arial,Helvetica,sans-serif;">
      <p style="margin:0 0 8px 0;font-weight:bold;font-size:13px;color:#666666;text-transform:uppercase;letter-spacing:0.5px;">Thread Context</p>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;">${timelineHtml}</table>
    </td>
  </tr>
</table>`;
  }

  // Email preview
  const preview = body.slice(0, 500) + (body.length > 500 ? '...' : '');
  const previewBlock = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;border:1px solid #e0e0e0;border-radius:4px;">
  <tr>
    <td style="padding:12px 16px;font-family:Arial,Helvetica,sans-serif;">
      <p style="margin:0 0 8px 0;font-weight:bold;font-size:13px;color:#666666;text-transform:uppercase;letter-spacing:0.5px;">Original Email Preview</p>
      <p style="margin:0;font-size:13px;color:#555555;white-space:pre-wrap;">${escapeHtml(preview)}</p>
    </td>
  </tr>
</table>`;

  const html = `${summaryBox}${entitiesBlock}${threadBlock}${previewBlock}`;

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
