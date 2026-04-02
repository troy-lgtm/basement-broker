import { WARP_QUOTE_URL, WARP_QUOTE_KEY, DEFAULT_LTL_ITEM } from '../constants';
import type { NormalizedQuote, ShipmentType, VehicleType } from '@/types';

export interface FreightQuoteRequest {
  pickZipcode: string;
  pickZipcodeCity?: string;
  dropZipcode: string;
  dropZipcodeCity?: string;
  pickDate?: string;
  shipmentType: ShipmentType;
  vehicleType?: VehicleType;
  ltlItems?: LtlItemInput[];
  isHazardous?: boolean;
  isTemperatureControlled?: boolean;
}

export interface LtlItemInput {
  name?: string;
  length: number;
  width: number;
  height: number;
  qty: number;
  qtyUnit?: string;
  weightPerUnit: number;
  weightUnit?: string;
  weightTotal: number;
}

export interface QuoteResult {
  quotes: NormalizedQuote[];
  rawResponse: unknown;
}

function buildRequestBody(req: FreightQuoteRequest): Record<string, unknown> {
  const pickDate = req.pickDate || new Date(Date.now() + 86400000).toISOString().split('T')[0];

  const base: Record<string, unknown> = {
    key: WARP_QUOTE_KEY,
    pickZipcode: req.pickZipcode,
    pickZipcodeCity: req.pickZipcodeCity || '',
    dropZipcode: req.dropZipcode,
    dropZipcodeCity: req.dropZipcodeCity || '',
    pickDate,
    isHazardous: req.isHazardous ?? false,
    isTemperatureControlled: req.isTemperatureControlled ?? false,
    pickupServices: [],
    dropoffServices: [],
    shipmentType: req.shipmentType,
  };

  if (req.shipmentType === 'LTL') {
    base.packaging = {
      ltlItems: req.ltlItems && req.ltlItems.length > 0
        ? req.ltlItems
        : [DEFAULT_LTL_ITEM],
    };
  } else {
    base.vehicleType = {
      code: req.vehicleType || 'STRAIGHT_TRUCK_26',
    };
  }

  return base;
}

function normalizeResponse(raw: unknown, shipmentType: ShipmentType): NormalizedQuote[] {
  const quotes: NormalizedQuote[] = [];

  if (!raw || typeof raw !== 'object') return quotes;

  const data = raw as Record<string, unknown>;
  const inner = data.data as Record<string, unknown> | undefined;
  if (!inner) return quotes;

  // Primary format: data.quote[] array (public freight quote endpoint)
  const quoteArray = inner.quote as unknown[] | undefined;
  if (Array.isArray(quoteArray)) {
    for (const q of quoteArray) {
      const item = q as Record<string, unknown>;
      const warpQuote = item.warpQuote as Record<string, unknown> | undefined;
      const option = warpQuote?.option as Record<string, unknown> | undefined;
      const totalCharge = item.total_charge as Record<string, unknown> | undefined;
      const legs = item.legs as Record<string, unknown>[] | undefined;
      const carrier = legs?.[0]?.carrier as Record<string, unknown> | undefined;

      // Rate: use warpQuote.option.rate.avg if available, otherwise total_charge in cents
      const rateObj = option?.rate as Record<string, unknown> | undefined;
      const rate = rateObj?.avg
        ? Number(rateObj.avg)
        : totalCharge?.value
          ? Number(totalCharge.value) / 100
          : 0;

      // Extract fuel surcharge from rate items if available
      const rateItems = rateObj?.items as Record<string, unknown>[] | undefined;
      const fuelItem = rateItems?.find((ri) => {
        const desc = (ri.description as string || '').toLowerCase();
        return desc.includes('fuel');
      });
      const fuelSurcharge = fuelItem ? Number(fuelItem.avg || 0) : 0;

      const carrierName = (option?.carrierName as string) || (carrier?.name as string) || 'Unknown';
      const transitTime = Number(option?.transitTime || 0);
      const transitDay = item.transitDay as number | undefined;
      const source = (item.source as string) || '';

      quotes.push({
        carrierName,
        rate,
        fuelSurcharge,
        transitDays: transitTime > 0 ? Math.ceil(transitTime / 86400) : (transitDay || 0),
        serviceLevel: (option?.serviceLevel as string) || 'Standard',
        shipmentType: (option?.shipmentType as string) || shipmentType,
        isWarp: source.toUpperCase() === 'WARP' ||
                ((option?.carrierCode as string) || '').toUpperCase().includes('WTCH'),
      });
    }
  }

  // Fallback: data.options[] array (authenticated API endpoint)
  const options = inner.options as unknown[] | undefined;
  if (Array.isArray(options) && quotes.length === 0) {
    for (const opt of options) {
      const o = opt as Record<string, unknown>;
      quotes.push({
        carrierName: (o.carrierName as string) || 'Unknown',
        rate: Number(o.rate) || 0,
        fuelSurcharge: Number(o.fuelSurcharge) || 0,
        transitDays: o.transitTime
          ? Math.ceil(Number(o.transitTime) / 86400)
          : Number(o.transitDays) || 0,
        serviceLevel: (o.serviceLevel as string) || 'Standard',
        shipmentType: (o.shipmentType as string) || shipmentType,
        isWarp: ((o.source as string) || '').toLowerCase().includes('warp'),
      });
    }
  }

  // Sort cheapest first
  quotes.sort((a, b) => a.rate - b.rate);
  return quotes;
}

export async function fetchFreightQuote(req: FreightQuoteRequest): Promise<QuoteResult> {
  const body = buildRequestBody(req);

  const response = await fetch(WARP_QUOTE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Warp API ${response.status}: ${text}`);
  }

  const rawResponse = await response.json();
  const quotes = normalizeResponse(rawResponse, req.shipmentType);

  return { quotes, rawResponse };
}
