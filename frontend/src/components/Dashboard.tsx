import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { AnalyticsOverview, DailyDigest, AIAction, ViewType } from '../types';
import {
  Users, MessageSquare, BookOpen, Scale, AlertTriangle,
  Zap, TrendingUp, ArrowRight, Brain, Activity
} from 'lucide-react';
import { MarkdownRenderer } from './MarkdownRenderer';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';

interface DashboardProps {
  onNavigate: (view: ViewType) => void;
}

export function Dashboard({ onNavigate }: DashboardProps) {
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [digest, setDigest] = useState<DailyDigest | null>(null);
  const [actions, setActions] = useState<AIAction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.getAnalytics(),
      api.getDailyDigest(48),
      api.getAIActions(10),
    ]).then(([a, d, ac]) => {
      setAnalytics(a);
      setDigest(d);
      setActions(ac);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <Brain size={48} className="text-indigo-500 animate-pulse mx-auto mb-4" />
          <p className="text-gray-400">NexusAI is analyzing your organization...</p>
        </div>
      </div>
    );
  }

  const stats = [
    { label: 'People', value: analytics?.total_people ?? 0, icon: <Users size={20} />, color: 'text-blue-400', bg: 'bg-blue-500/10' },
    { label: 'Messages', value: analytics?.total_messages ?? 0, icon: <MessageSquare size={20} />, color: 'text-green-400', bg: 'bg-green-500/10' },
    { label: 'Knowledge Items', value: analytics?.total_knowledge ?? 0, icon: <BookOpen size={20} />, color: 'text-purple-400', bg: 'bg-purple-500/10' },
    { label: 'Decisions', value: analytics?.total_decisions ?? 0, icon: <Scale size={20} />, color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
    { label: 'Open Conflicts', value: analytics?.open_conflicts ?? 0, icon: <AlertTriangle size={20} />, color: 'text-red-400', bg: 'bg-red-500/10' },
    { label: 'AI Actions', value: analytics?.total_ai_actions ?? 0, icon: <Zap size={20} />, color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
  ];

  const channelData = Object.entries(analytics?.channel_distribution ?? {}).map(
    ([name, value]) => ({ name, value })
  );

  const COLORS = ['#6366f1', '#8b5cf6', '#3b82f6', '#10b981', '#f59e0b'];

  const actionTypeColors: Record<string, string> = {
    route: 'text-blue-400 bg-blue-500/10',
    amplify: 'text-green-400 bg-green-500/10',
    flag: 'text-red-400 bg-red-500/10',
    summarize: 'text-purple-400 bg-purple-500/10',
    restrict: 'text-yellow-400 bg-yellow-500/10',
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Organizational Intelligence</h1>
          <p className="text-gray-400 text-sm mt-1">
            Real-time overview of your organization's communication and knowledge
          </p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-green-500/10 border border-green-500/20">
          <Activity size={14} className="text-green-400" />
          <span className="text-green-400 text-xs font-medium">Live</span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="glow-card rounded-xl p-4">
            <div className={`w-10 h-10 rounded-lg ${stat.bg} flex items-center justify-center ${stat.color} mb-3`}>
              {stat.icon}
            </div>
            <div className="text-2xl font-bold text-white">{stat.value}</div>
            <div className="text-xs text-gray-500 mt-1">{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Daily Digest */}
      {digest && (
        <div className="glow-card rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <Brain size={20} className="text-indigo-400" />
            <h2 className="text-lg font-semibold text-white">AI Daily Digest</h2>
            <span className="text-xs text-gray-500 ml-auto">{digest.date}</span>
          </div>
          <MarkdownRenderer content={digest.summary} className="text-gray-300 text-sm leading-relaxed" />

          {digest.key_decisions.length > 0 && (
            <div className="mt-4">
              <h3 className="text-xs font-semibold text-indigo-400 uppercase tracking-wider mb-2">
                Key Decisions
              </h3>
              <div className="space-y-2">
                {digest.key_decisions.map((d, i) => (
                  <div key={i} className="flex items-start gap-2 text-sm text-gray-300">
                    <Scale size={14} className="text-yellow-400 mt-0.5 flex-shrink-0" />
                    {d}
                  </div>
                ))}
              </div>
            </div>
          )}

          {digest.top_topics.length > 0 && (
            <div className="mt-4">
              <h3 className="text-xs font-semibold text-indigo-400 uppercase tracking-wider mb-2">
                Top Topics
              </h3>
              <div className="flex flex-wrap gap-2">
                {digest.top_topics.map((t) => (
                  <span
                    key={t.topic}
                    className="px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs"
                  >
                    {t.topic} ({t.count})
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Team Activity */}
        <div className="glow-card rounded-xl p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <TrendingUp size={20} className="text-indigo-400" />
            Team Activity
          </h2>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={analytics?.team_activity ?? []}>
              <XAxis dataKey="team" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} />
              <Tooltip
                contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }}
                labelStyle={{ color: '#e2e8f0' }}
              />
              <Bar dataKey="messages" radius={[4, 4, 0, 0]}>
                {(analytics?.team_activity ?? []).map((entry, i) => (
                  <Cell key={i} fill={entry.color || COLORS[i % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Channel Distribution */}
        <div className="glow-card rounded-xl p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <MessageSquare size={20} className="text-indigo-400" />
            Communication Channels
          </h2>
          <div className="flex items-center justify-center">
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={channelData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {channelData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }}
                  labelStyle={{ color: '#e2e8f0' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-3 mt-2">
            {channelData.map((c, i) => (
              <div key={c.name} className="flex items-center gap-1.5 text-xs text-gray-400">
                <div className="w-2 h-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                {c.name} ({c.value})
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* AI Actions Feed */}
      <div className="glow-card rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Zap size={20} className="text-yellow-400" />
            AI Agent Activity
          </h2>
          <button
            onClick={() => onNavigate('assistant')}
            className="flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 transition"
          >
            Ask AI <ArrowRight size={12} />
          </button>
        </div>
        <div className="space-y-3">
          {actions.slice(0, 6).map((action) => (
            <div key={action.id} className="flex items-start gap-3 p-3 rounded-lg bg-gray-900/50 border border-gray-800/50">
              <div className={`px-2 py-1 rounded text-[10px] font-semibold uppercase ${actionTypeColors[action.action_type] || 'text-gray-400 bg-gray-500/10'}`}>
                {action.action_type}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-300">{action.description}</p>
                <p className="text-xs text-gray-500 mt-1">
                  Agent: {action.agent} · {new Date(action.created_at).toLocaleTimeString()}
                </p>
              </div>
              <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                action.status === 'executed' ? 'bg-green-500/10 text-green-400' :
                action.status === 'pending' ? 'bg-yellow-500/10 text-yellow-400' :
                'bg-gray-500/10 text-gray-400'
              }`}>
                {action.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Navigation */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { view: 'graph' as ViewType, label: 'Knowledge Graph', desc: 'Explore organizational knowledge', icon: <Network size={24} /> },
          { view: 'stakeholders' as ViewType, label: 'Stakeholder Map', desc: 'See who influences whom', icon: <Users size={24} /> },
          { view: 'flow' as ViewType, label: 'Comm Flow', desc: 'Visualize information flow', icon: <GitBranch size={24} /> },
          { view: 'assistant' as ViewType, label: 'Ask AI', desc: 'Query organizational intelligence', icon: <Brain size={24} /> },
        ].map((item) => (
          <button
            key={item.view}
            onClick={() => onNavigate(item.view)}
            className="glow-card rounded-xl p-5 text-left group hover:border-indigo-500/40 transition-all"
          >
            <div className="text-indigo-400 mb-3 group-hover:scale-110 transition-transform">
              {item.icon}
            </div>
            <h3 className="text-sm font-semibold text-white">{item.label}</h3>
            <p className="text-xs text-gray-500 mt-1">{item.desc}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

// Re-export icons used in nav items
import { Network, GitBranch } from 'lucide-react';
