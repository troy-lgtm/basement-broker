import { getAllSettings } from '@/lib/db/settings';
import { getSignatureFromSettings, wrapInHtmlTemplate } from './templates/html-base';

function buildTransport(settings: Record<string, string>) {
  if (!settings.smtp_user || !settings.smtp_pass) {
    throw new Error('SMTP not configured. Set smtp_host, smtp_user, smtp_pass in settings.');
  }
  return {
    host: settings.smtp_host || 'smtp.gmail.com',
    port: parseInt(settings.smtp_port || '587'),
    secure: false,
    auth: {
      user: settings.smtp_user,
      pass: settings.smtp_pass,
    },
  };
}

function buildFromAddress(settings: Record<string, string>): string {
  const signature = getSignatureFromSettings();
  const displayName = signature.name || signature.company || '';
  return displayName
    ? `"${displayName}" <${settings.smtp_user}>`
    : settings.smtp_user;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function extractFirstName(emailOrName: string): string {
  // Try "First Last <email>" pattern
  const angleMatch = emailOrName.match(/^([^<]+)</);
  if (angleMatch) {
    const parts = angleMatch[1].trim().split(/\s+/);
    return parts[0] || 'there';
  }
  // Bare email — use local part before @
  const atIndex = emailOrName.indexOf('@');
  if (atIndex > 0) {
    return emailOrName.substring(0, atIndex).split(/[._-]/)[0] || 'there';
  }
  return emailOrName || 'there';
}

export async function sendAcknowledgment(params: {
  to: string;
  subject: string;
  originalSubject: string;
  originCity?: string;
  destCity?: string;
  equipmentType?: string;
  pickupDate?: string;
  messageId?: string;
  referencesHeader?: string;
}): Promise<void> {
  const settings = getAllSettings();
  const transportConfig = buildTransport(settings);
  const nodemailer = await import('nodemailer');
  const transporter = nodemailer.createTransport(transportConfig);

  const signature = getSignatureFromSettings();
  const fromAddress = buildFromAddress(settings);

  const firstName = extractFirstName(params.to);
  const routeLine = params.originCity && params.destCity
    ? `${params.originCity} → ${params.destCity}`
    : params.originCity || params.destCity || 'your shipment';
  const equipLine = params.equipmentType ? ` (${params.equipmentType}` : '';
  const pickupLine = params.pickupDate ? `, pickup ${params.pickupDate}` : '';
  // Only close the paren if equipLine opened one (pickupLine alone must not produce a dangling ')')
  const closeParen = params.equipmentType ? ')' : '';
  const loadDetail = `${routeLine}${equipLine}${pickupLine}${closeParen}`;

  const textBody = `Hi ${firstName},

Thanks for reaching out. I've received your rate request for ${loadDetail} and I'm pulling carrier pricing right now. I'll have a quote for you within 30 minutes.

${signature.name ? signature.name + '\n' : ''}${signature.company ? signature.company + '\n' : ''}${signature.phone ? signature.phone + '\n' : ''}${signature.email ? signature.email : ''}`.trim();

  const htmlBody = `<p>Hi ${escapeHtml(firstName)},</p>
<p>Thanks for reaching out. I've received your rate request for <strong>${escapeHtml(loadDetail)}</strong> and I'm pulling carrier pricing right now. I'll have a quote for you within 30 minutes.</p>`;

  const replySubject = params.subject.startsWith('Re:')
    ? params.subject
    : `Re: ${params.subject}`;

  const mailOptions: Record<string, unknown> = {
    from: fromAddress,
    to: params.to,
    subject: replySubject,
    text: textBody,
    html: wrapInHtmlTemplate(htmlBody, signature),
  };

  if (params.messageId) {
    mailOptions.inReplyTo = params.messageId;
    const refs: string[] = [];
    if (params.referencesHeader) {
      refs.push(...params.referencesHeader.split(/\s+/).filter(Boolean));
    }
    if (!refs.includes(params.messageId)) refs.push(params.messageId);
    mailOptions.references = refs.join(' ');
  }

  await transporter.sendMail(mailOptions);
  console.log(`[blast-sender] Acknowledgment sent to ${params.to}`);
}

export async function sendCarrierBlastEmail(params: {
  to: string;
  carrierName: string;
  contactName?: string | null;
  blastId: number;
  originCity?: string;
  originZip?: string;
  destCity?: string;
  destZip?: string;
  equipmentType: string;
  weightLbs?: number | null;
  pickupDate?: string;
  deliveryDate?: string;
  commodity?: string;
  specialInstructions?: string;
  brokerEmail: string;
  brokerName: string;
}): Promise<void> {
  const settings = getAllSettings();
  const transportConfig = buildTransport(settings);
  const nodemailer = await import('nodemailer');
  const transporter = nodemailer.createTransport(transportConfig);

  const signature = getSignatureFromSettings();
  const fromAddress = buildFromAddress(settings);

  const greeting = params.contactName ? params.contactName.split(/\s+/)[0] : 'there';
  const origin = [params.originCity, params.originZip].filter(Boolean).join(' ') || 'TBD';
  const dest = [params.destCity, params.destZip].filter(Boolean).join(' ') || 'TBD';
  const weight = params.weightLbs ? `${params.weightLbs.toLocaleString()} lbs` : 'TBD';
  const pickup = params.pickupDate || 'TBD';
  const delivery = params.deliveryDate || 'TBD';
  const commodity = params.commodity || 'General freight';

  const subject = `Rate Request: ${origin} → ${dest} | ${params.equipmentType} | Blast #${params.blastId}`;

  const textBody = `Hi ${greeting},

I have a load available and wanted to check your availability and pricing:

Route: ${origin} → ${dest}
Equipment: ${params.equipmentType}
Weight: ${weight}
Pickup: ${pickup}
Delivery: ${delivery}
Commodity: ${commodity}${params.specialInstructions ? '\nSpecial Instructions: ' + params.specialInstructions : ''}

Please reply with your rate and availability at your earliest convenience.

${signature.name ? signature.name + '\n' : ''}${signature.company ? signature.company + '\n' : ''}${signature.phone ? signature.phone + '\n' : ''}${signature.email ? signature.email : ''}`.trim();

  const htmlBody = `<p>Hi ${escapeHtml(greeting)},</p>
<p>I have a load available and wanted to check your availability and pricing:</p>
<table cellpadding="4" cellspacing="0" border="0" style="border-collapse:collapse;font-size:14px;">
  <tr><td style="color:#666;padding-right:16px;">Route</td><td><strong>${escapeHtml(origin)} → ${escapeHtml(dest)}</strong></td></tr>
  <tr><td style="color:#666;">Equipment</td><td>${escapeHtml(params.equipmentType)}</td></tr>
  <tr><td style="color:#666;">Weight</td><td>${escapeHtml(weight)}</td></tr>
  <tr><td style="color:#666;">Pickup</td><td>${escapeHtml(pickup)}</td></tr>
  <tr><td style="color:#666;">Delivery</td><td>${escapeHtml(delivery)}</td></tr>
  <tr><td style="color:#666;">Commodity</td><td>${escapeHtml(commodity)}</td></tr>
  ${params.specialInstructions ? `<tr><td style="color:#666;">Special Instructions</td><td>${escapeHtml(params.specialInstructions)}</td></tr>` : ''}
</table>
<p>Please reply with your rate and availability at your earliest convenience.</p>`;

  await transporter.sendMail({
    from: fromAddress,
    to: params.to,
    replyTo: params.brokerEmail,
    subject,
    text: textBody,
    html: wrapInHtmlTemplate(htmlBody, signature),
  });

  console.log(`[blast-sender] Carrier blast email sent to ${params.to} (${params.carrierName}) for blast #${params.blastId}`);
}

export async function sendCarrierFollowUp(params: {
  to: string;
  carrierName: string;
  contactName?: string | null;
  blastId: number;
  originCity?: string;
  destCity?: string;
  equipmentType: string;
  pickupDate?: string;
  brokerEmail: string;
  brokerName: string;
}): Promise<void> {
  const settings = getAllSettings();
  const transportConfig = buildTransport(settings);
  const nodemailer = await import('nodemailer');
  const transporter = nodemailer.createTransport(transportConfig);

  const signature = getSignatureFromSettings();
  const fromAddress = buildFromAddress(settings);

  const greeting = params.contactName ? params.contactName.split(/\s+/)[0] : 'there';
  const origin = params.originCity || 'TBD';
  const dest = params.destCity || 'TBD';
  const pickup = params.pickupDate || 'TBD';

  const subject = `Follow-up: ${origin} → ${dest} | ${params.equipmentType}`;

  const textBody = `Hi ${greeting},

Just following up on the load I sent earlier: ${origin} → ${dest}, pickup ${pickup}. Are you available and if so what's your rate?

Thanks,
${signature.name || params.brokerName}`.trim();

  const htmlBody = `<p>Hi ${escapeHtml(greeting)},</p>
<p>Just following up on the load I sent earlier: <strong>${escapeHtml(origin)} → ${escapeHtml(dest)}</strong>, pickup ${escapeHtml(pickup)}. Are you available and if so what's your rate?</p>
<p>Thanks,<br />${escapeHtml(signature.name || params.brokerName)}</p>`;

  await transporter.sendMail({
    from: fromAddress,
    to: params.to,
    replyTo: params.brokerEmail,
    subject,
    text: textBody,
    html: wrapInHtmlTemplate(htmlBody, signature),
  });

  console.log(`[blast-sender] Carrier follow-up sent to ${params.to} (${params.carrierName}) for blast #${params.blastId}`);
}

export async function sendShipperFollowUp(params: {
  to: string;
  originalSubject: string;
  quoteAmount?: number | null;
  followUpCount: number;
}): Promise<void> {
  const settings = getAllSettings();
  const transportConfig = buildTransport(settings);
  const nodemailer = await import('nodemailer');
  const transporter = nodemailer.createTransport(transportConfig);

  const signature = getSignatureFromSettings();
  const fromAddress = buildFromAddress(settings);

  const firstName = extractFirstName(params.to);
  const quoteRef = params.quoteAmount
    ? ` ($${params.quoteAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`
    : '';

  const subject = `Re: ${params.originalSubject}`;

  const textBody = `Hi ${firstName},

Just following up on the freight quote${quoteRef} we sent for "${params.originalSubject}". Do you have any questions or would you like to move forward? Happy to help.

${signature.name ? signature.name + '\n' : ''}${signature.company ? signature.company + '\n' : ''}${signature.phone ? signature.phone + '\n' : ''}${signature.email ? signature.email : ''}`.trim();

  const htmlBody = `<p>Hi ${escapeHtml(firstName)},</p>
<p>Just following up on the freight quote${escapeHtml(quoteRef)} we sent for <em>${escapeHtml(params.originalSubject)}</em>. Do you have any questions or would you like to move forward? Happy to help.</p>`;

  await transporter.sendMail({
    from: fromAddress,
    to: params.to,
    subject,
    text: textBody,
    html: wrapInHtmlTemplate(htmlBody, signature),
  });

  console.log(`[blast-sender] Shipper follow-up #${params.followUpCount} sent to ${params.to}`);
}
