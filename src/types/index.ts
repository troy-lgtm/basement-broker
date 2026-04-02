// Shared TypeScript types for freight-agent

export type ShipmentType = 'LTL' | 'FTL';
export type VehicleType = 'DRY_VAN_53' | 'STRAIGHT_TRUCK_26' | 'CARGO_VAN';

// Database row types

export interface Lane {
  id: number;
  origin_zip: string;
  origin_city: string;
  dest_zip: string;
  dest_city: string;
  shipment_type: ShipmentType;
  vehicle_type: VehicleType | null;
  default_items: string;
  active: number;
  created_at: string;
}

export interface Quote {
  id: number;
  lane_id: number;
  quoted_at: string;
  carrier_name: string;
  rate: number;
  fuel_surcharge: number;
  transit_days: number | null;
  service_level: string | null;
  shipment_type: string | null;
  raw_response: string | null;
}

export interface AgentRun {
  id: number;
  agent_id: string;
  started_at: string;
  completed_at: string | null;
  status: 'running' | 'completed' | 'error';
  summary: string | null;
  findings: string;
  lanes_checked: number;
  quotes_fetched: number;
}

export interface Saving {
  id: number;
  agent_run_id: number | null;
  lane_id: number | null;
  type: string;
  current_rate: number;
  suggested_rate: number;
  savings_amount: number;
  description: string | null;
  status: 'identified' | 'acted_on' | 'missed';
  created_at: string;
}

export type LoadStatus = 'quote' | 'booked' | 'dispatched' | 'in_transit' | 'delivered' | 'invoiced' | 'paid' | 'exception' | 'cancelled';

// Backward compat alias
export type ShipmentStatus = LoadStatus;

export interface Load {
  id: number;
  lane_id: number | null;
  ship_date: string;
  pallet_count: number | null;
  weight: number | null;
  status: LoadStatus;
  booked_rate: number | null;
  carrier_name: string | null;
  created_at: string;
  // Extended tracking fields
  pro_number: string | null;
  bol_number: string | null;
  load_number: string | null;
  customer_email: string | null;
  customer_name: string | null;
  carrier_contact_email: string | null;
  pickup_address: string | null;
  delivery_address: string | null;
  scheduled_pickup: string | null;
  scheduled_delivery: string | null;
  actual_pickup: string | null;
  actual_delivery: string | null;
  exception_reason: string | null;
  // New load-centric fields
  shipper_rate: number | null;
  carrier_rate: number | null;
  shipper_company: string | null;
  carrier_company: string | null;
  carrier_mc_number: string | null;
  source_blast_id: number | null;
  equipment_type: string | null;
  commodity: string | null;
  special_instructions: string | null;
}

// Backward compat alias
export type Shipment = Load;

export interface LoadEvent {
  id: number;
  shipment_id: number;
  event_type: 'quoted' | 'booked' | 'dispatched' | 'pickup_confirmed' | 'in_transit' | 'out_for_delivery' | 'delivered' | 'delayed' | 'exception' | 'invoiced' | 'paid' | 'note';
  event_data: string | null;
  source: 'email' | 'manual' | 'agent' | 'system';
  source_email_id: number | null;
  created_at: string;
}

// Backward compat alias
export type ShipmentEvent = LoadEvent;

export interface LoadDocument {
  id: number;
  load_id: number;
  document_type: 'bol' | 'rate_con' | 'invoice' | 'pod' | 'other';
  filename: string;
  storage_path: string;
  source_email_id: number | null;
  uploaded_at: string;
}

export interface CarrierStat {
  id: number;
  carrier_name: string;
  origin_zip: string | null;
  dest_zip: string | null;
  total_loads: number;
  on_time_count: number;
  late_count: number;
  damage_count: number;
  invoice_dispute_count: number;
  avg_quote_response_hours: number;
  total_quotes_requested: number;
  total_quotes_accepted: number;
  last_load_date: string | null;
  updated_at: string;
}

export interface MonitoringAlert {
  id: number;
  type: 'shipment_delayed' | 'missing_pickup' | 'customer_inactive' | 'shipment_exception' | 'carrier_declining';
  entity_type: 'shipment' | 'customer' | 'carrier' | null;
  entity_id: number | null;
  entity_name: string | null;
  message: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'acknowledged' | 'resolved';
  created_at: string;
  resolved_at: string | null;
}

