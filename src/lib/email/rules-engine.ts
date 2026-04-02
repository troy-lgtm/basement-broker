import { getEmailRules } from '@/lib/db/emails';
import { getDb } from '@/lib/db/index';
import type { EmailMessage, EmailRule, RuleCondition, RuleConditions, RuleMatch, EnrichedClassification } from '@/types';

export function evaluateRules(
  email: EmailMessage,
  classification?: EnrichedClassification
): RuleMatch | null {
  const rules = getEmailRules();

  for (const rule of rules) {
    const conditions = JSON.parse(rule.condition_json) as RuleConditions;

    if (matchesConditions(email, conditions, classification)) {
      // Increment match count
      incrementRuleMatchCount(rule.id);

      return {
        ruleId: rule.id,
        ruleName: rule.name,
        action: rule.action,
        templateId: rule.template_id ?? undefined,
        responseTemplate: rule.response_template ?? undefined,
      };
    }
  }

  return null;
}

export function matchesConditions(
  email: EmailMessage,
  conditions: RuleConditions,
  classification?: EnrichedClassification
): boolean {
  // If "all" conditions specified, ALL must match (AND logic)
  if (conditions.all && conditions.all.length > 0) {
    return conditions.all.every(c => matchesSingleCondition(email, c, classification));
  }

  // If "any" conditions specified, at least ONE must match (OR logic)
  if (conditions.any && conditions.any.length > 0) {
    return conditions.any.some(c => matchesSingleCondition(email, c, classification));
  }

  return false; // No conditions = no match
}

function matchesSingleCondition(
  email: EmailMessage,
  condition: RuleCondition,
  classification?: EnrichedClassification
): boolean {
  let fieldValue: string;

  if (condition.field === 'intent') {
    if (!classification) return false;
    // Check if any intent matches
    fieldValue = classification.intents.map(i => i.intent).join(',');
  } else {
    fieldValue = email[condition.field] || '';
  }

  const testValue = condition.case_sensitive ? condition.value : condition.value.toLowerCase();
  const compareValue = condition.case_sensitive ? fieldValue : fieldValue.toLowerCase();

  switch (condition.operator) {
    case 'contains':
      return compareValue.includes(testValue);
    case 'equals':
      if (condition.field === 'intent') {
        // For intent, check if any intent matches exactly
        return classification?.intents.some(i =>
          (condition.case_sensitive ? i.intent : i.intent.toLowerCase()) === testValue
        ) ?? false;
      }
      return compareValue === testValue;
    case 'starts_with':
      return compareValue.startsWith(testValue);
    case 'ends_with':
      return compareValue.endsWith(testValue);
    case 'matches_regex':
      try {
        const flags = condition.case_sensitive ? '' : 'i';
        return new RegExp(condition.value, flags).test(fieldValue);
      } catch {
        return false;
      }
    default:
      return false;
  }
}

function incrementRuleMatchCount(ruleId: number): void {
  const db = getDb();
  db.prepare(
    "UPDATE email_rules SET match_count = match_count + 1, last_matched_at = datetime('now') WHERE id = ?"
  ).run(ruleId);
}
