import { NextResponse } from 'next/server';
import { sendNotification } from '@/lib/notifications/notify';

export async function POST() {
  try {
    await sendNotification({
      subject: 'Freight Agent test notification',
      body: 'This is a test notification from your freight agent. If you see this, notifications are configured correctly.',
    });

    return NextResponse.json({ success: true, message: 'Test notification sent' });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