export interface Setting {
  key: string;
  value: string;
  updated_at: string;
}

// API response types

export interface WarpQuoteResponse {
  data?: {
    id?: string;
    quoteId?: string;
    options?: WarpCarrierOption[];
    warpQuote?: {
      rate: number;
      transitDays: number;
    };
  };
  [key: string]: unknown;
}

export interface WarpCarrierOption {
  carrierName: string;
  carrierCode?: string;
  serviceLevel?: string;
  shipmentType?: string;
  rate: number;
  transitTime?: number;
  transitDays?: number;
  fuelSurcharge?: number;
  baseCharge?: number;
  accessorialCharges?: number;
  terminalCharges?: number;
  currency?: string;
  quoteId?: string;
}

export interface NormalizedQuote {
  carrierName: string;
  rate: number;
  fuelSurcharge: number;
  transitDays: number;
  serviceLevel: string;
  shipmentType: string;
  isWarp: boolean;
}

// Agent types

export type AgentId =
  | 'ltl_rate_watcher'
  | 'ftl_rate_watcher'
  | 'mode_optimizer'
  | 'consolidation_finder'
  | 'weekly_reporter'
  | 'email_processor'
  | 'shipment_tracker'
  | 'carrier_blast'
  | 'follow_up_agent'
  | 'load_manager';

export type AgentStatus = 'idle' | 'running' | 'completed' | 'error';

export interface AgentFinding {
  type: 'rate_drop' | 'rate_spike' | 'new_carrier' | 'mode_savings' | 'consolidation' | 'trend' | 'email_classified' | 'email_draft';
  lane: string;
  description: string;
  currentRate: number;
  suggestedRate?: number;
  savingsAmount?: number;
  severity: 'high' | 'medium' | 'low';
}

export interface AgentRunResult {
  agentId: AgentId;
  status: 'completed' | 'error';
  summary: string;
  findings: AgentFinding[];
  lanesChecked: number;
  quotesFetched: number;
  savingsFound: number;
  duration: number;
}

export interface ActivityItem {
  id: string;
  agentId: AgentId;
  agentName: string;
  description: string;
  savingsAmount?: number;
  severity?: 'high' | 'medium' | 'low';
  timestamp: string;
}

export interface SavingsSummary {
  totalIdentified: number;
  totalActedOn: number;
  totalMissed: number;
  byAgent: Record<AgentId, number>;
  thisWeek: number;
  thisMonth: number;
}

// Email types

export type EmailIntent = 'tracking' | 'documents' | 'rates' | 'rate_request' | 'appointments' | 'escalation';
export type EmailStatus = 'new' | 'classified' | 'draft_ready' | 'approved' | 'sent' | 'escalated' | 'ignored';
export type EmailDirection = 'inbound' | 'outbound';

export interface EmailClassification {
  intent: EmailIntent;
  confidence: number;
  entities: {
    proNumber?: string;
    origin?: string;
    destination?: string;
    weight?: number;
    palletCount?: number;
    shipDate?: string;
    carrierName?: string;
    [key: string]: unknown;
  };
}

export interface EmailMessage {
  id: number;
  message_id: string;
  thread_id: string | null;
  thread_root_id: string | null;
  direction: EmailDirection;
  from_address: string;
  to_address: string;
  subject: string;
  body_text: string;
  body_html: string | null;
  received_at: string;
  classification: string | null;
  status: EmailStatus;
  priority: number;
  has_attachments: number;
  auto_responded: number;
  references_header: string | null;
  cc_addresses: string | null;
  reply_to_address: string | null;
  draft_response: string | null;
  draft_response_html: string | null;
  approved_by: string | null;
  approved_at: string | null;
  sent_at: string | null;
  related_shipment_id: number | null;
  created_at: string;
}

export interface EmailRule {
  id: number;
  name: string;
  condition_json: string;
  action: 'auto_classify' | 'auto_respond' | 'escalate' | 'ignore' | 'forward';
  template_id: string | null;
  priority: number;
  enabled: number;
  auto_respond: number;
  response_template: string | null;
  match_count: number;
  last_matched_at: string | null;
  created_at: string;
}

// v2 enriched classification types

