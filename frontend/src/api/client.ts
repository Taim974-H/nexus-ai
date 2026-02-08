// ─── API Client ─────────────────────────────────────────────

const BASE = '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    throw new Error(`API error: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

// ─── People ────────────────────────────────────────────────

import type {
  Person, TeamInfo, Message, KnowledgeEntry, KnowledgeVersion,
  Conflict, AIAction, GraphData, DailyDigest, AskResponse,
  AnalyticsOverview, CommunicationFlow, StakeholderInfo,
  ChiefDecision, EmailLogEntry, BadgeInfo, LeaderboardEntry,
  TeamLeaderboardEntry, TeamConnection, DatasetMetaInfo
} from '../types';

export const api = {
  // Health
  health: () => request<{ status: string; openai_connected: boolean; openai_model: string | null }>('/health'),

  // People
  getPeople: (team?: string) =>
    request<Person[]>(team ? `/people?team=${team}` : '/people'),

  getPerson: (id: number) => request<Person>(`/people/${id}`),

  getPersonContext: (id: number) =>
    request<{ person: Record<string, string>; team_members: { name: string; role: string }[]; summary: string }>(
      `/people/${id}/context`
    ),

  // Teams
  getTeams: () => request<TeamInfo[]>('/teams'),

  getTeamSummary: (name: string, hours?: number) =>
    request<{ summary: string; members: { name: string; role: string }[] }>(
      `/teams/${encodeURIComponent(name)}/summary?hours=${hours || 24}`
    ),

  // Messages
  getMessages: (limit?: number, channel?: string) => {
    const params = new URLSearchParams();
    if (limit) params.set('limit', String(limit));
    if (channel) params.set('channel', channel);
    return request<Message[]>(`/messages?${params}`);
  },

  sendMessage: (data: {
    sender_id: number;
    recipient_ids: number[];
    content: string;
    channel?: string;
    subject?: string;
  }) =>
    request<{ message_id: number; agent_pipeline: unknown }>('/messages', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Knowledge
  getKnowledge: (category?: string) =>
    request<KnowledgeEntry[]>(category ? `/knowledge?category=${category}` : '/knowledge'),

  getKnowledgeEntry: (id: number) => request<KnowledgeEntry>(`/knowledge/${id}`),

  createKnowledge: (data: {
    title: string;
    content: string;
    category?: string;
    tags?: string[];
  }) =>
    request<KnowledgeEntry>('/knowledge', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateKnowledge: (id: number, data: { content: string; change_reason?: string }) =>
    request<unknown>(`/knowledge/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  getKnowledgeVersions: (id: number) =>
    request<KnowledgeVersion[]>(`/knowledge/${id}/versions`),

  // Graph
  getGraph: () => request<GraphData>('/graph'),

  getStakeholders: () =>
    request<{
      stakeholders: StakeholderInfo[];
      total_people: number;
      total_connections: number;
      key_connectors: string[];
    }>('/graph/stakeholders'),

  getCommunicationFlow: () => request<CommunicationFlow>('/graph/communication-flow'),

  // Conflicts
  getConflicts: (status?: string) =>
    request<Conflict[]>(status ? `/conflicts?status=${status}` : '/conflicts'),

  resolveConflict: (id: number) =>
    request<{ status: string }>(`/conflicts/${id}/resolve`, { method: 'PUT' }),

  scanConflicts: () =>
    request<{
      new_conflicts: unknown[];
      overloaded_people: unknown[];
      stale_knowledge: unknown[];
      knowledge_gaps: unknown[];
    }>('/conflicts/scan'),

  // AI Actions
  getAIActions: (limit?: number) =>
    request<AIAction[]>(`/ai-actions?limit=${limit || 20}`),

  // Digest
  getDailyDigest: (hours?: number) =>
    request<DailyDigest>(`/digest?hours=${hours || 48}`),

  // Ask AI
  ask: (question: string, personId?: number) =>
    request<AskResponse>('/ask', {
      method: 'POST',
      body: JSON.stringify({ question, person_id: personId }),
    }),

  // Analytics
  getAnalytics: () => request<AnalyticsOverview>('/analytics/overview'),

  // Process all
  processAll: () =>
    request<{ processed: number }>('/process-all', { method: 'POST' }),

  // ─── Chief Agent ──────────────────────────────────────────
  getChiefDashboard: () => request<Record<string, unknown>>('/chief/dashboard'),

  getChiefSituation: () => request<Record<string, unknown>>('/chief/situation'),

  chiefDecide: (data: { title: string; description: string; category: string; severity: string }) =>
    request<Record<string, unknown>>('/chief/decide', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  chiefEmail: (data: { subject: string; body: string; from_addr: string }) =>
    request<Record<string, unknown>>('/chief/email', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  chiefHealthCheck: () =>
    request<Record<string, unknown>>('/chief/health-check', { method: 'POST' }),

  getChiefDecisions: (status?: string) =>
    request<ChiefDecision[]>(status ? `/chief/decisions?status=${status}` : '/chief/decisions'),

  // ─── Gamification ─────────────────────────────────────────
  getLeaderboard: (period?: string, limit?: number) => {
    const params = new URLSearchParams();
    if (period) params.set('period', period);
    if (limit) params.set('limit', String(limit));
    return request<LeaderboardEntry[]>(`/gamification/leaderboard?${params}`);
  },

  getTeamLeaderboard: () => request<TeamLeaderboardEntry[]>('/gamification/team-leaderboard'),

  getBadges: () => request<BadgeInfo[]>('/gamification/badges'),

  getPersonGamification: (id: number) =>
    request<Record<string, unknown>>(`/gamification/person/${id}/stats`),

  recalculateXP: () =>
    request<Record<string, unknown>>('/gamification/recalculate', { method: 'POST' }),

  // ─── Email Logs ───────────────────────────────────────────
  getEmailLogs: (limit?: number) =>
    request<EmailLogEntry[]>(`/email-logs?limit=${limit || 50}`),

  // ─── Team Connections ─────────────────────────────────────
  getTeamConnections: () => request<TeamConnection[]>('/team-connections'),

  // ─── Datasets ─────────────────────────────────────────────
  getDatasets: () => request<DatasetMetaInfo[]>('/datasets'),
};
