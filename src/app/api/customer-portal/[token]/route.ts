import { NextRequest, NextResponse } from 'next/server';
import { validatePortalToken, getCustomerDashboardStats } from '@/lib/db/customer-portal';
import { getSetting } from '@/lib/db/settings';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const customer = validatePortalToken(token);
    if (!customer) {
      return NextResponse.json({ error: 'Invalid or expired token' }, { status: 401 });
    }

    const stats = getCustomerDashboardStats(customer.email_address);
    const company = {
      name: getSetting('email_signature_company') || '',
      phone: getSetting('email_signature_phone') || '',
    };

    return NextResponse.json({ customer, stats, company });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch portal data: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
