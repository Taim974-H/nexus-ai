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
        <GitBranch size={48} className="text-indigo-500 animate-pulse" />
      </div>
    );
  }

  if (!flow) return null;

  const teamColors: Record<string, string> = {
    'Engineering': '#3b82f6', 'Product': '#8b5cf6', 'Design': '#ec4899',
    'Sales': '#10b981', 'Marketing': '#f59e0b', 'Operations': '#6b7280',
    'Executive': '#f97316',
  };

  // Build Sankey-like visualization data
  const maxVolume = Math.max(
    ...flow.cross_team_flows.map((f) => f.volume),
    ...flow.internal_communication.map((f) => f.volume),
    1
  );

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <GitBranch size={24} className="text-indigo-400" />
          Communication Flow
        </h1>
        <p className="text-gray-400 text-sm mt-1">
          Visualize how information moves between teams
        </p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-4">
        <div className="glow-card rounded-xl p-4">
          <div className="text-2xl font-bold text-blue-400">{flow.total_cross_team}</div>
          <div className="text-xs text-gray-500">Cross-Team Messages</div>
        </div>
        <div className="glow-card rounded-xl p-4">
          <div className="text-2xl font-bold text-green-400">{flow.total_internal}</div>
          <div className="text-xs text-gray-500">Internal Team Messages</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Cross-team flows */}
        <div className="glow-card rounded-xl p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <ArrowRight size={18} className="text-blue-400" />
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
                        style={{ background: teamColors[f.source] || '#6366f1' }}
                      />
                      <span className="text-gray-300">{f.source}</span>
                      <ArrowRight size={10} className="text-gray-600" />
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ background: teamColors[f.target] || '#6366f1' }}
                      />
                      <span className="text-gray-300">{f.target}</span>
                    </div>
                    <span className="text-gray-400 font-mono">{f.volume}</span>
                  </div>
                  <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${width}%`,
                        background: `linear-gradient(90deg, ${teamColors[f.source] || '#6366f1'}, ${teamColors[f.target] || '#6366f1'})`,
                        opacity: 0.8,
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
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <BarChart3 size={18} className="text-green-400" />
            Internal Team Communication
          </h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={flow.internal_communication} layout="vertical">
              <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} />
              <YAxis
                type="category"
                dataKey="team"
                width={100}
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }}
                labelStyle={{ color: '#e2e8f0' }}
              />
              <Bar dataKey="volume" radius={[0, 4, 4, 0]}>
                {flow.internal_communication.map((entry, i) => (
                  <Cell key={i} fill={teamColors[entry.team] || '#6366f1'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Flow Visualization (Custom) */}
      <div className="glow-card rounded-xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4">Information Flow Map</h2>
        <div className="relative">
          {/* Team nodes arranged in a circle */}
          <svg viewBox="0 0 600 400" className="w-full h-[400px]">
            {/* Background grid */}
            <defs>
              <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#1e293b" strokeWidth="0.5" />
              </pattern>
            </defs>
            <rect width="600" height="400" fill="url(#grid)" />

            {/* Team positions */}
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
                  {/* Flow lines */}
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
                          stroke={teamColors[f.source] || '#6366f1'}
                          strokeWidth={thickness}
                          strokeOpacity={0.3}
                          strokeLinecap="round"
                        />
                        {/* Arrow */}
                        <circle
                          cx={(src.x + tgt.x * 2) / 3}
                          cy={(src.y + tgt.y * 2) / 3}
                          r={3}
                          fill={teamColors[f.source] || '#6366f1'}
                          opacity={0.6}
                        />
                        {/* Volume label */}
                        <text
                          x={(src.x + tgt.x) / 2}
                          y={(src.y + tgt.y) / 2 - 8}
                          textAnchor="middle"
                          fill="#94a3b8"
                          fontSize="10"
                        >
                          {f.volume}
                        </text>
                      </g>
                    );
                  })}

                  {/* Team nodes */}
                  {teams.map((team) => {
                    const pos = positions[team];
                    if (!pos) return null;
                    const internal = flow.internal_communication.find(
                      (f) => f.team === team
                    );
                    const nodeSize = 20 + (internal?.volume || 0) * 2;
                    return (
                      <g key={`team-${team}`}>
                        {/* Glow */}
                        <circle
                          cx={pos.x}
                          cy={pos.y}
                          r={nodeSize + 10}
                          fill={teamColors[team] || '#6366f1'}
                          opacity={0.1}
                        />
                        {/* Node */}
                        <circle
                          cx={pos.x}
                          cy={pos.y}
                          r={nodeSize}
                          fill={teamColors[team] || '#6366f1'}
                          opacity={0.7}
                          stroke={teamColors[team] || '#6366f1'}
                          strokeWidth={2}
                          strokeOpacity={0.3}
                        />
                        {/* Label */}
                        <text
                          x={pos.x}
                          y={pos.y + nodeSize + 16}
                          textAnchor="middle"
                          fill="#e2e8f0"
                          fontSize="12"
                          fontWeight="600"
                        >
                          {team}
                        </text>
                        {/* Internal count */}
                        <text
                          x={pos.x}
                          y={pos.y + 4}
                          textAnchor="middle"
                          fill="white"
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
