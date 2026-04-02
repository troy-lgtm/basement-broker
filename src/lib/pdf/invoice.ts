import PDFDocument from 'pdfkit';
import type { Load } from '@/types';
import {
  formatCurrency, formatDate, drawHeader, drawFooter,
  drawSectionTitle, drawFieldRow, collectPdfBuffer,
} from './shared';

export async function generateInvoice(
  load: Load,
  settings: Record<string, string>,
  invoiceNumber: string
): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'LETTER', margin: 50 });

  // Header
  let y = drawHeader(doc, settings);

  // Title + invoice number
  doc.fontSize(16).font('Helvetica-Bold').text('INVOICE', 50, y, { align: 'center', width: 512 });
  y += 25;

  // Invoice meta row
  doc.fontSize(10).font('Helvetica');
  const metaLeft = 50;
  const metaRight = 350;

  doc.fillColor('#888888').text('Invoice number', metaLeft, y);
  doc.fillColor('#000000').font('Helvetica-Bold').text(`INV-${invoiceNumber}`, metaLeft, y + 13);

  doc.fillColor('#888888').font('Helvetica').text('Invoice date', metaRight, y);
  doc.fillColor('#000000').font('Helvetica-Bold').text(formatDate(new Date().toISOString()), metaRight, y + 13);
  y += 35;

  doc.fillColor('#888888').font('Helvetica').text('Load reference', metaLeft, y);
  const refParts = [`Load #${load.id}`];
  if (load.pro_number) refParts.push(`PRO: ${load.pro_number}`);
  if (load.bol_number) refParts.push(`BOL: ${load.bol_number}`);
  doc.fillColor('#000000').font('Helvetica-Bold').text(refParts.join('  |  '), metaLeft, y + 13);

  const paymentTerms = settings.invoice_payment_terms || 'Net 30';
  doc.fillColor('#888888').font('Helvetica').text('Payment terms', metaRight, y);
  doc.fillColor('#000000').font('Helvetica-Bold').text(paymentTerms, metaRight, y + 13);
  y += 40;

  // Bill to
  y = drawSectionTitle(doc, 'BILL TO', y);
  y = drawFieldRow(doc, [
    { label: 'Customer', value: load.customer_name },
    { label: 'Company', value: load.shipper_company },
    { label: 'Email', value: load.customer_email },
  ], y);

  // Service details
  y += 5;
  y = drawSectionTitle(doc, 'SERVICE DETAILS', y);
  y = drawFieldRow(doc, [
    { label: 'Origin', value: load.pickup_address },
    { label: 'Destination', value: load.delivery_address },
    { label: 'Equipment', value: load.equipment_type },
  ], y);
  y = drawFieldRow(doc, [
    { label: 'Pickup date', value: formatDate(load.scheduled_pickup) },
    { label: 'Delivery date', value: formatDate(load.scheduled_delivery) },
    { label: 'Commodity', value: load.commodity },
  ], y);

  // Line items table
  y += 10;
  doc.moveTo(50, y).lineTo(562, y).strokeColor('#CCCCCC').lineWidth(0.5).stroke();
  y += 8;

  // Table header
  doc.fontSize(9).font('Helvetica-Bold').fillColor('#666666');
  doc.text('DESCRIPTION', 50, y, { width: 350 });
  doc.text('AMOUNT', 400, y, { width: 162, align: 'right' });
  doc.fillColor('#000000');
  y += 15;
  doc.moveTo(50, y).lineTo(562, y).strokeColor('#EEEEEE').lineWidth(0.5).stroke();
  y += 8;

  // Line item: freight charges
  doc.fontSize(10).font('Helvetica');
  const description = `Freight transportation: ${load.pickup_address || 'Origin'} to ${load.delivery_address || 'Destination'}`;
  doc.text(description, 50, y, { width: 350 });
  doc.font('Helvetica-Bold').text(formatCurrency(load.shipper_rate), 400, y, { width: 162, align: 'right' });
  y += 20;

  // Subtotal / Total
  y += 5;
  doc.moveTo(350, y).lineTo(562, y).strokeColor('#CCCCCC').lineWidth(0.5).stroke();
  y += 10;

  doc.fontSize(10).font('Helvetica').fillColor('#666666');
  doc.text('Subtotal', 350, y, { width: 100 });
  doc.fillColor('#000000').font('Helvetica').text(formatCurrency(load.shipper_rate), 450, y, { width: 112, align: 'right' });
  y += 20;

  doc.fontSize(13).font('Helvetica-Bold');
  doc.text('TOTAL DUE', 350, y, { width: 100 });
  doc.text(formatCurrency(load.shipper_rate), 450, y, { width: 112, align: 'right' });
  y += 30;

  // Payment instructions
  const paymentInstructions = settings.invoice_payment_instructions;
  if (paymentInstructions) {
    y += 10;
    y = drawSectionTitle(doc, 'PAYMENT INSTRUCTIONS', y);
    doc.fontSize(10).font('Helvetica').text(paymentInstructions, 50, y, { width: 512 });
    y += doc.heightOfString(paymentInstructions, { width: 512 }) + 10;
  }

  // Tax ID
  const taxId = settings.company_tax_id;
  if (taxId) {
    y += 5;
    doc.fontSize(9).font('Helvetica').fillColor('#888888').text(`Tax ID: ${taxId}`, 50, y);
    doc.fillColor('#000000');
  }

  // Footer
  drawFooter(doc, 1);

  return collectPdfBuffer(doc);
}
