export type NavPage =
  | 'overview'
  | 'transactions'
  | 'network'
  | 'detection'
  | 'investigation'
  | 'alerts'
  | 'analytics'
  | 'models'
  | 'settings';

export interface UserProfile {
  email: string;
  name: string;
  role: string;
}

export interface SimulationState {
  status: 'stopped' | 'running' | 'paused';
  scenario: 'normal' | 'rapid_mule' | 'cross_bank_layering';
  speed_ms: number;
  events_generated: number;
  tx_per_sec: number;
  avg_latency_ms: number;
  active_scenario_seed?: string | null;
}

export interface Transaction {
  tx_id: string;
  sender_account: string;
  receiver_account: string;
  sender_bank: string;
  receiver_bank: string;
  amount_inr: number;
  timestamp: string;
  channel: string;
  risk_score: number;
  status: string;
  is_suspicious: number;
  pattern_tag: string;
}

export interface Account {
  account_id: string;
  bank_id: string;
  bank_name: string;
  holder_name: string;
  account_age_days: number;
  created_at: string;
  is_dormant: number;
  is_mule_ground_truth: number;
  pattern_type: string;
  risk_score: number;
  risk_level: string;
  risk_reasons: string[];
  total_incoming: number;
  total_outgoing: number;
  tx_count: number;
  in_degree: number;
  out_degree: number;
  last_activity: string | null;
  connected_accounts?: string[];
  features?: Record<string, any>;
}

export interface AlertItem {
  alert_id: string;
  account_id: string;
  risk_score: number;
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
  detection_reason: string;
  connected_account_count: number;
  suspicious_path: string[];
  timestamp: string;
  status: string;
  assigned_to: string;
  notes: { timestamp: string; author: string; text: string }[];
  case_id: string | null;
}

export interface CaseItem {
  case_id: string;
  title: string;
  account_id: string;
  alert_ids: string[];
  assigned_to: string;
  status: string;
  created_at: string;
  updated_at: string;
  summary: string;
}

export interface NetworkNodeData {
  id: string;
  hop: number;
  is_root: boolean;
  bank_id: string;
  bank_name: string;
  bank_color: string;
  holder_name: string;
  risk_score: number;
  risk_level: string;
  risk_reasons: string[];
  total_incoming: number;
  total_outgoing: number;
  tx_count: number;
  pattern_type: string;
}

export interface NetworkEdgeData {
  id: string;
  source: string;
  target: string;
  amount_inr: number;
  tx_count: number;
  latest_timestamp: string;
  channel: string;
  is_suspicious: boolean;
  risk_score: number;
  pattern_tag: string;
}
