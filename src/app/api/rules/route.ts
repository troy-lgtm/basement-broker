import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db/index';
import { insertEmailRule } from '@/lib/db/emails';
import type { EmailRule, RuleConditions } from '@/types';

export async function GET() {
  try {
    const db = getDb();
    const rules = db.prepare(
      'SELECT * FROM email_rules ORDER BY priority DESC'
    ).all() as EmailRule[];

    // Parse condition_json for each rule
    const enriched = rules.map((r) => ({
      ...r,
      conditions: JSON.parse(r.condition_json) as RuleConditions,
    }));

    return NextResponse.json({ rules: enriched, total: enriched.length });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch rules: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, conditions, action, template_id, response_template, priority } = body;

    if (!name || !conditions || !action) {
      return NextResponse.json(
        { error: 'name, conditions, and action are required' },
        { status: 400 }
      );
    }

    const validActions = ['auto_classify', 'auto_respond', 'escalate', 'ignore', 'forward'];
    if (!validActions.includes(action)) {
      return NextResponse.json(
        { error: `Invalid action. Must be one of: ${validActions.join(', ')}` },
        { status: 400 }
      );
    }

    // Validate conditions structure
    const conds = conditions as RuleConditions;
    if (!conds.all && !conds.any) {
      return NextResponse.json(
        { error: 'conditions must have "all" or "any" array' },
        { status: 400 }
      );
    }

    const id = insertEmailRule({
      name,
      condition_json: JSON.stringify(conditions),
      action,
      template_id: template_id ?? null,
      priority: priority ?? 0,
    });

    // If response_template was provided, update it separately
    if (response_template) {
      const db = getDb();
      db.prepare('UPDATE email_rules SET response_template = ? WHERE id = ?').run(response_template, id);
    }

    const db = getDb();
    const created = db.prepare('SELECT * FROM email_rules WHERE id = ?').get(id) as EmailRule;

    return NextResponse.json({
      ...created,
      conditions: JSON.parse(created.condition_json),
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to create rule: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
