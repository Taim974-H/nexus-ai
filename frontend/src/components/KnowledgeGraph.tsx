import { useEffect, useRef, useState, useMemo } from 'react';
import * as d3 from 'd3';
import { api } from '../api/client';
import type { GraphNode, GraphData } from '../types';
import { Network, Filter, Users, Hash } from 'lucide-react';

export function KnowledgeGraphView() {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [graphData, setGraphData] = useState<GraphData | null>(null);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [filter, setFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getGraph().then((data) => {
      setGraphData(data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const [containerSize, setContainerSize] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          setContainerSize((prev) => {
            if (prev && prev.w === Math.round(width) && prev.h === Math.round(height)) return prev;
            return { w: Math.round(width), h: Math.round(height) };
          });
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [loading]);

  useEffect(() => {
    if (!graphData || !svgRef.current || !containerRef.current || !containerSize) return;

    const width = containerSize.w;
    const height = containerSize.h;
    if (width === 0 || height === 0) return;

    let nodes = [...graphData.nodes];
    let edges = [...graphData.edges];

    if (filter !== 'all') {
      nodes = nodes.filter((n) => n.type === filter);
      const nodeIds = new Set(nodes.map((n) => n.id));
      edges = edges.filter((e) => {
        const src = typeof e.source === 'string' ? e.source : (e.source as GraphNode).id;
        const tgt = typeof e.target === 'string' ? e.target : (e.target as GraphNode).id;
        return nodeIds.has(src) && nodeIds.has(tgt);
      });
    }

    d3.select(svgRef.current).selectAll('*').remove();

    const svg = d3
      .select(svgRef.current)
      .attr('width', width)
      .attr('height', height);

    const g = svg.append('g');
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.2, 4])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });
    svg.call(zoom);

    const simulation = d3
      .forceSimulation(nodes as d3.SimulationNodeDatum[])
      .force(
        'link',
        d3.forceLink(edges)
          .id((d: any) => d.id)
          .distance(100)
          .strength(0.3)
      )
      .force('charge', d3.forceManyBody().strength(-200))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(30));

    const link = g
      .append('g')
      .selectAll('line')
      .data(edges)
      .enter()
      .append('line')
      .attr('class', 'edge-line')
      .attr('stroke', '#94a3b8')
      .attr('stroke-width', (d: any) => Math.min(d.weight, 5));

    const edgeLabel = g
      .append('g')
      .selectAll('text')
      .data(edges.filter((e) => e.label))
      .enter()
      .append('text')
      .text((d: any) => d.label)
      .attr('font-size', 8)
      .attr('fill', '#94a3b8')
      .attr('text-anchor', 'middle');

    const node = g
      .append('g')
      .selectAll('g')
      .data(nodes)
      .enter()
      .append('g')
      .style('cursor', 'pointer')
      .call(
        d3.drag<SVGGElement, GraphNode>()
          .on('start', (event: any, d: any) => {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            d.fx = d.x;
            d.fy = d.y;
          })
          .on('drag', (event: any, d: any) => {
            d.fx = event.x;
            d.fy = event.y;
          })
          .on('end', (event: any, d: any) => {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          })
      )
      .on('click', (_event: any, d: GraphNode) => {
        setSelectedNode(d);
      });

    node.each(function (d: GraphNode) {
      const el = d3.select(this);

      if (d.type === 'team') {
        el.append('rect')
          .attr('width', 24 * d.size)
          .attr('height', 24 * d.size)
          .attr('x', -12 * d.size)
          .attr('y', -12 * d.size)
          .attr('rx', 4)
          .attr('fill', d.color)
          .attr('opacity', 0.8)
          .attr('stroke', d.color)
          .attr('stroke-width', 2)
          .attr('stroke-opacity', 0.3);
      } else if (d.type === 'decision') {
        el.append('polygon')
          .attr('points', `0,${-10 * d.size} ${10 * d.size},0 0,${10 * d.size} ${-10 * d.size},0`)
          .attr('fill', d.color)
          .attr('opacity', 0.8)
          .attr('stroke', d.color)
          .attr('stroke-width', 2)
          .attr('stroke-opacity', 0.3);
      } else {
        el.append('circle')
          .attr('r', 8 * d.size)
          .attr('fill', d.color)
          .attr('opacity', 0.8)
          .attr('stroke', d.color)
          .attr('stroke-width', 2)
          .attr('stroke-opacity', 0.3);
      }

      el.append('circle')
        .attr('r', 12 * d.size)
        .attr('fill', d.color)
        .attr('opacity', 0.1);
    });

    node
      .append('text')
      .text((d: GraphNode) => d.label)
      .attr('class', 'node-label')
      .attr('dy', (d: GraphNode) => 18 * d.size + 4)
      .attr('font-size', (d: GraphNode) => 8 + d.size * 2);

    let tickCount = 0;
    let hasCentered = false;

    const fitGraphToView = () => {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      nodes.forEach((n: any) => {
        if (n.x != null && n.y != null) {
          if (n.x < minX) minX = n.x;
          if (n.y < minY) minY = n.y;
          if (n.x > maxX) maxX = n.x;
          if (n.y > maxY) maxY = n.y;
        }
      });
      if (!isFinite(minX)) return;

      const graphWidth = (maxX - minX) || 100;
      const graphHeight = (maxY - minY) || 100;
      const midX = (minX + maxX) / 2;
      const midY = (minY + maxY) / 2;

      const padding = 60;
      const scale = Math.min(
        (width - padding * 2) / graphWidth,
        (height - padding * 2) / graphHeight,
        1.5
      );

      const tx = width / 2 - midX * scale;
      const ty = height / 2 - midY * scale;

      svg.transition().duration(400).call(
        zoom.transform,
        d3.zoomIdentity.translate(tx, ty).scale(scale)
      );
    };

    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);

      edgeLabel
        .attr('x', (d: any) => (d.source.x + d.target.x) / 2)
        .attr('y', (d: any) => (d.source.y + d.target.y) / 2);

      node.attr('transform', (d: any) => `translate(${d.x},${d.y})`);

      tickCount++;
      if (!hasCentered && tickCount >= 80) {
        hasCentered = true;
        fitGraphToView();
      }
    });

    simulation.on('end', () => {
      if (!hasCentered) {
        hasCentered = true;
        fitGraphToView();
      }
    });

    const centerTimeout = setTimeout(() => {
      if (!hasCentered) {
        hasCentered = true;
        fitGraphToView();
      }
    }, 1500);

    return () => { simulation.stop(); clearTimeout(centerTimeout); };
  }, [graphData, filter, containerSize]);

  const nodeTypes = ['all', 'person', 'team', 'topic', 'decision'];

  // Compute team → members and topic → people maps
  const teamMembers = useMemo(() => {
    if (!graphData) return new Map<string, GraphNode[]>();
    const map = new Map<string, GraphNode[]>();
    const teams = graphData.nodes.filter((n) => n.type === 'team');
    const people = graphData.nodes.filter((n) => n.type === 'person');

    for (const team of teams) {
      const members = people.filter((p) => p.group === team.label || p.metadata?.team === team.label);
      // Also find people connected to this team via edges
      const connectedPeopleIds = new Set<string>();
      for (const edge of graphData.edges) {
        const src = typeof edge.source === 'string' ? edge.source : (edge.source as GraphNode).id;
        const tgt = typeof edge.target === 'string' ? edge.target : (edge.target as GraphNode).id;
        if (src === team.id) connectedPeopleIds.add(tgt);
        if (tgt === team.id) connectedPeopleIds.add(src);
      }
      const connectedPeople = people.filter((p) => connectedPeopleIds.has(p.id));
      const allMembers = [...new Map([...members, ...connectedPeople].map((m) => [m.id, m])).values()];
      map.set(team.label, allMembers);
    }
    return map;
  }, [graphData]);

  const topicPeople = useMemo(() => {
    if (!graphData) return new Map<string, GraphNode[]>();
    const map = new Map<string, GraphNode[]>();
    const topics = graphData.nodes.filter((n) => n.type === 'topic');
    const people = graphData.nodes.filter((n) => n.type === 'person');

    for (const topic of topics) {
      const connectedPeopleIds = new Set<string>();
      for (const edge of graphData.edges) {
        const src = typeof edge.source === 'string' ? edge.source : (edge.source as GraphNode).id;
        const tgt = typeof edge.target === 'string' ? edge.target : (edge.target as GraphNode).id;
        if (src === topic.id) connectedPeopleIds.add(tgt);
        if (tgt === topic.id) connectedPeopleIds.add(src);
      }
      const connectedPeople = people.filter((p) => connectedPeopleIds.has(p.id));
      map.set(topic.label, connectedPeople);
    }
    return map;
  }, [graphData]);

  return (
    <div className="h-full flex flex-col relative">
      {loading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/80 backdrop-blur">
          <div className="text-center">
            <Network size={48} className="text-emerald-600 animate-pulse mx-auto mb-4" />
            <p className="text-slate-500">Loading knowledge graph...</p>
          </div>
        </div>
      )}

      <div className="p-4 border-b border-slate-200 bg-white/70 backdrop-blur flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
            <Network size={22} className="text-emerald-600" />
            Organizational Knowledge Graph
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Interactive map of people, teams, topics, and decisions
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Filter size={14} className="text-slate-500" />
          {nodeTypes.map((type) => (
            <button
              key={type}
              onClick={() => setFilter(type)}
              className={`px-3 py-1 rounded-full text-xs transition ${
                filter === type
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'text-slate-500 hover:text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 relative graph-container" ref={containerRef}>
        <svg ref={svgRef} className="w-full h-full" />

        {/* Filter Detail Panel - shows team members or topic-related people */}
        {filter === 'team' && teamMembers.size > 0 && (
          <div className="absolute top-4 left-4 w-64 glow-card rounded-xl p-4 max-h-[60%] overflow-y-auto z-10">
            <h3 className="text-xs font-semibold text-emerald-700 uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <Users size={12} /> Teams &amp; Members
            </h3>
            <div className="space-y-3">
              {Array.from(teamMembers.entries()).map(([team, members]) => (
                <div key={team}>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-2.5 h-2.5 rounded bg-emerald-500" />
                    <span className="text-sm font-semibold text-slate-900">{team}</span>
                    <span className="text-[10px] text-slate-400">({members.length})</span>
                  </div>
                  <div className="pl-5 space-y-0.5">
                    {members.slice(0, 8).map((m) => (
                      <div key={m.id} className="text-xs text-slate-600 flex items-center gap-1.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                        {m.label}
                      </div>
                    ))}
                    {members.length > 8 && (
                      <div className="text-[10px] text-slate-400">+{members.length - 8} more</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {filter === 'topic' && topicPeople.size > 0 && (
          <div className="absolute top-4 left-4 w-64 glow-card rounded-xl p-4 max-h-[60%] overflow-y-auto z-10">
            <h3 className="text-xs font-semibold text-emerald-700 uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <Hash size={12} /> Topics &amp; Related People
            </h3>
            <div className="space-y-3">
              {Array.from(topicPeople.entries()).map(([topic, people]) => (
                <div key={topic}>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                    <span className="text-sm font-semibold text-slate-900">{topic}</span>
                    <span className="text-[10px] text-slate-400">({people.length})</span>
                  </div>
                  <div className="pl-5 space-y-0.5">
                    {people.slice(0, 6).map((p) => (
                      <div key={p.id} className="text-xs text-slate-600 flex items-center gap-1.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                        {p.label}
                        {p.metadata?.team && <span className="text-[10px] text-slate-400">({p.metadata.team})</span>}
                      </div>
                    ))}
                    {people.length > 6 && (
                      <div className="text-[10px] text-slate-400">+{people.length - 6} more</div>
                    )}
                    {people.length === 0 && (
                      <div className="text-[10px] text-slate-400 italic">No direct person connections</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Legend — only show when filter is all or person */}
        {(filter === 'all' || filter === 'person' || filter === 'decision') && (
        <div className="absolute bottom-4 left-4 glow-card rounded-lg p-3 text-xs space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-blue-500" /> Person
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-emerald-500" /> Team
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-emerald-400" /> Topic
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rotate-45 bg-rose-500" /> Decision
          </div>
        </div>
        )}

        {/* Node count */}
        {filter !== 'team' && filter !== 'topic' && (
          <div className="absolute top-4 left-4 glow-card rounded-lg p-3 text-xs">
            <div className="text-slate-500">
              {graphData?.nodes.length} nodes - {graphData?.edges.length} connections
            </div>
          </div>
        )}

        {selectedNode && (
          <div className="absolute top-4 right-4 w-72 glow-card rounded-xl p-4 z-10">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900">{selectedNode.label}</h3>
              <button
                onClick={() => setSelectedNode(null)}
                className="text-slate-500 hover:text-slate-700 text-xs"
              >
                x
              </button>
            </div>
            <div className="space-y-2 text-xs text-slate-600">
              <div className="flex justify-between">
                <span className="text-slate-500">Type</span>
                <span className="text-slate-700 capitalize">{selectedNode.type}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Group</span>
                <span className="text-slate-700">{selectedNode.group || '-'}</span>
              </div>
              {Object.entries(selectedNode.metadata).map(([key, value]) => (
                <div key={key} className="flex justify-between">
                  <span className="text-slate-500 capitalize">{key}</span>
                  <span className="text-slate-700 text-right max-w-[160px] truncate">
                    {String(value)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
