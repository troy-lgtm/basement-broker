import { NextRequest, NextResponse } from 'next/server';
import { fetchFreightQuote } from '@/lib/api/warp-client';
import type { ShipmentType, VehicleType } from '@/types';

// 5-minute in-memory cache
const cache = new Map<string, { data: unknown; expires: number }>();
const CACHE_TTL = 5 * 60 * 1000;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      pickZipcode,
      dropZipcode,
      pickZipcodeCity,
      dropZipcodeCity,
      pickDate,
      shipmentType,
      vehicleType,
      ltlItems,
    } = body;

    if (!pickZipcode || !dropZipcode) {
      return NextResponse.json({ error: 'pickZipcode and dropZipcode required' }, { status: 400 });
    }

    // Check cache
    const cacheKey = JSON.stringify(body);
    const cached = cache.get(cacheKey);
    if (cached && cached.expires > Date.now()) {
      return NextResponse.json(cached.data);
    }

    const result = await fetchFreightQuote({
      pickZipcode,
      dropZipcode,
      pickZipcodeCity,
      dropZipcodeCity,
      pickDate,
      shipmentType: (shipmentType as ShipmentType) || 'LTL',
      vehicleType: vehicleType as VehicleType | undefined,
      ltlItems,
    });

    // Cache result
    cache.set(cacheKey, { data: result, expires: Date.now() + CACHE_TTL });

    // Clean expired entries
    if (cache.size > 100) {
      const now = Date.now();
      for (const [k, v] of cache) {
        if (v.expires < now) cache.delete(k);
      }
    }

    return NextResponse.json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
