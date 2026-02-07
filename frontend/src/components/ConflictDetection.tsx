import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { Conflict, KnowledgeEntry } from '../types';
import {
  AlertTriangle, Shield, CheckCircle, Clock,
  AlertOctagon, Eye, RefreshCw
} from 'lucide-react';

export function ConflictDetection() {
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [scanResults, setScanResults] = useState<{
    overloaded_people: { name: string; total: number; status: string }[];
    stale_knowledge: { title: string; days_stale: number }[];
    knowledge_gaps: { team: string; ratio: number; recommendation: string }[];
  } | null>(null);
  const [knowledge, setKnowledge] = useState<Record<number, KnowledgeEntry>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [conflictsData, scan, knowledgeData] = await Promise.all([
        api.getConflicts(),
        api.scanConflicts(),
        api.getKnowledge(),
      ]);
      setConflicts(conflictsData);
      setScanResults(scan as any);

      const kMap: Record<number, KnowledgeEntry> = {};
      knowledgeData.forEach((k) => { kMap[k.id] = k; });
      setKnowledge(kMap);
      setLoading(false);
    } catch {
      setLoading(false);
    }
  };

  const handleResolve = async (id: number) => {
    await api.resolveConflict(id);
    loadData();
  };

  const severityConfig = {
    critical: { color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/20', icon: <AlertOctagon size={16} /> },
    high: { color: 'text-orange-400', bg: 'bg-orange-500/10', border: 'border-orange-500/20', icon: <AlertTriangle size={16} /> },
    medium: { color: 'text-yellow-400', bg: 'bg-yellow-500/10', border: 'border-yellow-500/20', icon: <Eye size={16} /> },
    low: { color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/20', icon: <Shield size={16} /> },
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <AlertTriangle size={48} className="text-indigo-500 animate-pulse" />
      </div>
    );
  }

  const openConflicts = conflicts.filter((c) => c.status !== 'resolved');
  const resolvedConflicts = conflicts.filter((c) => c.status === 'resolved');

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <AlertTriangle size={24} className="text-red-400" />
            Conflict Detection & Deconfliction
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            AI-detected contradictions, overloads, and knowledge gaps
          </p>
        </div>
        <button
          onClick={loadData}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-500/20 text-indigo-400 hover:bg-indigo-500/30 transition text-sm border border-indigo-500/20"
        >
          <RefreshCw size={14} />
          Re-scan
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        <div className="glow-card rounded-xl p-4">
          <div className="text-2xl font-bold text-red-400">{openConflicts.length}</div>
          <div className="text-xs text-gray-500">Open Conflicts</div>
        </div>
        <div className="glow-card rounded-xl p-4">
          <div className="text-2xl font-bold text-green-400">{resolvedConflicts.length}</div>
          <div className="text-xs text-gray-500">Resolved</div>
        </div>
        <div className="glow-card rounded-xl p-4">
          <div className="text-2xl font-bold text-yellow-400">
            {scanResults?.overloaded_people?.length || 0}
          </div>
          <div className="text-xs text-gray-500">Overloaded People</div>
        </div>
        <div className="glow-card rounded-xl p-4">
          <div className="text-2xl font-bold text-purple-400">
            {scanResults?.knowledge_gaps?.length || 0}
          </div>
          <div className="text-xs text-gray-500">Knowledge Gaps</div>
        </div>
      </div>

      {/* Active Conflicts */}
      <div className="glow-card rounded-xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <AlertTriangle size={18} className="text-red-400" />
          Active Conflicts
        </h2>
        {openConflicts.length > 0 ? (
          <div className="space-y-4">
            {openConflicts.map((conflict) => {
              const config = severityConfig[conflict.severity as keyof typeof severityConfig] || severityConfig.medium;
              const entryA = knowledge[conflict.entry_a_id];
              const entryB = conflict.entry_b_id ? knowledge[conflict.entry_b_id] : null;

              return (
                <div key={conflict.id} className={`p-4 rounded-lg border ${config.border} ${config.bg}`}>
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      <div className={config.color}>{config.icon}</div>
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`text-[10px] font-bold uppercase ${config.color}`}>
                            {conflict.severity}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] ${
                            conflict.status === 'reviewing' ? 'bg-yellow-500/10 text-yellow-400' : 'bg-red-500/10 text-red-400'
                          }`}>
                            {conflict.status}
                          </span>
                        </div>
                        <p className="text-sm text-gray-300">{conflict.description}</p>

                        {/* Conflicting entries */}
                        <div className="mt-3 space-y-2">
                          {entryA && (
                            <div className="flex items-center gap-2 text-xs p-2 rounded bg-gray-800/50">
                              <span className="text-gray-500">A:</span>
                              <span className="text-white font-medium">{entryA.title}</span>
                              <span className="text-gray-500">v{entryA.version}</span>
                            </div>
                          )}
                          {entryB && (
                            <div className="flex items-center gap-2 text-xs p-2 rounded bg-gray-800/50">
                              <span className="text-gray-500">B:</span>
                              <span className="text-white font-medium">{entryB.title}</span>
                              <span className="text-gray-500">v{entryB.version}</span>
                            </div>
                          )}
                        </div>

                        <div className="mt-2 text-[10px] text-gray-500 flex items-center gap-1">
                          <Clock size={10} />
                          Detected {new Date(conflict.detected_at).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => handleResolve(conflict.id)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-green-500/10 text-green-400 hover:bg-green-500/20 transition text-xs border border-green-500/20"
                    >
                      <CheckCircle size={12} />
                      Resolve
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500">
            <CheckCircle size={32} className="mx-auto mb-2 text-green-500 opacity-50" />
            <p className="text-sm">No active conflicts detected.</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Knowledge Gaps */}
        {scanResults?.knowledge_gaps && scanResults.knowledge_gaps.length > 0 && (
          <div className="glow-card rounded-xl p-6">
            <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <Shield size={18} className="text-purple-400" />
              Knowledge Gaps
            </h2>
            <div className="space-y-3">
              {scanResults.knowledge_gaps.map((gap, i) => (
                <div key={i} className="p-3 rounded-lg bg-purple-500/5 border border-purple-500/10">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-white">{gap.team}</span>
                    <span className="text-xs text-purple-400">{(gap.ratio * 100).toFixed(0)}% coverage</span>
                  </div>
                  <p className="text-xs text-gray-400">{gap.recommendation}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Stale Knowledge */}
        {scanResults?.stale_knowledge && scanResults.stale_knowledge.length > 0 && (
          <div className="glow-card rounded-xl p-6">
            <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <Clock size={18} className="text-yellow-400" />
              Stale Knowledge
            </h2>
            <div className="space-y-2">
              {scanResults.stale_knowledge.map((item, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-yellow-500/5 border border-yellow-500/10">
                  <span className="text-sm text-gray-300">{item.title}</span>
                  <span className="text-xs text-yellow-400">{item.days_stale} days old</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
