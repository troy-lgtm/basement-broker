import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import { getSetting } from '@/lib/db/settings';
import { getValidAccessToken, getProviderImapConfig, type EmailProvider } from '@/lib/email/oauth';
import { insertEmail, getEmailByMessageId } from '@/lib/db/emails';
import { resolveThreadRoot } from '@/lib/email/threading';
import { storeAttachment } from '@/lib/email/attachments';

let client: ImapFlow | null = null;
let running = false;
let reconnectTimeout: NodeJS.Timeout | null = null;

function shouldSkipEmail(headers: string, envelope: { from?: Array<{ address?: string }> }): boolean {
  const h = headers.toLowerCase();
  if (h.includes('auto-submitted:') && !h.includes('auto-submitted: no')) return true;
  if (h.includes('x-auto-response-suppress:')) return true;
  if (h.includes('x-autoreply:')) return true;
  if (h.includes('x-autorespond:')) return true;
  if (h.includes('x-failed-recipients:')) return true;
  if (h.includes('list-unsubscribe:')) return true;
  if (h.includes('precedence: bulk')) return true;
  if (h.includes('precedence: list')) return true;
  const from = envelope.from?.[0]?.address?.toLowerCase() || '';
  if (from.includes('mailer-daemon') || from.includes('postmaster@') || from.startsWith('noreply@') || from.startsWith('no-reply@')) return true;
  return false;
}

function stripHtmlTags(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<\/tr>/gi, '\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function startEmailListener(): Promise<void> {
  if (running) {
    console.log('[email-listener] Already running');
    return;
  }

  const provider = (getSetting('email_provider') || 'imap') as EmailProvider | '';

  // Resolve connection config
  let host: string;
  let port: number;
  let user: string;
  let authConfig: { user: string; pass: string } | { user: string; accessToken: string };

  if (provider === 'gmail' || provider === 'outlook') {
    const cfg = getProviderImapConfig(provider as EmailProvider);
    host = cfg.host;
    port = cfg.port;
    user = getSetting(provider === 'gmail' ? 'gmail_email' : 'outlook_email') || '';

    if (!user) {
      console.log(`[email-listener] ${provider} not configured (missing email)`);
      return;
    }

    // Refresh / get a valid access token
    const accessToken = await getValidAccessToken(provider as EmailProvider);
    if (!accessToken) {
      console.log(`[email-listener] ${provider} OAuth token unavailable — re-authorize in Settings`);
      return;
    }

    authConfig = { user, accessToken };
  } else {
    // Classic IMAP with password
    host = getSetting('imap_host') || '';
    port = parseInt(getSetting('imap_port') || '993');
    user = getSetting('imap_user') || '';
    const pass = getSetting('imap_pass') || '';

    if (!host || !user || !pass) {
      console.log('[email-listener] IMAP not configured (missing host/user/pass)');
      return;
    }

    authConfig = { user, pass };
  }

  running = true;
  console.log(`[email-listener] Connecting to ${host}:${port} (${provider || 'imap'})`);

  try {
    client = new ImapFlow({
      host,
      port,
      secure: true,
      auth: authConfig,
      logger: false,
    });

    client.on('error', (err: Error) => {
      console.error('[email-listener] Connection error:', err.message);
      scheduleReconnect(1);
    });

    client.on('close', () => {
      console.log('[email-listener] Connection closed');
      if (running) {
        scheduleReconnect(1);
      }
    });

    await client.connect();
    console.log('[email-listener] Connected');

    await pollInbox();
  } catch (error) {
    console.error('[email-listener] Failed to connect:', (error as Error).message);
    scheduleReconnect(1);
  }
}

export async function stopEmailListener(): Promise<void> {
  running = false;
  if (reconnectTimeout) {
    clearTimeout(reconnectTimeout);
    reconnectTimeout = null;
  }
  if (client) {
    try {
      await client.logout();
    } catch {
      // Ignore logout errors
    }
    client = null;
  }
  console.log('[email-listener] Stopped');
}

async function pollInbox(): Promise<void> {
  while (client && running) {
    try {
      const lock = await client.getMailboxLock('INBOX');

      try {
        // Fetch unseen messages since cutoff date
        const cutoffSetting = getSetting('email_sync_start_date');
        const cutoff = cutoffSetting ? new Date(cutoffSetting) : new Date();

        const messages = client.fetch(
          { seen: false, since: cutoff },
          { envelope: true, bodyStructure: true, uid: true, headers: ['references'] }
        );

        for await (const msg of messages) {
          await processMessage(msg);
        }
      } finally {
        lock.release();
      }

      // Enter IDLE to wait for new messages
      if (running && client) {
        console.log('[email-listener] Entering IDLE mode');
        try {
          await client.idle();
        } catch {
          // IDLE interrupted, check for new messages
        }
      }
    } catch (error) {
      console.error('[email-listener] Poll error:', (error as Error).message);
      if (running) {
        scheduleReconnect(1);
      }
      return; // Exit loop, reconnect will restart pollInbox
    }
  }
}