export interface ExtractedEntities {
  proNumber?: string;
  origin?: string;
  originZip?: string;
  destination?: string;
  destinationZip?: string;
  weight?: number;
  palletCount?: number;
  shipDate?: string;
  carrierName?: string;
  appointmentTime?: string;
  documentTypes?: string[];
  complaintSeverity?: 'low' | 'medium' | 'high' | 'critical';
  facilityName?: string;
  invoiceAmount?: number;
  rateConfirmationAmount?: number;
  [key: string]: unknown;
}

export interface PriorityScore {
  score: number;
  factors: string[];
}

export interface EnrichedClassification {
  intents: Array<{
    intent: EmailIntent;
    confidence: number;
  }>;
  entities: ExtractedEntities;
  priority: PriorityScore;
  senderType: 'customer' | 'carrier' | 'vendor' | 'internal' | 'unknown';
}

export interface RuleCondition {
  field: 'from_address' | 'to_address' | 'subject' | 'body_text' | 'intent';
  operator: 'contains' | 'equals' | 'matches_regex' | 'starts_with' | 'ends_with';
  value: string;
  case_sensitive?: boolean;
}

export interface RuleConditions {
  all?: RuleCondition[];
  any?: RuleCondition[];
}

export interface RuleMatch {
  ruleId: number;
  ruleName: string;
  action: EmailRule['action'];
  templateId?: string;
  responseTemplate?: string;
}

// New DB row types

export interface EmailAttachment {
  id: number;
  email_id: number;
  filename: string;
  content_type: string;
  size_bytes: number;
  storage_path: string;
  extracted_text: string | null;
  matched_shipment_id: number | null;
  created_at: string;
}

export interface EmailFeedback {
  id: number;
  email_id: number;
  original_intent: string | null;
  corrected_intent: string | null;
  original_draft: string | null;
  edited_draft: string | null;
  feedback_type: string;
  created_at: string;
}

export interface EmailMetrics {
  id: number;
  date: string;
  emails_received: number;
  emails_classified: number;
  emails_auto_responded: number;
  emails_escalated: number;
  avg_confidence: number;
  avg_approval_time_seconds: number;
  edit_rate: number;
}

export interface CustomerPreference {
  id: number;
  email_address: string;
  name: string | null;
  company: string | null;
  preferred_carrier: string | null;
  preferred_service: string | null;
  notes: string | null;
  interaction_count: number;
  last_interaction: string | null;
  created_at: string;
}

export interface DeadLetterEntry {
  id: number;
  email_id: number;
  error_message: string;
  error_count: number;
  last_attempt: string;
  resolved: number;
  created_at: string;
}

export interface QueueItem {
  id: number;
  email_id: number;
  operation: string;
  priority: number;
  status: string;
  attempts: number;
  max_attempts: number;
  next_attempt_at: string;
  locked_by: string | null;
  locked_at: string | null;
  error_message: string | null;
  created_at: string;
}

// Money dashboard types

export interface RevenueSummary {
  total_revenue: number;
  total_cost: number;
  total_margin: number;
  margin_pct: number;
  loads_count: number;
  invoiced_revenue: number;
  paid_revenue: number;
  outstanding_revenue: number;
}

export interface ARAgingItem {
  load_id: number;
  customer_name: string | null;
  customer_email: string | null;
  shipper_rate: number;
  days_outstanding: number;
  bucket: string;
}

export interface CustomerProfit {
  customer_name: string;
  customer_email: string | null;
  load_count: number;
  total_revenue: number;
  total_cost: number;
  total_margin: number;
  margin_pct: number;
}

export interface MonthlyRevenue {
  month: string;
  revenue: number;
  cost: number;
  margin: number;
  load_count: number;
}

// Public tracking types (strips sensitive financial data)

export interface SafeTrackingLoad {
  id: number;
  status: LoadStatus;
  pro_number: string | null;
  bol_number: string | null;
  load_number: string | null;
  customer_name: string | null;
  carrier_name: string | null;
  equipment_type: string | null;
  commodity: string | null;
  pickup_address: string | null;
  delivery_address: string | null;
  scheduled_pickup: string | null;
  scheduled_delivery: string | null;
  actual_pickup: string | null;
  actual_delivery: string | null;
  exception_reason: string | null;
  created_at: string;
}
