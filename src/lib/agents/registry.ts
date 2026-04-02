import type { AgentDefinition } from './types';
import type { AgentId } from '@/types';

export const AGENT_REGISTRY: Record<AgentId, AgentDefinition> = {
  ltl_rate_watcher: {
    id: 'ltl_rate_watcher',
    name: 'LTL Rate Watcher',
    description:
      'Monitors LTL lanes daily, compares rates to yesterday, flags drops, spikes, and new carriers.',
    detail:
      'Rate-shops all registered LTL lanes every morning. Compares each carrier quote against yesterday. Surfaces savings when rates drop and warnings when they spike.',
    icon: 'TrendingDown',
    color: '#059669',
    schedule: '0 6 * * *',
    category: 'rate',
  },

  ftl_rate_watcher: {
    id: 'ftl_rate_watcher',
    name: 'FTL Rate Watcher',
    description:
      'Monitors FTL lanes daily across dry van, box truck, and cargo van options.',
    detail:
      'Rate-shops all registered FTL lanes. Checks 53ft dry van, 26ft box truck, and cargo van rates. Flags changes and opportunities.',
    icon: 'Truck',
    color: '#2563EB',
    schedule: '0 6 * * *',
    category: 'rate',
  },

  mode_optimizer: {
    id: 'mode_optimizer',
    name: 'Mode Optimizer',
    description:
      'Finds cheaper alternatives by comparing LTL vs FTL, 53ft vs 26ft, and other mode switches.',
    detail:
      'For every lane, quotes both LTL and all FTL vehicle types. Identifies when switching mode saves money. Uses real API quotes, not estimates.',
    icon: 'ArrowLeftRight',
    color: '#7C3AED',
    schedule: '30 6 * * 1',
    category: 'optimization',
  },

  consolidation_finder: {
    id: 'consolidation_finder',
    name: 'Consolidation Finder',
    description:
      'Finds same lane, same week shipments that could combine to fill a truck.',
    detail:
      'Scans planned shipments for overlapping lanes and dates. Calculates whether combining partial loads into FTL saves money vs shipping separately.',
    icon: 'Combine',
    color: '#0891B2',
    schedule: '0 7 * * 1',
    category: 'optimization',
  },

  weekly_reporter: {
    id: 'weekly_reporter',
    name: 'Weekly Reporter',
    description:
      'Generates a weekly digest of savings found, rate trends, and carrier performance.',
    detail:
      'Compiles all agent findings from the past week. Uses Claude to write a natural language summary. Sends via email or Slack if configured.',
    icon: 'FileText',
    color: '#EA580C',
    schedule: '0 8 * * 5',
    category: 'reporting',
  },

  email_processor: {
    id: 'email_processor',
    name: 'Email Processor',
    description:
      'Classifies inbound freight emails and generates draft responses for human approval.',
    detail:
      'Monitors the connected inbox for new emails. Uses Claude to classify intent (tracking, rates, documents, appointments, escalation). Generates draft responses using templates and live data. All responses require human approval before sending.',
    icon: 'Mail',
    color: '#DC2626',
    schedule: '*/5 * * * *',
    category: 'email',
  },

  shipment_tracker: {
    id: 'shipment_tracker',
    name: 'Load Tracker',
    description:
      'Monitors active loads for delays, missing pickups, and customer inactivity.',
    detail:
      'Runs every 30 minutes. Flags overdue loads, missing pickup confirmations, inactive customers, and declining carrier performance. Generates proactive delay notifications for customer approval.',
    icon: 'Truck',
    color: '#0891B2',
    schedule: '*/30 * * * *',
    category: 'monitoring',
  },

  carrier_blast: {
    id: 'carrier_blast',
    name: 'Carrier Blast',
    description:
      'Auto-blasts inbound RFQs to matching carrier contacts and sends shipper acknowledgments.',
    detail:
      'When a rate request email arrives, immediately sends an acknowledgment to the shipper and fires the load to all matching carriers. Runs every 5 minutes to catch any unblasted RFQs.',
    icon: 'Send',
    color: '#0284C7',
    schedule: '*/5 * * * *',
    category: 'email',
  },

  follow_up_agent: {
    id: 'follow_up_agent',
    name: 'Follow-Up Agent',
    description:
      "Follows up with non-responding carriers and shippers whose quotes are pending.",
    detail:
      "Runs every 30 minutes. Sends follow-up emails to carriers who haven't responded to a blast. Also follows up with shippers whose quotes haven't been acted on.",
    icon: 'Bell',
    color: '#7C3AED',
    schedule: '*/30 * * * *',
    category: 'email',
  },

  load_manager: {
    id: 'load_manager',
    name: 'Load Manager',
    description: 'Auto-creates loads from won blasts and manages load lifecycle transitions.',
    detail: 'When a carrier blast closes as won, automatically creates a booked load with shipper and carrier rates. Monitors loads through their lifecycle from quote to paid.',
    icon: 'Package',
    color: '#059669',
    schedule: '*/10 * * * *',
    category: 'monitoring',
  },
};

export const ALL_AGENT_IDS: AgentId[] = Object.keys(AGENT_REGISTRY) as AgentId[];

export function getAgentDefinition(id: AgentId): AgentDefinition {
  return AGENT_REGISTRY[id];
}
