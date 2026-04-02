import { NextRequest, NextResponse } from 'next/server';
import { getAttachmentById } from '@/lib/email/attachments';
import { readFileSync } from 'fs';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const attachmentId = parseInt(id);

    const attachment = getAttachmentById(attachmentId);
    if (!attachment) {
      return NextResponse.json({ error: 'Attachment not found' }, { status: 404 });
    }

    let data: Buffer;
    try {
      data = readFileSync(attachment.storage_path);
    } catch {
      return NextResponse.json(
        { error: 'Attachment file not found on disk' },
        { status: 404 }
      );
    }

    return new NextResponse(data as unknown as BodyInit, {
      headers: {
        'Content-Type': attachment.content_type || 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${attachment.filename}"`,
        'Content-Length': String(data.length),
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to download attachment: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
