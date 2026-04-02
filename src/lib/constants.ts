// Design tokens and application constants

export const DESIGN = {
  radius: 12,
  borderColor: 'rgba(0, 0, 0, 0.06)',
  sectionGap: 24,
  fontSizes: {
    hero: '3rem',
    h1: '1.875rem',
    h2: '1.5rem',
    h3: '1.25rem',
    body: '1rem',
    small: '0.875rem',
  },
} as const;

export const DEFAULT_LANE = {
  originZip: '90012',
  originCity: 'Los Angeles, CA',
  destZip: '94105',
  destCity: 'San Francisco, CA',
  shipmentType: 'LTL' as const,
} as const;

export const WARP_QUOTE_URL =
  'https://gw.wearewarp.com/api/v1/p/customer-cli/freight-quote/search';

export const WARP_QUOTE_KEY = 'warp-public-freight-quote@wearewarp.com';

export const VEHICLE_TYPES = [
  { code: 'DRY_VAN_53', label: '53ft dry van' },
  { code: 'STRAIGHT_TRUCK_26', label: '26ft box truck' },
  { code: 'CARGO_VAN', label: 'Cargo van' },
] as const;

export const SHIPMENT_TYPES = ['LTL', 'FTL'] as const;

export const DEFAULT_LTL_ITEM = {
  name: '1',
  length: 48,
  width: 48,
  height: 48,
  qty: 1,
  qtyUnit: 'Pallet',
  weightPerUnit: 500,
  weightUnit: 'lbs',
  weightTotal: 500,
} as const;
