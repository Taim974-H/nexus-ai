import { useEffect, useState, useRef } from 'react';
import { api } from '../api/client';
import type { TeamConnection, DatasetMetaInfo, TeamInfo } from '../types';
import {
  Network, Database, ArrowRight, Zap, Globe2,
  BarChart3, Brain,
} from 'lucide-react';
import * as d3 from 'd3';

interface ConnectionNode {
  id: string;
  group: number;
  messageCount: number;
  x?: number;
  y?: number;
  fx?: number | null;
  fy?: number | null;
}

interface ConnectionLink {
  source: string | ConnectionNode;
  target: string | ConnectionNode;
  strength: number;
  messageCount: number;
  type: string;
}

export function TeamConnections() {
  const [connections, setConnections] = useState<TeamConnection[]>([]);
  const [datasets, setDatasets] = useState<DatasetMetaInfo[]>([]);
  const [teams, setTeams] = useState<TeamInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'graph' | 'table' | 'datasets'>('graph');
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    Promise.all([
      api.getTeamConnections(),
      api.getDatasets(),
      api.getTeams(),
    ]).then(([c, d, t]) => {
      setConnections(c);
      setDatasets(d);
      setTeams(t);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  // D3 Force Graph
  useEffect(() => {
    if (tab !== 'graph' || connections.length === 0 || !svgRef.current) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const width = svgRef.current.clientWidth || 800;
    const height = 500;

    // Build nodes from unique teams
    const teamSet = new Set<string>();
    const teamMessages = new Map<string, number>();
    connections.forEach((c) => {
      teamSet.add(c.source_team);
      teamSet.add(c.target_team);
      teamMessages.set(c.source_team, (teamMessages.get(c.source_team) || 0) + c.message_count);
      teamMessages.set(c.target_team, (teamMessages.get(c.target_team) || 0) + c.message_count);
    });

    const teamColors = [
      '#3b82f6', '#8b5cf6', '#ec4899', '#10b981', '#f59e0b',
      '#6b7280', '#f97316', '#06b6d4', '#84cc16', '#ef4444',
      '#14b8a6', '#a855f7', '#f43f5e', '#0ea5e9',
    ];
    const teamArray = Array.from(teamSet);

    const nodes: ConnectionNode[] = teamArray.map((t, i) => ({
      id: t,
      group: i,
      messageCount: teamMessages.get(t) || 0,
    }));

    const links: ConnectionLink[] = connections.map((c) => ({
      source: c.source_team,
      target: c.target_team,
      strength: c.strength,
      messageCount: c.message_count,
      type: c.connection_type,
    }));

    const maxMessages = Math.max(...nodes.map((n) => n.messageCount), 1);

    const simulation = d3
      .forceSimulation(nodes as any)
      .force('link', d3.forceLink(links as any).id((d: any) => d.id).distance(100))
      .force('charge', d3.forceManyBody().strength(-300))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(40));

    // Draw links
    const link = svg
      .append('g')
      .selectAll('line')
      .data(links)
      .join('line')
      .attr('stroke', '#94a3b8')
      .attr('stroke-opacity', 0.5)
      .attr('stroke-width', (d) => Math.max(1, d.strength * 4));

    // Draw link labels
    const linkLabel = svg
      .append('g')
      .selectAll('text')
      .data(links)
      .join('text')
      .attr('font-size', 9)
      .attr('fill', '#64748b')
      .attr('text-anchor', 'middle')
      .text((d) => `${d.messageCount}`);

    // Draw nodes
    const node = svg
      .append('g')
      .selectAll('g')
      .data(nodes)
      .join('g')
      .call(
        d3.drag<any, any>()
          .on('start', (event, d: any) => {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            d.fx = d.x;
            d.fy = d.y;
          })
          .on('drag', (event, d: any) => {
            d.fx = event.x;
            d.fy = event.y;
          })
          .on('end', (event, d: any) => {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          })
      );

    node
      .append('circle')
      .attr('r', (d) => 15 + (d.messageCount / maxMessages) * 20)
      .attr('fill', (_, i) => teamColors[i % teamColors.length])
      .attr('fill-opacity', 0.85)
      .attr('stroke', '#fff')
      .attr('stroke-width', 2);

    node
      .append('text')
      .attr('dy', -25)
      .attr('text-anchor', 'middle')
      .attr('font-size', 10)
      .attr('font-weight', 600)
      .attr('fill', '#1e293b')
      .text((d) => d.id.replace(/^(Enron-|SNAP-|ML-)/, ''));

    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);

      linkLabel
        .attr('x', (d: any) => (d.source.x + d.target.x) / 2)
        .attr('y', (d: any) => (d.source.y + d.target.y) / 2);

      node.attr('transform', (d: any) => `translate(${d.x},${d.y})`);
    });

    return () => {
      simulation.stop();
    };
  }, [connections, tab]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <Network size={48} className="text-blue-600 animate-pulse mx-auto mb-4" />
          <p className="text-slate-500">Mapping team connections...</p>
        </div>
      </div>
    );
  }

  const totalMessages = connections.reduce((s, c) => s + c.message_count, 0);
  const avgStrength = connections.length > 0
    ? (connections.reduce((s, c) => s + c.strength, 0) / connections.length).toFixed(2)
    : '0';

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <section className="glow-card rounded-2xl p-6 reveal">
        <div className="flex items-center justify-between">
          <div>
            <p className="kicker">Inter-Team Intelligence</p>
            <h1 className="font-display text-3xl text-slate-900 mt-2">Team Connections</h1>
            <p className="text-sm text-slate-600 mt-1">
              Cross-department communication patterns derived from real email datasets.
            </p>
          </div>
          <div className="flex gap-2">
            {(['graph', 'table', 'datasets'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-4 py-2 rounded-xl text-sm font-semibold capitalize transition ${
                  tab === t
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Stats Row */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4 reveal" style={{ animationDelay: '0.05s' }}>
        {[
          { label: 'Connections', value: connections.length, icon: <Network size={18} />, color: 'text-blue-600' },
          { label: 'Messages Exchanged', value: totalMessages.toLocaleString(), icon: <Zap size={18} />, color: 'text-emerald-600' },
          { label: 'Teams', value: teams.length, icon: <Globe2 size={18} />, color: 'text-purple-600' },
          { label: 'Avg Strength', value: avgStrength, icon: <BarChart3 size={18} />, color: 'text-amber-600' },
        ].map((s) => (
          <div key={s.label} className="glow-card rounded-xl p-4">
            <div className={`w-9 h-9 rounded-lg bg-white flex items-center justify-center ${s.color} mb-2`}>
              {s.icon}
            </div>
            <div className="text-2xl font-semibold text-slate-900">{s.value}</div>
            <div className="text-xs text-slate-500">{s.label}</div>
          </div>
        ))}
      </section>

      {/* Graph Tab */}
      {tab === 'graph' && (
        <section className="glow-card rounded-2xl p-6 reveal" style={{ animationDelay: '0.1s' }}>
          <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <Network size={18} className="text-blue-600" /> Team Connection Graph
          </h2>
          {connections.length > 0 ? (
            <svg ref={svgRef} className="w-full" style={{ height: 500 }} />
          ) : (
            <div className="flex items-center justify-center h-64 text-slate-400">
              <p>No team connections to visualize.</p>
            </div>
          )}
        </section>
      )}

      {/* Table Tab */}
      {tab === 'table' && (
        <section className="glow-card rounded-2xl p-6 reveal" style={{ animationDelay: '0.1s' }}>
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Connection Details</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-slate-500 uppercase tracking-wider border-b border-slate-200">
                  <th className="pb-3 text-left">Source</th>
                  <th className="pb-3 text-center"></th>
                  <th className="pb-3 text-left">Target</th>
                  <th className="pb-3 text-left">Type</th>
                  <th className="pb-3 text-right">Messages</th>
                  <th className="pb-3 text-right">Strength</th>
                </tr>
              </thead>
              <tbody>
                {connections
                  .sort((a, b) => b.message_count - a.message_count)
                  .map((c) => (
                    <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="py-3 font-medium text-slate-900">{c.source_team}</td>
                      <td className="py-3 text-center">
                        <ArrowRight size={14} className="text-slate-400 mx-auto" />
                      </td>
                      <td className="py-3 font-medium text-slate-900">{c.target_team}</td>
                      <td className="py-3">
                        <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[10px] font-semibold">
                          {c.connection_type}
                        </span>
                      </td>
                      <td className="py-3 text-right font-semibold text-emerald-700">{c.message_count}</td>
                      <td className="py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-16 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                            <div className="h-full bg-blue-500 rounded-full" style={{ width: `${c.strength * 100}%` }} />
                          </div>
                          <span className="text-xs text-slate-500">{(c.strength * 100).toFixed(0)}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Datasets Tab */}
      {tab === 'datasets' && (
        <section className="space-y-4 reveal" style={{ animationDelay: '0.1s' }}>
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <Database size={18} className="text-amber-600" /> Loaded Datasets
          </h2>
          {datasets.length === 0 ? (
            <div className="glow-card rounded-2xl p-8 text-center">
              <Database size={48} className="text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500">No datasets loaded yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {datasets.map((d) => (
                <div key={d.id} className="glow-card rounded-xl p-5">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
                      <Database size={20} className="text-amber-600" />
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900">{d.name}</div>
                      <div className="text-xs text-slate-500">{d.source}</div>
                    </div>
                  </div>
                  <p className="text-sm text-slate-600">{d.description}</p>
                  <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                    <span>{d.record_count.toLocaleString()} records</span>
                    <span>{d.loaded_at && new Date(d.loaded_at).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
