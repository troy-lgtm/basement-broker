import type { ExtractedEntities } from '@/types';

interface DocumentResponse {
  text: string;
  html: string;
}

export function generateDocumentResponse(
  entities: ExtractedEntities,
  attachmentsAvailable: boolean = false
): DocumentResponse {
  const pro = entities.proNumber || '[reference number]';
  const docTypes = entities.documentTypes;

  const docStatusText = attachmentsAvailable
    ? 'Please find the requested documents attached to this email.'
    : "I'm locating the requested documents and will send them shortly.";

  // Build doc types list for plain text
  let docListText = '';
  if (docTypes && docTypes.length > 0) {
    docListText = `\nRequested: ${docTypes.join(', ')}\n`;
  }

  const text = `Thank you for your document request regarding shipment ${pro}.
${docListText}
${docStatusText}

If you need any of the following, please let me know:
- Bill of Lading (BOL)
- Proof of Delivery (POD)
- Rate Confirmation
- Invoice
- Carrier Certificate of Insurance

Best regards`;

  // Build doc types HTML
  let docListHtml = '';
  if (docTypes && docTypes.length > 0) {
    const items = docTypes.map(d => `<li style="margin-bottom:4px;">${escapeHtml(d)}</li>`).join('');
    docListHtml = `<p style="margin:0 0 8px 0;">Requested documents:</p>
<ul style="margin:0 0 16px 0;padding-left:24px;">${items}</ul>`;
  }

  const statusColor = attachmentsAvailable ? '#4caf50' : '#ff9800';
  const statusIcon = attachmentsAvailable ? 'Attached' : 'Pending';

  const html = `<p style="margin:0 0 16px 0;">Thank you for your document request regarding shipment <strong>${escapeHtml(pro)}</strong>.</p>
${docListHtml}<p style="margin:0 0 16px 0;">
  <span style="display:inline-block;padding:4px 10px;border-radius:3px;background-color:${statusColor};color:#ffffff;font-size:12px;font-weight:bold;letter-spacing:0.5px;">${statusIcon}</span>
  &nbsp;${escapeHtml(docStatusText)}
</p>
<p style="margin:0 0 8px 0;color:#666666;font-size:13px;">Other available documents:</p>
<ul style="margin:0;padding-left:24px;color:#666666;font-size:13px;">
  <li style="margin-bottom:4px;">Bill of Lading (BOL)</li>
  <li style="margin-bottom:4px;">Proof of Delivery (POD)</li>
  <li style="margin-bottom:4px;">Rate Confirmation</li>
  <li style="margin-bottom:4px;">Invoice</li>
  <li style="margin-bottom:4px;">Carrier Certificate of Insurance</li>
</ul>`;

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
