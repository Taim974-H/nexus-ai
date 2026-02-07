import { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { api } from '../api/client';
import type { GraphNode, GraphEdge, GraphData } from '../types';
import { Network, Filter, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';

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

  // Track container size — this fires when the tab becomes visible (display: none → block)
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
  }, [loading]); // Re-run when loading changes so the ref is available

  useEffect(() => {
    if (!graphData || !svgRef.current || !containerRef.current || !containerSize) return;

    const width = containerSize.w;
    const height = containerSize.h;
    if (width === 0 || height === 0) return;

    // Filter nodes/edges
    let nodes = [...graphData.nodes];
    let edges = [...graphData.edges];

    if (filter !== 'all') {
      nodes = nodes.filter((n) => n.type === filter);
      const nodeIds = new Set(nodes.map((n) => n.id));
      edges = edges.filter(
        (e) => {
          const src = typeof e.source === 'string' ? e.source : (e.source as GraphNode).id;
          const tgt = typeof e.target === 'string' ? e.target : (e.target as GraphNode).id;
          return nodeIds.has(src) && nodeIds.has(tgt);
        }
      );
    }

    // Clear previous
    d3.select(svgRef.current).selectAll('*').remove();

    const svg = d3
      .select(svgRef.current)
      .attr('width', width)
      .attr('height', height);

    // Add zoom
    const g = svg.append('g');
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.2, 4])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });
    svg.call(zoom);

    // Force simulation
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

    // Edges
    const link = g
      .append('g')
      .selectAll('line')
      .data(edges)
      .enter()
      .append('line')
      .attr('class', 'edge-line')
      .attr('stroke', '#475569')
      .attr('stroke-width', (d: any) => Math.min(d.weight, 5));

    // Edge labels
    const edgeLabel = g
      .append('g')
      .selectAll('text')
      .data(edges.filter((e) => e.label))
      .enter()
      .append('text')
      .text((d: any) => d.label)
      .attr('font-size', 8)
      .attr('fill', '#64748b')
      .attr('text-anchor', 'middle');

    // Nodes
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

    // Node shapes based on type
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
        // Diamond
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

      // Glow effect
      el.append('circle')
        .attr('r', 12 * d.size)
        .attr('fill', d.color)
        .attr('opacity', 0.1);
    });

    // Labels
    node
      .append('text')
      .text((d: GraphNode) => d.label)
      .attr('class', 'node-label')
      .attr('dy', (d: GraphNode) => 18 * d.size + 4)
      .attr('font-size', (d: GraphNode) => 8 + d.size * 2);

    // Tick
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

    // Also center when simulation fully ends
    simulation.on('end', () => {
      if (!hasCentered) {
        hasCentered = true;
        fitGraphToView();
      }
    });

    // Fallback: center after 1.5s regardless
    const centerTimeout = setTimeout(() => {
      if (!hasCentered) {
        hasCentered = true;
        fitGraphToView();
      }
    }, 1500);

    return () => { simulation.stop(); clearTimeout(centerTimeout); };
  }, [graphData, filter, containerSize]);

  const nodeTypes = ['all', 'person', 'team', 'topic', 'decision'];

  return (
    <div className="h-full flex flex-col relative">
      {/* Loading overlay */}
      {loading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-gray-950/80">
          <div className="text-center">
            <Network size={48} className="text-indigo-500 animate-pulse mx-auto mb-4" />
            <p className="text-gray-400">Loading knowledge graph...</p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="p-4 border-b border-gray-800 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Network size={22} className="text-indigo-400" />
            Organizational Knowledge Graph
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Interactive map of people, teams, topics, and decisions
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Filter size={14} className="text-gray-500" />
          {nodeTypes.map((type) => (
            <button
              key={type}
              onClick={() => setFilter(type)}
              className={`px-3 py-1 rounded-full text-xs transition ${
                filter === type
                  ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30'
                  : 'text-gray-500 hover:text-gray-300 border border-gray-800'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {/* Graph */}
      <div className="flex-1 relative graph-container" ref={containerRef}>
        <svg ref={svgRef} className="w-full h-full" />

        {/* Legend */}
        <div className="absolute bottom-4 left-4 glow-card rounded-lg p-3 text-xs space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-blue-500" /> Person
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-indigo-500" /> Team
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-emerald-500" /> Topic
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rotate-45 bg-red-500" /> Decision
          </div>
        </div>

        {/* Selected Node Info */}
        {selectedNode && (
          <div className="absolute top-4 right-4 w-72 glow-card rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-white">{selectedNode.label}</h3>
              <button
                onClick={() => setSelectedNode(null)}
                className="text-gray-500 hover:text-gray-300 text-xs"
              >
                ✕
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-500">Type</span>
                <span className="text-gray-300 capitalize">{selectedNode.type}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Group</span>
                <span className="text-gray-300">{selectedNode.group || '—'}</span>
              </div>
              {Object.entries(selectedNode.metadata).map(([key, value]) => (
                <div key={key} className="flex justify-between">
                  <span className="text-gray-500 capitalize">{key}</span>
                  <span className="text-gray-300 text-right max-w-[160px] truncate">
                    {String(value)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Stats overlay */}
        <div className="absolute top-4 left-4 glow-card rounded-lg p-3 text-xs">
          <div className="text-gray-400">
            {graphData?.nodes.length} nodes · {graphData?.edges.length} connections
          </div>
        </div>
      </div>
    </div>
  );
}
