import PDFDocument from 'pdfkit';

export function formatCurrency(amount: number | null): string {
  if (amount == null) return '$0.00';
  return `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatDate(iso: string | null): string {
  if (!iso) return 'N/A';
  return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

export function drawHeader(
  doc: InstanceType<typeof PDFDocument>,
  settings: Record<string, string>
): number {
  const companyName = settings.email_signature_company || 'Your Company';
  const companyAddress = settings.company_address || '';
  const companyCityStateZip = settings.company_city_state_zip || '';
  const companyPhone = settings.email_signature_phone || '';

  doc.fontSize(18).font('Helvetica-Bold').text(companyName, 50, 50);

  let y = 75;
  doc.fontSize(9).font('Helvetica').fillColor('#666666');
  if (companyAddress) { doc.text(companyAddress, 50, y); y += 13; }
  if (companyCityStateZip) { doc.text(companyCityStateZip, 50, y); y += 13; }
  if (companyPhone) { doc.text(companyPhone, 50, y); y += 13; }

  doc.fillColor('#000000');

  // Horizontal rule
  y += 5;
  doc.moveTo(50, y).lineTo(562, y).strokeColor('#CCCCCC').lineWidth(1).stroke();

  return y + 15;
}

export function drawFooter(
  doc: InstanceType<typeof PDFDocument>,
  pageNum: number
): void {
  const bottom = 750;
  doc.moveTo(50, bottom).lineTo(562, bottom).strokeColor('#CCCCCC').lineWidth(0.5).stroke();
  doc.fontSize(8).font('Helvetica').fillColor('#999999');
  doc.text(`Page ${pageNum}`, 50, bottom + 8, { align: 'left' });
  doc.text(`Generated ${new Date().toLocaleString('en-US')}`, 50, bottom + 8, { align: 'right', width: 512 });
  doc.fillColor('#000000');
}

export function drawSectionTitle(
  doc: InstanceType<typeof PDFDocument>,
  title: string,
  y: number
): number {
  doc.fontSize(11).font('Helvetica-Bold').fillColor('#333333').text(title, 50, y);
  doc.fillColor('#000000');
  return y + 18;
}

export function drawField(
  doc: InstanceType<typeof PDFDocument>,
  label: string,
  value: string | null | undefined,
  x: number,
  y: number,
  width: number = 200
): number {
  doc.fontSize(8).font('Helvetica').fillColor('#888888').text(label, x, y, { width });
  doc.fontSize(10).font('Helvetica').fillColor('#000000').text(value || 'N/A', x, y + 11, { width });
  return y + 28;
}

export function drawFieldRow(
  doc: InstanceType<typeof PDFDocument>,
  fields: Array<{ label: string; value: string | null | undefined }>,
  y: number
): number {
  const colWidth = 512 / fields.length;
  for (let i = 0; i < fields.length; i++) {
    drawField(doc, fields[i].label, fields[i].value, 50 + i * colWidth, y, colWidth - 10);
  }
  return y + 28;
}

export function collectPdfBuffer(doc: InstanceType<typeof PDFDocument>): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}
