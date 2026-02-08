import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { CommunicationFlow as CommunicationFlowType } from '../types';
import { GitBranch, ArrowRight, BarChart3 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

export function CommunicationFlow() {
  const [flow, setFlow] = useState<CommunicationFlowType | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getCommunicationFlow().then((d) => {
      setFlow(d);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <GitBranch size={48} className="text-emerald-600 animate-pulse" />
      </div>
    );
  }

  if (!flow) return null;

  const teamColors: Record<string, string> = {
    Engineering: '#2563eb',
    Product: '#0ea5a5',
    Design: '#f97316',
    Sales: '#10b981',
    Marketing: '#f59e0b',
    Operations: '#64748b',
    Executive: '#ef4444',
  };

  const maxVolume = Math.max(
    ...flow.cross_team_flows.map((f) => f.volume),
    ...flow.internal_communication.map((f) => f.volume),
    1
  );

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 flex items-center gap-2">
          <GitBranch size={22} className="text-emerald-600" />
          Communication Flow
        </h1>
        <p className="text-slate-500 text-sm mt-1">
          Visualize how information moves between teams.
        </p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glow-card rounded-xl p-4">
          <div className="text-2xl font-semibold text-blue-600">{flow.total_cross_team}</div>
          <div className="text-xs text-slate-500">Cross-Team Messages</div>
        </div>
        <div className="glow-card rounded-xl p-4">
          <div className="text-2xl font-semibold text-emerald-600">{flow.total_internal}</div>
          <div className="text-xs text-slate-500">Internal Team Messages</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Cross-team flows */}
        <div className="glow-card rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <ArrowRight size={18} className="text-blue-600" />
            Cross-Team Communication
          </h2>
          <div className="space-y-3">
            {flow.cross_team_flows.map((f, i) => {
              const width = (f.volume / maxVolume) * 100;
              return (
                <div key={i} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ background: teamColors[f.source] || '#0ea5a5' }}
                      />
                      <span className="text-slate-700">{f.source}</span>
                      <ArrowRight size={10} className="text-slate-400" />
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ background: teamColors[f.target] || '#0ea5a5' }}
                      />
                      <span className="text-slate-700">{f.target}</span>
                    </div>
                    <span className="text-slate-500 font-mono">{f.volume}</span>
                  </div>
                  <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${width}%`,
                        background: `linear-gradient(90deg, ${teamColors[f.source] || '#0ea5a5'}, ${teamColors[f.target] || '#0ea5a5'})`,
                        opacity: 0.9,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Internal communication */}
        <div className="glow-card rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <BarChart3 size={18} className="text-emerald-600" />
            Internal Team Communication
          </h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={flow.internal_communication} layout="vertical">
              <XAxis type="number" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} />
              <YAxis
                type="category"
                dataKey="team"
                width={100}
                tick={{ fill: '#64748b', fontSize: 11 }}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}
                labelStyle={{ color: '#0f172a' }}
              />
              <Bar dataKey="volume" radius={[0, 4, 4, 0]}>
                {flow.internal_communication.map((entry, i) => (
                  <Cell key={i} fill={teamColors[entry.team] || '#0ea5a5'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Flow Visualization */}
      <div className="glow-card rounded-xl p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">Information Flow Map</h2>
        <div className="relative">
          <svg viewBox="0 0 600 400" className="w-full h-[400px]">
            <defs>
              <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e2e8f0" strokeWidth="0.6" />
              </pattern>
            </defs>
            <rect width="600" height="400" fill="url(#grid)" />

            {(() => {
              const teams = [...new Set([
                ...flow.cross_team_flows.map((f) => f.source),
                ...flow.cross_team_flows.map((f) => f.target),
                ...flow.internal_communication.map((f) => f.team),
              ])];

              const positions: Record<string, { x: number; y: number }> = {};
              teams.forEach((team, i) => {
                const angle = (2 * Math.PI * i) / teams.length - Math.PI / 2;
                positions[team] = {
                  x: 300 + 160 * Math.cos(angle),
                  y: 200 + 130 * Math.sin(angle),
                };
              });

              return (
                <>
                  {flow.cross_team_flows.map((f, i) => {
                    const src = positions[f.source];
                    const tgt = positions[f.target];
                    if (!src || !tgt) return null;
                    const thickness = Math.max(1, (f.volume / maxVolume) * 8);
                    return (
                      <g key={`flow-${i}`}>
                        <line
                          x1={src.x}
                          y1={src.y}
                          x2={tgt.x}
                          y2={tgt.y}
                          stroke={teamColors[f.source] || '#0ea5a5'}
                          strokeWidth={thickness}
                          strokeOpacity={0.3}
                          strokeLinecap="round"
                        />
                        <circle
                          cx={(src.x + tgt.x * 2) / 3}
                          cy={(src.y + tgt.y * 2) / 3}
                          r={3}
                          fill={teamColors[f.source] || '#0ea5a5'}
                          opacity={0.6}
                        />
                        <text
                          x={(src.x + tgt.x) / 2}
                          y={(src.y + tgt.y) / 2 - 8}
                          textAnchor="middle"
                          fill="#64748b"
                          fontSize="10"
                        >
                          {f.volume}
                        </text>
                      </g>
                    );
                  })}

                  {teams.map((team) => {
                    const pos = positions[team];
                    if (!pos) return null;
                    const internal = flow.internal_communication.find(
                      (f) => f.team === team
                    );
                    const nodeSize = 20 + (internal?.volume || 0) * 2;
                    return (
                      <g key={`team-${team}`}>
                        <circle
                          cx={pos.x}
                          cy={pos.y}
                          r={nodeSize + 10}
                          fill={teamColors[team] || '#0ea5a5'}
                          opacity={0.12}
                        />
                        <circle
                          cx={pos.x}
                          cy={pos.y}
                          r={nodeSize}
                          fill={teamColors[team] || '#0ea5a5'}
                          opacity={0.75}
                          stroke={teamColors[team] || '#0ea5a5'}
                          strokeWidth={2}
                          strokeOpacity={0.3}
                        />
                        <text
                          x={pos.x}
                          y={pos.y + nodeSize + 16}
                          textAnchor="middle"
                          fill="#0f172a"
                          fontSize="12"
                          fontWeight="600"
                        >
                          {team}
                        </text>
                        <text
                          x={pos.x}
                          y={pos.y + 4}
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="11"
                          fontWeight="700"
                        >
                          {internal?.volume || 0}
                        </text>
                      </g>
                    );
                  })}
                </>
              );
            })()}
          </svg>
        </div>
      </div>
    </div>
  );
}