interface BodyStructureNode {
  part?: string;
  type?: string;
  subtype?: string;
  encoding?: string;
  size?: number;
  disposition?: string;
  dispositionParameters?: { filename?: string; [key: string]: unknown };
  parameters?: { name?: string; [key: string]: unknown };
  childNodes?: BodyStructureNode[];
}

function walkBodyStructure(
  node: BodyStructureNode,
  textParts: { part: string; type: string }[],
  attachmentParts: { part: string; filename: string; contentType: string; size: number }[]
): void {
  if (node.childNodes && node.childNodes.length > 0) {
    for (const child of node.childNodes) {
      walkBodyStructure(child, textParts, attachmentParts);
    }
    return;
  }

  const contentType = `${node.type || ''}/${node.subtype || ''}`.toLowerCase();
  const partNumber = node.part || '1';
  const disposition = (node.disposition || '').toLowerCase();
  const filename = node.dispositionParameters?.filename
    || node.parameters?.name
    || null;

  // If it has an attachment disposition or a filename, treat as attachment
  if (disposition === 'attachment' || (filename && disposition !== 'inline')) {
    attachmentParts.push({
      part: partNumber,
      filename: filename || 'unnamed',
      contentType,
      size: node.size || 0,
    });
    return;
  }

  // Collect text parts
  if (contentType === 'text/plain' || contentType === 'text/html') {
    textParts.push({ part: partNumber, type: contentType });
  }
}

