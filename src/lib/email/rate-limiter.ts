import { getSetting } from '@/lib/db/settings';

export class TokenBucket {
  private tokens: number;
  private lastRefill: number;
  private readonly maxTokens: number;
  private readonly refillRateMs: number; // tokens per ms

  constructor(maxPerMinute: number) {
    this.maxTokens = maxPerMinute;
    this.tokens = maxPerMinute;
    this.lastRefill = Date.now();
    this.refillRateMs = maxPerMinute / 60000;
  }

  private refill(): void {
    const now = Date.now();
    const elapsed = now - this.lastRefill;
    this.tokens = Math.min(this.maxTokens, this.tokens + elapsed * this.refillRateMs);
    this.lastRefill = now;
  }

  tryAcquire(): boolean {
    this.refill();
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return true;
    }
    return false;
  }

  async acquire(): Promise<void> {
    while (!this.tryAcquire()) {
      // Wait 100ms then retry
      await new Promise(r => setTimeout(r, 100));
    }
  }

  get remaining(): number {
    this.refill();
    return Math.floor(this.tokens);
  }
}

let classifierLimiter: TokenBucket | null = null;

export function getClassifierRateLimiter(): TokenBucket {
  if (!classifierLimiter) {
    const maxRpm = parseInt(getSetting('max_claude_rpm') || '20');
    classifierLimiter = new TokenBucket(maxRpm);
  }
  return classifierLimiter;
}
