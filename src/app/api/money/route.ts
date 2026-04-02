import { NextResponse } from 'next/server';
import {
  getRevenueSummary,
  getARAgingBuckets,
  getCustomerProfitability,
  getMonthlyRevenue,
} from '@/lib/db/money';

export async function GET() {
  try {
    const summary = getRevenueSummary();
    const aging = getARAgingBuckets();
    const customers = getCustomerProfitability();
    const monthly = getMonthlyRevenue(6);

    return NextResponse.json({ summary, aging, customers, monthly });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch money data: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
