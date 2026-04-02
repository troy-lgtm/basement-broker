import { getAllSettings } from '@/lib/db/settings';

interface NotificationPayload {
  subject: string;
  body: string;
}

export async function sendNotification(payload: NotificationPayload): Promise<void> {
  const settings = getAllSettings();

  const promises: Promise<void>[] = [];

  if (settings.notification_email && settings.notification_email.length > 0) {
    promises.push(sendEmail(payload, settings));
  }

  if (settings.slack_webhook_url && settings.slack_webhook_url.length > 0) {
    promises.push(sendSlack(payload, settings.slack_webhook_url));
  }

  await Promise.allSettled(promises);
}

async function sendEmail(
  payload: NotificationPayload,
  settings: Record<string, string>
): Promise<void> {
  try {
    const nodemailer = await import('nodemailer');

    const transporter = nodemailer.createTransport({
      host: settings.smtp_host || 'smtp.gmail.com',
      port: parseInt(settings.smtp_port || '587'),
      secure: false,
      auth: {
        user: settings.smtp_user,
        pass: settings.smtp_pass,
      },
    });

    await transporter.sendMail({
      from: settings.smtp_user || 'freight-agent@localhost',
      to: settings.notification_email,
      subject: payload.subject,
      text: payload.body,
    });

    console.log(`[notify] Email sent to ${settings.notification_email}`);
  } catch (error) {
    console.error('[notify] Email failed:', error);
  }
}

async function sendSlack(
  payload: NotificationPayload,
  webhookUrl: string
): Promise<void> {
  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: `*${payload.subject}*\n\n${payload.body}`,
      }),
    });

    if (!response.ok) {
      throw new Error(`Slack webhook returned ${response.status}`);
    }

    console.log('[notify] Slack notification sent');
  } catch (error) {
    console.error('[notify] Slack failed:', error);
  }
}
