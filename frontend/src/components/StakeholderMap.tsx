import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { StakeholderInfo } from '../types';
import { Users, Crown, ArrowUpRight, ArrowDownLeft, Link2, Star, Info, HelpCircle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

export function StakeholderMap() {
  const [data, setData] = useState<{
    stakeholders: StakeholderInfo[];
    total_people: number;
    total_connections: number;
    key_connectors: string[];
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getStakeholders().then((d) => {
      setData(d);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Users size={48} className="text-emerald-600 animate-pulse" />
      </div>
    );
  }

  if (!data) return null;

  const influenceColors = (score: number) => {
    if (score > 0.3) return { text: 'text-amber-700', bg: 'bg-amber-100', border: 'border-amber-200' };
    if (score > 0.15) return { text: 'text-emerald-700', bg: 'bg-emerald-100', border: 'border-emerald-200' };
    return { text: 'text-slate-600', bg: 'bg-slate-100', border: 'border-slate-200' };
  };

  const teamColors: Record<string, string> = {
    Engineering: '#2563eb',
    Product: '#0ea5a5',
    Design: '#f97316',
    Sales: '#10b981',
    Marketing: '#f59e0b',
    Operations: '#64748b',
    Executive: '#ef4444',
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 flex items-center gap-2">
          <Users size={22} className="text-emerald-600" />
          Stakeholder Constellation
        </h1>
        <p className="text-slate-500 text-sm mt-1">
          Influence, brokerage, and signal carriers across the org.
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glow-card rounded-xl p-4">
          <div className="text-2xl font-semibold text-slate-900">{data.total_people}</div>
          <div className="text-xs text-slate-500">Total People</div>
        </div>
        <div className="glow-card rounded-xl p-4">
          <div className="text-2xl font-semibold text-slate-900">{data.total_connections}</div>
          <div className="text-xs text-slate-500">Connections</div>
        </div>
        <div className="glow-card rounded-xl p-4">
          <div className="flex items-center gap-2">
            <Crown size={18} className="text-amber-600" />
            <span className="text-sm font-semibold text-slate-900">Key Connectors</span>
          </div>
          <div className="text-sm text-amber-700 mt-1">
            {data.key_connectors.join(', ')}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Legend / Key */}
        <div className="lg:col-span-2 glow-card rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
            <HelpCircle size={16} className="text-slate-500" />
            How to Read This Map
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-1.5 text-slate-700 font-semibold mb-1">
                <Star size={12} className="text-amber-500" /> Influence Score
              </div>
              <p className="text-slate-500">Composite measure of how much this person shapes information flow. Based on degree centrality and betweenness. Higher = more organizational influence.</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-1.5 text-slate-700 font-semibold mb-1">
                <Link2 size={12} className="text-slate-600" /> Degree
              </div>
              <p className="text-slate-500">Total number of unique people this person communicates with (both sending and receiving). Higher degree = more connected.</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-1.5 text-slate-700 font-semibold mb-1">
                <ArrowDownLeft size={12} className="text-emerald-600" /> Inbound
              </div>
              <p className="text-slate-500">Number of unique people who send messages TO this person. High inbound = this person is sought out for information or decisions.</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-1.5 text-slate-700 font-semibold mb-1">
                <ArrowUpRight size={12} className="text-blue-600" /> Outbound
              </div>
              <p className="text-slate-500">Number of unique people this person sends messages TO. High outbound = active communicator who broadcasts information widely.</p>
            </div>
          </div>
          <div className="mt-3 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
            <strong>Betweenness Centrality</strong> measures how often a person sits on the shortest path between two other people. High betweenness = critical bridge connector. If this person leaves, information flow breaks.
          </div>
        </div>

        {/* Influence Chart */}
        <div className="glow-card rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <Star size={18} className="text-amber-600" />
            Influence Score
          </h2>
          <ResponsiveContainer width="100%" height={350}>
            <BarChart data={data.stakeholders} layout="vertical">
              <XAxis type="number" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} />
              <YAxis
                type="category"
                dataKey="name"
                width={120}
                tick={{ fill: '#64748b', fontSize: 11 }}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}
                labelStyle={{ color: '#0f172a' }}
                formatter={(value: number) => [value.toFixed(3), 'Influence']}
              />
              <Bar dataKey="influence_score" radius={[0, 4, 4, 0]}>
                {data.stakeholders.map((s, i) => (
                  <Cell key={i} fill={teamColors[s.team] || '#0ea5a5'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Stakeholder Cards */}
        <div className="space-y-3 max-h-[500px] overflow-y-auto">
          {data.stakeholders.map((s, rank) => {
            const colors = influenceColors(s.influence_score);
            return (
              <div key={s.id} className={`glow-card rounded-xl p-4 border ${colors.border}`}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm"
                      style={{ background: teamColors[s.team] || '#0ea5a5' }}
                    >
                      {rank + 1}
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{s.name}</div>
                      <div className="text-xs text-slate-500">{s.role} - {s.team}</div>
                    </div>
                  </div>
                  <div className={`px-2 py-1 rounded-full text-xs font-bold ${colors.text} ${colors.bg}`}>
                    {(s.influence_score * 100).toFixed(0)}%
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 mt-3">
                  <div className="text-center group relative">
                    <div className="flex items-center justify-center gap-1 text-xs text-slate-500">
                      <Link2 size={10} /> Degree
                    </div>
                    <div className="text-sm font-semibold text-slate-900">{s.degree}</div>
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 rounded-lg bg-slate-900 text-white text-[10px] w-40 text-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                      Total unique connections (people who send to or receive from this person)
                    </div>
                  </div>
                  <div className="text-center group relative">
                    <div className="flex items-center justify-center gap-1 text-xs text-slate-500">
                      <ArrowDownLeft size={10} /> Inbound
                    </div>
                    <div className="text-sm font-semibold text-emerald-600">{s.in_degree}</div>
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 rounded-lg bg-slate-900 text-white text-[10px] w-40 text-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                      People who send messages TO this person — sought out as authority or decision-maker
                    </div>
                  </div>
                  <div className="text-center group relative">
                    <div className="flex items-center justify-center gap-1 text-xs text-slate-500">
                      <ArrowUpRight size={10} /> Outbound
                    </div>
                    <div className="text-sm font-semibold text-blue-600">{s.out_degree}</div>
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 rounded-lg bg-slate-900 text-white text-[10px] w-40 text-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                      People this person sends TO — active broadcaster of information and directives
                    </div>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                    <span>Betweenness Centrality</span>
                    <span>{(s.betweenness * 100).toFixed(1)}%</span>
                  </div>
                  <div className="h-1 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.min(s.betweenness * 200, 100)}%`,
                        background: teamColors[s.team] || '#0ea5a5',
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