async function processMessage(msg: {
  seq?: number;
  uid?: number;
  envelope?: {
    messageId?: string;
    inReplyTo?: string;
    from?: Array<{ address?: string; name?: string }>;
    to?: Array<{ address?: string; name?: string }>;
    cc?: Array<{ address?: string; name?: string }>;
    replyTo?: Array<{ address?: string; name?: string }>;
    subject?: string;
    date?: Date;
  };
  bodyStructure?: BodyStructureNode;
  headers?: Buffer;
  source?: Buffer;
}): Promise<void> {
  const envelope = msg.envelope;
  if (!envelope?.messageId) return;

  // Dedup check
  const existing = getEmailByMessageId(envelope.messageId);
  if (existing) return;

  if (msg.headers && shouldSkipEmail(msg.headers.toString('utf-8'), envelope)) {
    console.log(`[email-listener] Skipping auto-reply/bounce from ${envelope.from?.[0]?.address}: ${envelope.subject}`);
    return;
  }

  const fromAddr = envelope.from?.[0]?.address || 'unknown';
  const toAddr = envelope.to?.[0]?.address || 'unknown';

  // Extract References header from raw header buffer
  let referencesHeader: string | null = null;
  if (msg.headers) {
    const headerText = msg.headers.toString('utf-8');
    const refMatch = headerText.match(/^References:\s*(.+?)(?:\r?\n(?!\s)|$)/im);
    if (refMatch) {
      referencesHeader = refMatch[1].replace(/\s+/g, ' ').trim();
    }
  }

  const threadRootId = resolveThreadRoot(
    envelope.messageId,
    envelope.inReplyTo || null,
    referencesHeader
  );

  let bodyText = '';
  let bodyHtml: string | null = null;
  let hasAttachments = false;
  const attachmentsToStore: { filename: string; contentType: string; data: Buffer }[] = [];

  // Try bodyStructure-based extraction first
  if (msg.bodyStructure && client) {
    try {
      const textParts: { part: string; type: string }[] = [];
      const attachmentParts: { part: string; filename: string; contentType: string; size: number }[] = [];
      walkBodyStructure(msg.bodyStructure, textParts, attachmentParts);

      const seqStr = String(msg.seq);

      // Download text parts
      for (const tp of textParts) {
        try {
          const { content } = await client.download(seqStr, tp.part);
          const chunks: Buffer[] = [];
          for await (const chunk of content) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          const text = Buffer.concat(chunks).toString('utf-8');

          if (tp.type === 'text/plain') {
            bodyText = text.slice(0, 50000);
          } else if (tp.type === 'text/html') {
            bodyHtml = text.slice(0, 100000);
          }
        } catch (partErr) {
          console.error(`[email-listener] Failed to download part ${tp.part}:`, (partErr as Error).message);
        }
      }

      // Download attachments
      for (const ap of attachmentParts) {
        hasAttachments = true;
        try {
          const { content } = await client.download(seqStr, ap.part);
          const chunks: Buffer[] = [];
          for await (const chunk of content) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          const data = Buffer.concat(chunks);
          attachmentsToStore.push({
            filename: ap.filename,
            contentType: ap.contentType,
            data,
          });
        } catch (attachErr) {
          console.error(`[email-listener] Failed to download attachment ${ap.filename}:`, (attachErr as Error).message);
        }
      }
    } catch (structErr) {
      console.error('[email-listener] bodyStructure processing failed, falling back to simpleParser:', (structErr as Error).message);
      // Fall through to simpleParser fallback below
      bodyText = '';
      bodyHtml = null;
    }
  }

  // Fallback: use simpleParser if bodyStructure didn't yield text
  if (!bodyText && !bodyHtml && msg.source) {
    try {
      const parsed = await simpleParser(msg.source);
      bodyText = (parsed.text || '').slice(0, 50000);
      bodyHtml = parsed.html ? parsed.html.slice(0, 100000) : null;

      if (parsed.attachments && parsed.attachments.length > 0) {
        hasAttachments = true;
        for (const att of parsed.attachments) {
          attachmentsToStore.push({
            filename: att.filename || 'unnamed',
            contentType: att.contentType || 'application/octet-stream',
            data: att.content,
          });
        }
      }

      // Extract references from parsed headers if not already set
      if (!referencesHeader && parsed.references) {
        if (Array.isArray(parsed.references)) {
          referencesHeader = parsed.references.join(' ');
        } else {
          referencesHeader = parsed.references;
        }
      }
    } catch (parseErr) {
      console.error('[email-listener] simpleParser fallback failed:', (parseErr as Error).message);
    }
  }

  // HTML-to-text fallback
  if (!bodyText && bodyHtml) {
    bodyText = stripHtmlTags(bodyHtml).slice(0, 50000);
  }

  // Extract CC and Reply-To
  const ccAddrs = (envelope.cc || []).map((a: { address?: string }) => a.address).filter(Boolean).join(', ');
  const replyTo = (envelope as { replyTo?: Array<{ address?: string }> }).replyTo?.[0]?.address || null;

  try {
    const emailId = insertEmail({
      message_id: envelope.messageId,
      thread_id: envelope.inReplyTo || null,
      thread_root_id: threadRootId,
      references_header: referencesHeader,
      has_attachments: hasAttachments ? 1 : 0,
      direction: 'inbound',
      from_address: fromAddr,
      to_address: toAddr,
      subject: envelope.subject || '(no subject)',
      body_text: bodyText,
      body_html: bodyHtml,
      received_at: envelope.date?.toISOString() || new Date().toISOString(),
      cc_addresses: ccAddrs || null,
      reply_to_address: replyTo,
    });

    // Store attachments
    for (const att of attachmentsToStore) {
      try {
        await storeAttachment(emailId, att.filename, att.contentType, att.data);
      } catch (storeErr) {
        console.error(`[email-listener] Failed to store attachment ${att.filename}:`, (storeErr as Error).message);
      }
    }

    // Mark message as seen after successful processing
    if (client && msg.uid) {
      try {
        await client.messageFlagsAdd({ uid: msg.uid }, ['\\Seen'], { uid: true });
      } catch { /* best-effort */ }
    }

    console.log(`[email-listener] New email from ${fromAddr}: ${envelope.subject}${hasAttachments ? ' (with attachments)' : ''}`);
  } catch (error) {
    console.error('[email-listener] Failed to store email:', (error as Error).message);
  }
}

function scheduleReconnect(attempt: number): void {
  if (!running) return;

  const delay = Math.min(1000 * Math.pow(2, attempt - 1), 300000); // Max 5 minutes
  console.log(`[email-listener] Reconnecting in ${delay / 1000}s (attempt ${attempt})`);

  if (reconnectTimeout) clearTimeout(reconnectTimeout);

  reconnectTimeout = setTimeout(async () => {
    reconnectTimeout = null;
    if (!running) return;

    // Clean up old client
    if (client) {
      try { await client.logout(); } catch { /* ignore */ }
      client = null;
    }

    try {
      const host = getSetting('imap_host');
      const port = getSetting('imap_port');
      const user = getSetting('imap_user');
      const pass = getSetting('imap_pass');

      if (!host || !user || !pass) return;

      client = new ImapFlow({
        host,
        port: parseInt(port || '993'),
        secure: true,
        auth: { user, pass },
        logger: false,
      });

      client.on('error', (err: Error) => {
        console.error('[email-listener] Connection error:', err.message);
        scheduleReconnect(attempt + 1);
      });

      client.on('close', () => {
        if (running) scheduleReconnect(attempt + 1);
      });

      await client.connect();
      console.log('[email-listener] Reconnected');
      await pollInbox();
    } catch (error) {
      console.error('[email-listener] Reconnect failed:', (error as Error).message);
      scheduleReconnect(attempt + 1);
    }
  }, delay);
}
