// ─── API Types ─────────────────────────────────────────────

export interface Person {
  id: number;
  name: string;
  email: string;
  role: string;
  team: string;
  avatar_color: string;
  xp: number;
  level: number;
  streak_days: number;
  badges: string[];
  data_source: string;
  created_at: string;
}

export interface TeamInfo {
  id: number;
  name: string;
  description: string;
  color: string;
  member_count: number;
}

export interface Message {
  id: number;
  sender_id: number;
  sender_name: string;
  content: string;
  channel: string;
  subject: string;
  timestamp: string;
  topics: string[];
  sentiment: number;
  importance: number;
  recipient_names: string[];
}

export interface KnowledgeEntry {
  id: number;
  title: string;
  content: string;
  category: string;
  status: string;
  confidence: number;
  version: number;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface KnowledgeVersion {
  id: number;
  entry_id: number;
  version: number;
  content: string;
  change_reason: string;
  timestamp: string;
}

export interface Conflict {
  id: number;
  entry_a_id: number;
  entry_b_id: number | null;
  description: string;
  severity: string;
  status: string;
  detected_at: string;
  resolved_at: string | null;
}

export interface AIAction {
  id: number;
  action_type: string;
  description: string;
  reasoning: string;
  agent: string;
  target_people: string[];
  status: string;
  created_at: string;
}

export interface GraphNode {
  id: string;
  label: string;
  type: string;
  group: string;
  size: number;
  color: string;
  metadata: Record<string, unknown>;
  x?: number;
  y?: number;
  fx?: number | null;
  fy?: number | null;
  vx?: number;
  vy?: number;
}

export interface GraphEdge {
  source: string | GraphNode;
  target: string | GraphNode;
  weight: number;
  label: string;
  type: string;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface StakeholderInfo {
  id: string;
  name: string;
  role: string;
  team: string;
  betweenness: number;
  degree: number;
  in_degree: number;
  out_degree: number;
  influence_score: number;
}

export interface DailyDigest {
  date: string;
  summary: string;
  key_decisions: string[];
  new_knowledge: number;
  messages_processed: number;
  conflicts_detected: number;
  top_topics: { topic: string; count: number }[];
  communication_heatmap: { from_to: string; count: number }[];
  avg_sentiment: number;
}

export interface AskResponse {
  answer: string;
  sources: { type: string; title?: string; data?: unknown }[];
  related_people: string[];
  confidence: number;
  agent_reasoning: {
    step: number;
    agent: string;
    action: string;
    detail: string;
  }[];
}

export interface AnalyticsOverview {
  total_people: number;
  total_messages: number;
  total_knowledge: number;
  total_decisions: number;
  open_conflicts: number;
  total_ai_actions: number;
  channel_distribution: Record<string, number>;
  team_activity: { team: string; messages: number; color: string }[];
}

export interface CommunicationFlow {
  cross_team_flows: { source: string; target: string; volume: number }[];
  internal_communication: { team: string; volume: number }[];
  total_cross_team: number;
  total_internal: number;
}

// ─── New Types ─────────────────────────────────────────────

export interface ChiefDecision {
  id: number;
  title: string;
  description: string;
  category: string;
  severity: string;
  status: string;
  requires_ceo_approval: boolean;
  ceo_notified: boolean;
  ceo_response: string | null;
  auto_actions_taken: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface EmailLogEntry {
  id: number;
  direction: string;
  from_addr: string;
  to_addr: string;
  subject: string;
  body: string;
  status: string;
  missing_fields: string | null;
  stat_request_type: string | null;
  created_at: string;
}

export interface BadgeInfo {
  id: number;
  name: string;
  description: string;
  icon: string;
  category: string;
  xp_value: number;
  requirement: string;
  color: string;
}

export interface LeaderboardEntry {
  person_id: number;
  name: string;
  team: string;
  role: string;
  xp: number;
  level: number;
  streak_days: number;
  badges: string[];
  rank: number;
}

export interface TeamLeaderboardEntry {
  team: string;
  total_xp: number;
  avg_xp: number;
  member_count: number;
  top_contributor: string;
}

export interface TeamConnection {
  id: number;
  source_team: string;
  target_team: string;
  connection_type: string;
  strength: number;
  message_count: number;
  last_updated: string;
}

export interface DatasetMetaInfo {
  id: number;
  name: string;
  source: string;
  loaded_at: string;
  record_count: number;
  description: string;
}

export type ViewType =
  | 'dashboard'
  | 'graph'
  | 'stakeholders'
  | 'knowledge'
  | 'flow'
  | 'conflicts'
  | 'assistant'
  | 'gamification'
  | 'email-log'
  | 'team-connections';
