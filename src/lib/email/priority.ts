import { getCustomerPreference } from '@/lib/db/customers';
import type { EnrichedClassification, PriorityScore } from '@/types';

const URGENT_KEYWORDS = ['urgent', 'asap', 'emergency', 'critical', 'immediately', 'time sensitive'];

export function computePriority(
  classification: EnrichedClassification,
  fromAddress: string,
  subject: string,
  receivedAt: string
): PriorityScore {
  let score = 0;
  const factors: string[] = [];

  // Known customer bonus
  const customer = getCustomerPreference(fromAddress);
  if (customer) {
    score += 20;
    factors.push('known_customer');

    // High-value customer (frequent interactions)
    if (customer.interaction_count > 10) {
      score += 10;
      factors.push('high_value_customer');
    }
  }

  // Intent-based scoring
  const primaryIntent = classification.intents[0];
  if (primaryIntent) {
    if (primaryIntent.intent === 'escalation') {
      score += 30;
      factors.push('escalation_intent');
    } else if (primaryIntent.intent === 'rates') {
      score += 15;
      factors.push('rate_inquiry');
    } else if (primaryIntent.intent === 'tracking') {
      score += 10;
      factors.push('tracking_request');
    }
  }

  // Urgent keywords in subject
  const subjectLower = subject.toLowerCase();
  for (const keyword of URGENT_KEYWORDS) {
    if (subjectLower.includes(keyword)) {
      score += 15;
      factors.push('urgent_keyword');
      break;
    }
  }

  // Complaint severity
  if (classification.entities.complaintSeverity === 'critical') {
    score += 25;
    factors.push('critical_complaint');
  } else if (classification.entities.complaintSeverity === 'high') {
    score += 15;
    factors.push('high_severity_complaint');
  }

  // Email age — older unanswered emails get higher priority (max +20)
  const ageMs = Date.now() - new Date(receivedAt).getTime();
  const ageHours = ageMs / (1000 * 60 * 60);
  if (ageHours > 1) {
    const agePriority = Math.min(20, Math.floor(ageHours * 2));
    score += agePriority;
    factors.push('email_age');
  }

  // Multi-intent emails are more complex, bump priority
  if (classification.intents.length > 1) {
    score += 5;
    factors.push('multi_intent');
  }

  return {
    score: Math.min(100, score),
    factors,
  };
}
