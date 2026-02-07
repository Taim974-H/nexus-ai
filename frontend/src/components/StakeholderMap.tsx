import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { StakeholderInfo } from '../types';
import { Users, Crown, ArrowUpRight, ArrowDownLeft, Link2, Star } from 'lucide-react';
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
        <Users size={48} className="text-indigo-500 animate-pulse" />
      </div>
    );
  }

  if (!data) return null;

  const influenceColors = (score: number) => {
    if (score > 0.3) return { text: 'text-yellow-400', bg: 'bg-yellow-500/10', border: 'border-yellow-500/20' };
    if (score > 0.15) return { text: 'text-indigo-400', bg: 'bg-indigo-500/10', border: 'border-indigo-500/20' };
    return { text: 'text-gray-400', bg: 'bg-gray-500/10', border: 'border-gray-500/20' };
  };

  const teamColors: Record<string, string> = {
    'Engineering': '#3b82f6', 'Product': '#8b5cf6', 'Design': '#ec4899',
    'Sales': '#10b981', 'Marketing': '#f59e0b', 'Operations': '#6b7280',
    'Executive': '#f97316',
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Users size={24} className="text-indigo-400" />
          Stakeholder Map
        </h1>
        <p className="text-gray-400 text-sm mt-1">
          Who influences whom — key connectors and information brokers
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="glow-card rounded-xl p-4">
          <div className="text-2xl font-bold text-white">{data.total_people}</div>
          <div className="text-xs text-gray-500">Total People</div>
        </div>
        <div className="glow-card rounded-xl p-4">
          <div className="text-2xl font-bold text-white">{data.total_connections}</div>
          <div className="text-xs text-gray-500">Connections</div>
        </div>
        <div className="glow-card rounded-xl p-4">
          <div className="flex items-center gap-2">
            <Crown size={20} className="text-yellow-400" />
            <span className="text-sm font-medium text-white">Key Connectors</span>
          </div>
          <div className="text-sm text-yellow-400 mt-1">
            {data.key_connectors.join(', ')}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Influence Chart */}
        <div className="glow-card rounded-xl p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Star size={18} className="text-yellow-400" />
            Influence Score
          </h2>
          <ResponsiveContainer width="100%" height={350}>
            <BarChart data={data.stakeholders} layout="vertical">
              <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} />
              <YAxis
                type="category"
                dataKey="name"
                width={120}
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }}
                labelStyle={{ color: '#e2e8f0' }}
                formatter={(value: number) => [value.toFixed(3), 'Influence']}
              />
              <Bar dataKey="influence_score" radius={[0, 4, 4, 0]}>
                {data.stakeholders.map((s, i) => (
                  <Cell key={i} fill={teamColors[s.team] || '#6366f1'} />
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
                      style={{ background: teamColors[s.team] || '#6366f1' }}
                    >
                      {rank + 1}
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-white">{s.name}</div>
                      <div className="text-xs text-gray-500">{s.role} · {s.team}</div>
                    </div>
                  </div>
                  <div className={`px-2 py-1 rounded-full text-xs font-bold ${colors.text} ${colors.bg}`}>
                    {(s.influence_score * 100).toFixed(0)}%
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 mt-3">
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1 text-xs text-gray-500">
                      <Link2 size={10} /> Degree
                    </div>
                    <div className="text-sm font-semibold text-white">{s.degree}</div>
                  </div>
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1 text-xs text-gray-500">
                      <ArrowDownLeft size={10} /> Inbound
                    </div>
                    <div className="text-sm font-semibold text-green-400">{s.in_degree}</div>
                  </div>
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1 text-xs text-gray-500">
                      <ArrowUpRight size={10} /> Outbound
                    </div>
                    <div className="text-sm font-semibold text-blue-400">{s.out_degree}</div>
                  </div>
                </div>

                {/* Betweenness indicator */}
                <div className="mt-3">
                  <div className="flex justify-between text-[10px] text-gray-500 mb-1">
                    <span>Betweenness Centrality</span>
                    <span>{(s.betweenness * 100).toFixed(1)}%</span>
                  </div>
                  <div className="h-1 bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.min(s.betweenness * 200, 100)}%`,
                        background: teamColors[s.team] || '#6366f1',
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
