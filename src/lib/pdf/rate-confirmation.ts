import PDFDocument from 'pdfkit';
import type { Load } from '@/types';
import {
  formatCurrency, formatDate, drawHeader, drawFooter,
  drawSectionTitle, drawFieldRow, collectPdfBuffer,
} from './shared';

export async function generateRateConfirmation(
  load: Load,
  settings: Record<string, string>
): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'LETTER', margin: 50 });

  // Header
  let y = drawHeader(doc, settings);

  // Title
  doc.fontSize(16).font('Helvetica-Bold').text('RATE CONFIRMATION', 50, y, { align: 'center', width: 512 });
  y += 25;
  doc.fontSize(10).font('Helvetica').fillColor('#666666')
    .text(`Load #${load.id}  |  Date: ${formatDate(new Date().toISOString())}`, 50, y, { align: 'center', width: 512 });
  doc.fillColor('#000000');
  y += 25;

  // Shipper info
  y = drawSectionTitle(doc, 'SHIPPER INFORMATION', y);
  y = drawFieldRow(doc, [
    { label: 'Customer', value: load.customer_name },
    { label: 'Company', value: load.shipper_company },
    { label: 'Email', value: load.customer_email },
  ], y);

  // Carrier info
  y += 5;
  y = drawSectionTitle(doc, 'CARRIER INFORMATION', y);
  y = drawFieldRow(doc, [
    { label: 'Carrier', value: load.carrier_name },
    { label: 'Company', value: load.carrier_company },
    { label: 'MC Number', value: load.carrier_mc_number },
  ], y);
  y = drawFieldRow(doc, [
    { label: 'Contact email', value: load.carrier_contact_email },
  ], y);

  // Load details
  y += 5;
  y = drawSectionTitle(doc, 'LOAD DETAILS', y);
  y = drawFieldRow(doc, [
    { label: 'Equipment', value: load.equipment_type },
    { label: 'Commodity', value: load.commodity },
    { label: 'Weight (lbs)', value: load.weight ? String(load.weight) : null },
  ], y);
  if (load.pallet_count) {
    y = drawFieldRow(doc, [
      { label: 'Pallet count', value: String(load.pallet_count) },
    ], y);
  }

  // Origin / Destination
  y += 5;
  y = drawSectionTitle(doc, 'ORIGIN', y);
  y = drawFieldRow(doc, [
    { label: 'Pickup address', value: load.pickup_address },
    { label: 'Pickup date', value: formatDate(load.scheduled_pickup) },
  ], y);

  y += 5;
  y = drawSectionTitle(doc, 'DESTINATION', y);
  y = drawFieldRow(doc, [
    { label: 'Delivery address', value: load.delivery_address },
    { label: 'Delivery date', value: formatDate(load.scheduled_delivery) },
  ], y);

  // Rate
  y += 10;
  doc.moveTo(50, y).lineTo(562, y).strokeColor('#CCCCCC').lineWidth(0.5).stroke();
  y += 10;
  y = drawSectionTitle(doc, 'AGREED RATE', y);
  doc.fontSize(20).font('Helvetica-Bold').text(formatCurrency(load.carrier_rate), 50, y);
  y += 30;

  // Special instructions
  if (load.special_instructions) {
    y += 5;
    y = drawSectionTitle(doc, 'SPECIAL INSTRUCTIONS', y);
    doc.fontSize(10).font('Helvetica').text(load.special_instructions, 50, y, { width: 512 });
    y += doc.heightOfString(load.special_instructions, { width: 512 }) + 10;
  }

  // PRO / BOL / Load numbers if available
  const refs = [
    load.pro_number ? `PRO: ${load.pro_number}` : null,
    load.bol_number ? `BOL: ${load.bol_number}` : null,
    load.load_number ? `Load: ${load.load_number}` : null,
  ].filter(Boolean);
  if (refs.length > 0) {
    y += 5;
    doc.fontSize(9).font('Helvetica').fillColor('#666666').text(refs.join('  |  '), 50, y);
    doc.fillColor('#000000');
    y += 15;
  }

  // Signature lines
  y += 20;
  doc.moveTo(50, y).lineTo(562, y).strokeColor('#CCCCCC').lineWidth(0.5).stroke();
  y += 15;
  y = drawSectionTitle(doc, 'CARRIER ACCEPTANCE', y);
  y += 5;

  // Signature line
  doc.fontSize(9).font('Helvetica').fillColor('#888888');
  doc.text('Signature:', 50, y);
  doc.moveTo(110, y + 12).lineTo(300, y + 12).strokeColor('#333333').lineWidth(0.5).stroke();

  doc.text('Date:', 320, y);
  doc.moveTo(360, y + 12).lineTo(500, y + 12).strokeColor('#333333').lineWidth(0.5).stroke();
  y += 30;

  doc.text('Print name:', 50, y);
  doc.moveTo(120, y + 12).lineTo(300, y + 12).strokeColor('#333333').lineWidth(0.5).stroke();

  doc.text('Title:', 320, y);
  doc.moveTo(360, y + 12).lineTo(500, y + 12).strokeColor('#333333').lineWidth(0.5).stroke();

  doc.fillColor('#000000');

  // Footer
  drawFooter(doc, 1);

  return collectPdfBuffer(doc);
}
