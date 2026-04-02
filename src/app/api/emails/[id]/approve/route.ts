import { NextRequest, NextResponse } from 'next/server';
import { getEmailById, approveEmail, updateEmailDraft } from '@/lib/db/emails';
import { sendApprovedEmail } from '@/lib/email/sender';
import { insertFeedback } from '@/lib/db/feedback';
import { recordApprovalTime, recordEditRate } from '@/lib/email/metrics';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const emailId = parseInt(id);
    const body = await req.json();

    const email = getEmailById(emailId);
    if (!email) {
      return NextResponse.json({ error: 'Email not found' }, { status: 404 });
    }

    if (!email.draft_response) {
      return NextResponse.json(
        { error: 'No draft response to approve' },
        { status: 400 }
      );
    }

    if (email.status === 'sent') {
      return NextResponse.json(
        { error: 'Email already sent' },
        { status: 400 }
      );
    }

    const approvedBy = body.approved_by || 'user';
    const editedDraft = body.edited_draft as string | undefined;
    const correctedIntent = body.corrected_intent as string | undefined;
    const originalClassification = email.classification ? JSON.parse(email.classification) : null;

    // If the draft was edited, capture feedback and update the draft
    if (editedDraft && editedDraft !== email.draft_response) {
      updateEmailDraft(emailId, editedDraft);
      insertFeedback({
        email_id: emailId,
        original_intent: originalClassification?.intents?.[0]?.intent || originalClassification?.intent || null,
        original_draft: email.draft_response,
        edited_draft: editedDraft,
        feedback_type: 'edit',
      });
    }

    // If the intent was corrected, capture that too
    if (correctedIntent) {
      insertFeedback({
        email_id: emailId,
        original_intent: originalClassification?.intents?.[0]?.intent || originalClassification?.intent || null,
        corrected_intent: correctedIntent,
        feedback_type: 'intent_correction',
      });
    }

    // If no edits/corrections, record as clean approval
    if (!editedDraft && !correctedIntent) {
      insertFeedback({
        email_id: emailId,
        original_intent: originalClassification?.intents?.[0]?.intent || originalClassification?.intent || null,
        feedback_type: 'approval',
      });
    }

    // Approve the draft
    approveEmail(emailId, approvedBy);

    // Send the email
    await sendApprovedEmail(emailId);

    // Record metrics
    recordApprovalTime(emailId);
    recordEditRate();

    const updated = getEmailById(emailId);
    return NextResponse.json({
      ...updated,
      classification: updated?.classification ? JSON.parse(updated.classification) : null,
      message: 'Email approved and sent',
    });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to approve/send email: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
