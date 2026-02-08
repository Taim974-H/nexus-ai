import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { AnalyticsOverview, DailyDigest, AIAction, ViewType } from '../types';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Brain,
  Database,
  Flag,
  Globe2,
  Mic,
  Radar,
  Sparkles,
  Target,
  Trophy,
  Users,
  Workflow,
  Zap,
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

  const clamp = (value: number, min = 0, max = 100) => Math.min(max, Math.max(min, value));

  const totalPeople = analytics?.total_people ?? 0;
  const totalMessages = analytics?.total_messages ?? 0;
  const totalKnowledge = analytics?.total_knowledge ?? 0;
  const totalDecisions = analytics?.total_decisions ?? 0;
  const openConflicts = analytics?.open_conflicts ?? 0;
  const totalActions = analytics?.total_ai_actions ?? 0;

  const signalClarity = clamp(Math.round((1 - openConflicts / Math.max(1, totalKnowledge)) * 100));
  const routingCoverage = clamp(Math.round((totalActions / Math.max(1, totalMessages)) * 120));
  const memoryFreshness = clamp(Math.round(((digest?.new_knowledge ?? 0) / Math.max(1, digest?.messages_processed ?? 1)) * 220));
  const decisionVelocity = clamp(Math.round((totalDecisions / Math.max(1, totalMessages)) * 240));
  const alignmentScore = Math.round((signalClarity + routingCoverage + memoryFreshness + decisionVelocity) / 4);

  const xp = totalKnowledge * 42 + totalMessages * 3 + totalDecisions * 60;
  const level = Math.max(1, Math.floor(xp / 300) + 1);
  const nextLevelXp = (level + 1) * 300;
  const levelProgress = clamp(Math.round((xp / nextLevelXp) * 100));
  const streakDays = clamp(Math.round((totalActions / Math.max(1, totalPeople)) * 3), 2, 14);

  const stats = [
    { label: 'People', value: totalPeople, icon: <Users size={18} />, accent: 'text-slate-900' },
    { label: 'Signals', value: totalMessages, icon: <Workflow size={18} />, accent: 'text-emerald-600' },
    { label: 'Truth Items', value: totalKnowledge, icon: <BookOpen size={18} />, accent: 'text-amber-600' },
    { label: 'Decisions', value: totalDecisions, icon: <Target size={18} />, accent: 'text-cyan-700' },
    { label: 'Conflicts', value: openConflicts, icon: <Flag size={18} />, accent: 'text-rose-600' },
    { label: 'Agent Actions', value: totalActions, icon: <Zap size={18} />, accent: 'text-emerald-600' },
  ];

  const channelData = Object.entries(analytics?.channel_distribution ?? {}).map(
    ([name, value]) => ({ name, value })
  );

  const COLORS = ['#0ea5a5', '#f59e0b', '#2563eb', '#10b981', '#f97316'];

  const actionTypeColors: Record<string, string> = {
    route: 'text-emerald-700 bg-emerald-100',
    amplify: 'text-cyan-700 bg-cyan-100',
    flag: 'text-rose-700 bg-rose-100',
    summarize: 'text-amber-700 bg-amber-100',
    restrict: 'text-slate-700 bg-slate-100',
  };

  const questions = [
    'Who needs to know this?',
    'What is the current truth?',
    'What just changed?',
    'Where is knowledge blocked or duplicated?',
  ];

  const questBoard = [
    {
      title: openConflicts > 0 ? `Resolve ${openConflicts} signal collisions` : 'Maintain zero conflict state',
      tag: openConflicts > 0 ? 'Priority' : 'Clear',
    },
    {
      title: digest?.key_decisions?.[0]
        ? `Route decision: ${digest.key_decisions[0]}`
        : 'Route the latest strategic decision',
      tag: 'Route',
    },
    {
      title: digest?.top_topics?.[0]?.topic
        ? `Refresh context for ${digest.top_topics[0].topic}`
        : 'Refresh context for top topic',
      tag: 'Refresh',
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <Brain size={48} className="text-emerald-600 animate-pulse mx-auto mb-4" />
          <p className="text-slate-500">NexusAI is mapping signal flow...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-6 reveal">
        <div className="glow-card rounded-2xl p-6">
          <p className="kicker">Organizational Intelligence</p>
          <h1 className="font-display text-3xl lg:text-4xl text-slate-900 mt-3 leading-tight">
            The brain behind<br />how your company <span className="text-teal-600">thinks</span>
          </h1>
          <p className="text-slate-600 text-sm leading-relaxed mt-3 max-w-md">
            Not a chatbot. Not a feed. A living intelligence layer that observes communication flow,
            auto-resolves conflicts, and routes truth — so humans only see what matters.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              onClick={() => onNavigate('assistant')}
              className="btn-primary px-4 py-2 rounded-xl text-sm font-semibold"
            >
              Open Command Bridge
            </button>
            <button
              onClick={() => onNavigate('knowledge')}
              className="btn-ghost px-4 py-2 rounded-xl text-sm font-semibold"
            >
              View Truth Ledger
            </button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {['Sees all comms', 'Routes signal', 'Maintains memory', 'Protects attention'].map((label) => (
              <span key={label} className="status-chip">
                <Radar size={10} />
                {label}
              </span>
            ))}
          </div>
        </div>

        <div className="ink-card rounded-2xl p-6">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-emerald-200">Alignment Score</p>
              <div className="font-display text-4xl mt-2">{alignmentScore}%</div>
              <p className="muted text-xs mt-1">Signal, truth, routing, velocity</p>
            </div>
            <div className="text-right">
              <div className="text-xs text-emerald-200 uppercase tracking-[0.2em]">Level</div>
              <div className="text-2xl font-semibold">{level}</div>
            </div>
          </div>

          <div className="mt-5 space-y-3 text-xs">
            {[
              { label: 'Signal clarity', value: signalClarity, tone: 'bg-emerald-400' },
              { label: 'Routing coverage', value: routingCoverage, tone: 'bg-cyan-400' },
              { label: 'Memory freshness', value: memoryFreshness, tone: 'bg-amber-400' },
              { label: 'Decision velocity', value: decisionVelocity, tone: 'bg-sky-400' },
            ].map((item) => (
              <div key={item.label}>
                <div className="flex items-center justify-between muted">
                  <span>{item.label}</span>
                  <span>{item.value}%</span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-slate-700/70 overflow-hidden">
                  <div className={`h-full ${item.tone}`} style={{ width: `${item.value}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 p-3 rounded-xl bg-white/5 border border-white/10">
            <div className="flex items-center justify-between text-xs muted">
              <span>Org XP</span>
              <span>{xp.toLocaleString()} / {nextLevelXp.toLocaleString()}</span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-slate-700/70 overflow-hidden">
              <div className="h-full bg-emerald-400" style={{ width: `${levelProgress}%` }} />
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] muted">
              <span>{streakDays}-day focus streak</span>
              <span>Next level in {Math.max(0, nextLevelXp - xp)} XP</span>
            </div>
          </div>
        </div>
      </section>

      {/* Core questions + Quest board */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 reveal" style={{ animationDelay: '0.05s' }}>
        <div className="glow-card rounded-2xl p-6 lg:col-span-2">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="kicker">System Questions</p>
              <h2 className="text-lg font-semibold text-slate-900 mt-2">Always-on intelligence prompts</h2>
              <p className="text-sm text-slate-600 mt-2">
                The agent answers these on every signal so humans only see what matters.
              </p>
            </div>
            <button
              onClick={() => onNavigate('assistant')}
              className="text-xs font-semibold text-emerald-700 flex items-center gap-1"
            >
              Route to Command Bridge <ArrowRight size={12} />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
            {questions.map((q) => (
              <button
                key={q}
                onClick={() => {
                  localStorage.setItem('nexusai_prefill', q);
                  onNavigate('assistant');
                }}
                className="signal-card rounded-xl p-4 text-left text-sm font-semibold text-slate-800 hover:border-emerald-300 transition"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="glow-card rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <Trophy size={18} className="text-amber-500" />
            <h3 className="text-lg font-semibold text-slate-900">Quest Board</h3>
          </div>
          <div className="space-y-3 text-sm">
            {questBoard.map((quest) => (
              <div key={quest.title} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{quest.tag}</span>
                  <Sparkles size={12} className="text-emerald-500" />
                </div>
                <p className="mt-2 text-slate-800 font-semibold">{quest.title}</p>
              </div>
            ))}
            <div className="mt-3 text-xs text-slate-500">
              XP rewards stack when conflicts close and decisions route cleanly.
            </div>
          </div>
        </div>
      </section>

      {/* Telemetry */}
      <section className="glow-card rounded-2xl p-6 reveal" style={{ animationDelay: '0.1s' }}>
        <div className="flex items-center justify-between">
          <div>
            <p className="kicker">Telemetry</p>
            <h2 className="text-lg font-semibold text-slate-900 mt-2">Live organizational signal</h2>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200">
            <Activity size={14} className="text-emerald-600" />
            <span className="text-emerald-700 text-xs font-semibold">Live</span>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mt-5">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className={`w-9 h-9 rounded-lg bg-white flex items-center justify-center ${stat.accent} mb-3`}>
                {stat.icon}
              </div>
              <div className="text-2xl font-semibold text-slate-900">{stat.value}</div>
              <div className="text-xs text-slate-500 mt-1">{stat.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Digest + Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 reveal" style={{ animationDelay: '0.15s' }}>
        <div className="glow-card rounded-2xl p-6 lg:col-span-2">
          <div className="flex items-center gap-2 mb-4">
            <Brain size={18} className="text-emerald-600" />
            <h2 className="text-lg font-semibold text-slate-900">Daily Intelligence Digest</h2>
            <span className="ml-auto text-xs text-slate-500">{digest?.date}</span>
          </div>
          {digest ? (
            <>
              <MarkdownRenderer content={digest.summary} className="text-slate-700 text-sm leading-relaxed" />
              {digest.key_decisions.length > 0 && (
                <div className="mt-4">
                  <h3 className="text-xs font-semibold text-emerald-700 uppercase tracking-widest mb-2">
                    Key Decisions
                  </h3>
                  <div className="space-y-2">
                    {digest.key_decisions.map((d, i) => (
                      <div key={i} className="flex items-start gap-2 text-sm text-slate-700">
                        <Target size={12} className="text-amber-500 mt-0.5 flex-shrink-0" />
                        {d}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {digest.top_topics.length > 0 && (
                <div className="mt-4">
                  <h3 className="text-xs font-semibold text-emerald-700 uppercase tracking-widest mb-2">
                    Top Topics
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {digest.top_topics.map((t) => (
                      <span
                        key={t.topic}
                        className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs"
                      >
                        {t.topic} ({t.count})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-slate-500">No digest available.</p>
          )}
        </div>

        <div className="glow-card rounded-2xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <Globe2 size={18} className="text-cyan-600" />
            Channel Mix
          </h2>
          <div className="flex items-center justify-center">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={channelData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {channelData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}
                  labelStyle={{ color: '#0f172a' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-3 mt-2">
            {channelData.map((c, i) => (
              <div key={c.name} className="flex items-center gap-1.5 text-xs text-slate-500">
                <div className="w-2 h-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                {c.name} ({c.value})
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Team Activity + Orchestration */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 reveal" style={{ animationDelay: '0.2s' }}>
        <div className="glow-card rounded-2xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <Activity size={18} className="text-emerald-600" />
            Team Momentum
          </h2>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={analytics?.team_activity ?? []}>
              <XAxis dataKey="team" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} />
              <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} />
              <Tooltip
                contentStyle={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}
                labelStyle={{ color: '#0f172a' }}
              />
              <Bar dataKey="messages" radius={[4, 4, 0, 0]}>
                {(analytics?.team_activity ?? []).map((entry, i) => (
                  <Cell key={i} fill={entry.color || COLORS[i % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="glow-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Zap size={18} className="text-amber-500" />
              Orchestration Stream
            </h2>
            <button
              onClick={() => onNavigate('assistant')}
              className="flex items-center gap-1 text-xs text-emerald-700 hover:text-emerald-600 transition"
            >
              Open Command Bridge <ArrowRight size={12} />
            </button>
          </div>
          <div className="space-y-3">
            {actions.slice(0, 6).map((action) => (
              <div key={action.id} className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className={`px-2 py-1 rounded text-[10px] font-semibold uppercase ${actionTypeColors[action.action_type] || 'text-slate-600 bg-slate-100'}`}>
                  {action.action_type}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-700">{action.description}</p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Agent: {action.agent} - {new Date(action.created_at).toLocaleTimeString()}
                  </p>
                </div>
                <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                  action.status === 'executed' ? 'bg-emerald-100 text-emerald-700' :
                  action.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                  'bg-slate-100 text-slate-500'
                }`}>
                  {action.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 reveal" style={{ animationDelay: '0.25s' }}>
        <div className="glow-card rounded-2xl p-6 lg:col-span-2">
          <div className="flex items-center gap-2 mb-4">
            <Brain size={18} className="text-emerald-600" />
            <h2 className="text-lg font-semibold text-slate-900">Intelligence Layer Capabilities</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            {[
              { title: 'Map information flow', desc: 'Tracks dependencies across teams in real time.' },
              { title: 'Stakeholder map + knowledge graph', desc: 'Shows who influences truth and where it moves.' },
              { title: 'Living source of truth', desc: 'Versioned memory that updates continuously.' },
              { title: 'Route and restrict signal', desc: 'Amplifies what matters, throttles noise.' },
              { title: 'Multimodal operations', desc: 'Works across text, voice, and visual surfaces.' },
              { title: 'Multi-agent governance', desc: 'Memory, critic, coordinator, summarizer.' },
            ].map((cap) => (
              <div key={cap.title} className="p-4 rounded-xl border border-slate-200 bg-white">
                <h3 className="font-semibold text-slate-900">{cap.title}</h3>
                <p className="text-xs text-slate-500 mt-2">{cap.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="glow-card rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <Database size={16} className="text-amber-600" />
              <h3 className="text-sm font-semibold text-slate-900">Real Data Sources</h3>
            </div>
            <ul className="text-xs text-slate-600 space-y-2">
              <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Enron Email Dataset — real corporate email data</li>
              <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-blue-500" /> SNAP EU Email Network — university email topology</li>
              <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-purple-500" /> Public Mailing Lists — threaded open-source discussions</li>
            </ul>
          </div>

          <div className="glow-card rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <Mic size={16} className="text-emerald-600" />
              <h3 className="text-sm font-semibold text-slate-900">Interfaces</h3>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              {['Voice', 'Text', 'Mobile', 'Visual'].map((mode) => (
                <span key={mode} className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                  {mode}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
