import { NextRequest, NextResponse } from 'next/server';
import { validatePortalToken, getLoadsByCustomerEmail, getLoadCountByCustomerEmail, sanitizeLoadForCustomer } from '@/lib/db/customer-portal';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const customer = validatePortalToken(token);
    if (!customer) {
      return NextResponse.json({ error: 'Invalid or expired token' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status') || undefined;
    const limit = parseInt(searchParams.get('limit') || '100');
    const offset = parseInt(searchParams.get('offset') || '0');

    const loads = getLoadsByCustomerEmail(customer.email_address, { status, limit, offset });
    const total = getLoadCountByCustomerEmail(customer.email_address, status);

    // Sanitize each load to remove carrier rates and internal data
    const safeLoads = loads.map(sanitizeLoadForCustomer);

    return NextResponse.json({ loads: safeLoads, total, limit, offset });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch loads: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
