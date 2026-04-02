import { AgentRunner } from './types';
import { getUnclassifiedEmails, updateEmailClassification, updateEmailDraft, updateEmailStatus, updateEmailPriority } from '@/lib/db/emails';
import { linkEmailToLoad } from '@/lib/email/shipment-linker';
import { classifyEmail } from '@/lib/email/classifier';
import { generateResponse } from '@/lib/email/responder';
import { evaluateRules } from '@/lib/email/rules-engine';
import { recordEmailClassified, recordEmailAutoResponded, recordEmailEscalated } from '@/lib/email/metrics';
import { getSetting } from '@/lib/db/settings';
import type { AgentRunResult, AgentFinding, EnrichedClassification } from '@/types';

export class EmailProcessor extends AgentRunner {
  agentId = 'email_processor' as const;

  async run(): Promise<AgentRunResult> {
    const unclassified = getUnclassifiedEmails();
    const findings: AgentFinding[] = [];
    let draftsGenerated = 0;

    for (const email of unclassified) {
      try {
        // 1. Pre-classification rules check
        const preRule = evaluateRules(email);
        if (preRule) {
          if (preRule.action === 'ignore') {
            updateEmailStatus(email.id, 'ignored');
            findings.push({
              type: 'email_classified',
              lane: email.from_address,
              description: `"${email.subject}" ignored by rule "${preRule.ruleName}"`,
              currentRate: 0,
              severity: 'low',
            });
            continue;
          }
          if (preRule.action === 'escalate') {
            updateEmailStatus(email.id, 'escalated');
            recordEmailEscalated();
            findings.push({
              type: 'email_classified',
              lane: email.from_address,
              description: `"${email.subject}" escalated by rule "${preRule.ruleName}"`,
              currentRate: 0,
              severity: 'high',
            });
            continue;
          }
        }

        // 2. Classify with Claude (or keyword fallback)
        const classification = await classifyEmail(
          email.subject,
          email.body_text,
          email.from_address,
          email.received_at
        );

        // Store classification as JSON (works for both old and new format)
        updateEmailClassification(email.id, classification as unknown as import('@/types').EmailClassification);
        updateEmailPriority(email.id, classification.priority.score);

        // Try to link to an open shipment by PRO/BOL/load number
        try {
          linkEmailToLoad(email, classification);
        } catch (err) {
          console.warn(`[email-processor] Load linking failed for email ${email.id}:`, (err as Error).message);
        }

        const primaryIntent = classification.intents[0];
        const intent = primaryIntent?.intent || 'escalation';
        const confidence = primaryIntent?.confidence || 0;

        recordEmailClassified(confidence);

        // If this is a rate_request (or 'rates' intent acting as RFQ), trigger acknowledgment + carrier blast
        if ((intent === 'rate_request' || intent === 'rates') && confidence >= 0.5) {
          try {
            const { triggerBlastForEmail } = await import('@/lib/agents/carrier-blast-agent');
            await triggerBlastForEmail(email, classification);
          } catch (err) {
            console.warn(`[email-processor] Blast trigger failed for email ${email.id}:`, (err as Error).message);
          }
        }

        // 3. Post-classification rules check
        const postRule = evaluateRules(email, classification);
        if (postRule && postRule.action === 'auto_respond' && getSetting('auto_respond_enabled') === 'true') {
          const draft = await generateResponse(email, intent, confidence, classification.entities);
          updateEmailDraft(email.id, draft.text, draft.html);
          updateEmailStatus(email.id, 'draft_ready');

          // Auto-respond: skip approval
          const { approveEmail } = await import('@/lib/db/emails');
          const { sendApprovedEmail } = await import('@/lib/email/sender');
          approveEmail(email.id, 'auto-rule');
          await sendApprovedEmail(email.id);
          recordEmailAutoResponded();

          findings.push({
            type: 'email_classified',
            lane: email.from_address,
            description: `"${email.subject}" auto-responded by rule "${postRule.ruleName}" (${intent})`,
            currentRate: 0,
            severity: 'low',
          });
          draftsGenerated++;
          continue;
        }

        // 4. Generate draft response
        const draft = await generateResponse(email, intent, confidence, classification.entities);
        updateEmailDraft(email.id, draft.text, draft.html);

        // 5. Set status
        const threshold = parseFloat(getSetting('escalation_confidence_threshold') || '0.4');
        const newStatus = intent === 'escalation' || confidence < threshold
          ? 'escalated' as const
          : 'draft_ready' as const;
        updateEmailStatus(email.id, newStatus);

        if (newStatus === 'escalated') recordEmailEscalated();
        draftsGenerated++;

        findings.push({
          type: 'email_classified',
          lane: email.from_address,
          description: `"${email.subject}" → ${intent} (${(confidence * 100).toFixed(0)}%)${classification.intents.length > 1 ? ` +${classification.intents.length - 1} more` : ''}`,
          currentRate: 0,
          severity: intent === 'escalation' ? 'high' : 'low',
        });
      } catch (error) {
        console.error(`[email-processor] Failed to process email ${email.id}:`, (error as Error).message);
        findings.push({
          type: 'email_classified',
          lane: email.from_address,
          description: `Failed: ${(error as Error).message}`,
          currentRate: 0,
          severity: 'high',
        });
      }
    }

    return {
      agentId: this.agentId,
      status: 'completed',
      summary: unclassified.length > 0
        ? `Processed ${unclassified.length} email(s), generated ${draftsGenerated} draft(s).`
        : 'No new emails to process.',
      findings,
      lanesChecked: unclassified.length,
      quotesFetched: draftsGenerated,
      savingsFound: 0,
      duration: 0,
    };
  }
}
