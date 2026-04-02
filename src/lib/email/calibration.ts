import { getIntentAccuracy } from '@/lib/db/feedback';
import type { EmailIntent } from '@/types';

// Default calibration: assume 80% accuracy until we have data
const DEFAULT_ACCURACY = 0.8;
const MIN_SAMPLES = 5; // Need at least this many samples to trust calibration

export function getCalibratedConfidence(
  rawConfidence: number,
  intent: EmailIntent
): number {
  const stats = getIntentAccuracy();
  const intentStats = stats[intent];

  if (!intentStats || intentStats.total < MIN_SAMPLES) {
    // Not enough data — return raw confidence
    return rawConfidence;
  }

  // Adjust confidence based on historical accuracy
  // If the classifier is historically 60% accurate on this intent,
  // scale down the confidence proportionally
  const accuracyFactor = intentStats.accuracy / DEFAULT_ACCURACY;
  const calibrated = rawConfidence * accuracyFactor;

  return Math.max(0.1, Math.min(1.0, calibrated));
}

export function getAccuracyStats(): Record<string, { total: number; correct: number; accuracy: number }> {
  return getIntentAccuracy();
}
