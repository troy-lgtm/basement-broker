import { NextResponse } from 'next/server';
import { getSetting } from '@/lib/db/settings';

export async function POST() {
  const host = getSetting('imap_host');
  const port = parseInt(getSetting('imap_port') || '993');
  const user = getSetting('imap_user');
  const pass = getSetting('imap_pass');

  if (!host || !user || !pass) {
    return NextResponse.json(
      { success: false, error: 'IMAP host, user, and password are required' },
      { status: 400 }
    );
  }

  try {
    const { ImapFlow } = await import('imapflow');

    const client = new ImapFlow({
      host,
      port,
      secure: port === 993,
      auth: { user, pass },
      logger: false,
    });

    await client.connect();
    const mailbox = await client.getMailboxLock('INBOX');
    const status = await client.status('INBOX', { messages: true, unseen: true });
    mailbox.release();
    await client.logout();

    return NextResponse.json({
      success: true,
      message: `Connected to ${host}`,
      inbox: {
        messages: status.messages ?? 0,
        unseen: status.unseen ?? 0,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: `Connection failed: ${(error as Error).message}` },
      { status: 400 }
    );
  }
}
