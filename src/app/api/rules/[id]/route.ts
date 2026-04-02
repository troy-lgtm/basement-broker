import { NextRequest, NextResponse } from 'next/server';
import { getEmailRuleById, updateEmailRule, disableEmailRule } from '@/lib/db/emails';
import type { RuleConditions } from '@/types';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const rule = getEmailRuleById(parseInt(id));

    if (!rule) {
      return NextResponse.json({ error: 'Rule not found' }, { status: 404 });
    }

    return NextResponse.json({
      ...rule,
      conditions: JSON.parse(rule.condition_json) as RuleConditions,
    });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch rule: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const ruleId = parseInt(id);
    const body = await req.json();

    const rule = getEmailRuleById(ruleId);
    if (!rule) {
      return NextResponse.json({ error: 'Rule not found' }, { status: 404 });
    }

    // Build updates object from allowed fields
    const updates: Record<string, unknown> = {};

    if (body.name !== undefined) updates.name = body.name;
    if (body.action !== undefined) {
      const validActions = ['auto_classify', 'auto_respond', 'escalate', 'ignore', 'forward'];
      if (!validActions.includes(body.action)) {
        return NextResponse.json(
          { error: `Invalid action. Must be one of: ${validActions.join(', ')}` },
          { status: 400 }
        );
      }
      updates.action = body.action;
    }
    if (body.conditions !== undefined) {
      const conds = body.conditions as RuleConditions;
      if (!conds.all && !conds.any) {
        return NextResponse.json(
          { error: 'conditions must have "all" or "any" array' },
          { status: 400 }
        );
      }
      updates.condition_json = JSON.stringify(body.conditions);
    }
    if (body.priority !== undefined) updates.priority = body.priority;
    if (body.enabled !== undefined) updates.enabled = body.enabled ? 1 : 0;
    if (body.auto_respond !== undefined) updates.auto_respond = body.auto_respond ? 1 : 0;
    if (body.response_template !== undefined) updates.response_template = body.response_template;
    if (body.template_id !== undefined) updates.template_id = body.template_id;

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
    }

    updateEmailRule(ruleId, updates);

    const updated = getEmailRuleById(ruleId);
    return NextResponse.json({
      ...updated,
      conditions: updated ? JSON.parse(updated.condition_json) : null,
    });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to update rule: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const ruleId = parseInt(id);

    const rule = getEmailRuleById(ruleId);
    if (!rule) {
      return NextResponse.json({ error: 'Rule not found' }, { status: 404 });
    }

    disableEmailRule(ruleId);

    return NextResponse.json({ message: 'Rule disabled', id: ruleId });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to delete rule: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
