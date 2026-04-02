import Anthropic from '@anthropic-ai/sdk';

const ANALYSIS_MODEL = 'claude-sonnet-4-20250514';

let client: Anthropic | null = null;

function getClient(): Anthropic | null {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  if (!client) {
    client = new Anthropic({ apiKey });
  }
  return client;
}

export function isClaudeConfigured(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

export async function analyzeFreightData(
  systemPrompt: string,
  data: string
): Promise<string> {
  const c = getClient();
  if (!c) {
    return 'Claude API key not configured. Set ANTHROPIC_API_KEY in your environment to enable AI analysis.';
  }

  const response = await c.messages.create({
    model: ANALYSIS_MODEL,
    max_tokens: 1024,
    system: systemPrompt,
    messages: [{ role: 'user', content: data }],
  });

  const textBlock = response.content.find((b) => b.type === 'text');
  return textBlock?.type === 'text' ? textBlock.text : '';
}

export async function generateWeeklyReport(data: string): Promise<string> {
  return analyzeFreightData(
    `You are a freight logistics analyst writing a concise weekly report for a shipper.
Cover:
1. Total savings identified and acted on this week
2. Rate trends by lane (which went up, which went down)
3. Best carrier picks by lane
4. Mode optimization opportunities found
5. Consolidation opportunities

Keep it under 400 words. Use specific dollar amounts and percentages. Be direct.
No emojis. No hedging. Lead with the most impactful finding.`,
    data
  );
}

export async function generateMorningBriefing(data: string): Promise<string> {
  return analyzeFreightData(
    `You are a freight agent delivering a morning rate briefing to a shipper.
Summarize today's rate changes across all lanes in 2-3 paragraphs.
Lead with the biggest savings opportunity. Flag any rate spikes.
Be specific about carriers, rates, and dollar amounts.
No emojis. Direct and actionable.`,
    data
  );
}
