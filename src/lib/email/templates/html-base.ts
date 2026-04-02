import { getSetting } from '@/lib/db/settings';

export interface EmailSignature {
  name: string;
  company: string;
  phone: string;
  email: string;
  logoUrl?: string;
}

export function getSignatureFromSettings(): EmailSignature {
  return {
    name: getSetting('email_signature_name') || '',
    company: getSetting('email_signature_company') || '',
    phone: getSetting('email_signature_phone') || '',
    email: getSetting('imap_user') || '',
    logoUrl: getSetting('email_signature_logo_url') || undefined,
  };
}

export function wrapInHtmlTemplate(bodyHtml: string, signature: EmailSignature): string {
  const logoBlock = signature.logoUrl
    ? `<img src="${escapeHtml(signature.logoUrl)}" alt="${escapeHtml(signature.company)}" style="max-height:50px;max-width:200px;margin-bottom:12px;" /><br />`
    : '';

  const signatureLines: string[] = [];
  if (signature.name) signatureLines.push(escapeHtml(signature.name));
  if (signature.company) signatureLines.push(escapeHtml(signature.company));
  if (signature.phone) signatureLines.push(escapeHtml(signature.phone));
  if (signature.email) {
    signatureLines.push(
      `<a href="mailto:${escapeHtml(signature.email)}" style="color:#1a73e8;text-decoration:none;">${escapeHtml(signature.email)}</a>`
    );
  }

  const signatureHtml = signatureLines.length > 0
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;border-top:1px solid #e0e0e0;padding-top:16px;">
        <tr><td style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:22px;color:#333333;">
          ${logoBlock}${signatureLines.join('<br />')}
        </td></tr>
      </table>`
    : '';

  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Email</title>
  <!--[if mso]>
  <style type="text/css">
    body, table, td { font-family: Arial, Helvetica, sans-serif !important; }
  </style>
  <![endif]-->
</head>
<body style="margin:0;padding:0;background-color:#f5f5f5;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:24px;color:#333333;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#f5f5f5;">
    <tr>
      <td align="center" style="padding:24px 16px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="600" style="max-width:600px;width:100%;background-color:#ffffff;border-radius:4px;border:1px solid #e0e0e0;">
          <tr>
            <td style="padding:32px 32px 24px 32px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:24px;color:#333333;">
              ${bodyHtml}
              ${signatureHtml}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
