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
    critical: { color: 'text-rose-700', bg: 'bg-rose-50', border: 'border-rose-200', icon: <AlertOctagon size={16} /> },
    high: { color: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-200', icon: <AlertTriangle size={16} /> },
    medium: { color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', icon: <Eye size={16} /> },
    low: { color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', icon: <Shield size={16} /> },
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <AlertTriangle size={48} className="text-emerald-600 animate-pulse" />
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
          <h1 className="text-2xl font-semibold text-slate-900 flex items-center gap-2">
            <AlertTriangle size={22} className="text-rose-600" />
            Conflict Detection and Deconfliction
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            AI-detected contradictions, overloads, and knowledge gaps.
          </p>
        </div>
        <button
          onClick={loadData}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition text-sm border border-emerald-200"
        >
          <RefreshCw size={14} />
          Re-scan
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="glow-card rounded-xl p-4">
          <div className="text-2xl font-semibold text-rose-600">{openConflicts.length}</div>
          <div className="text-xs text-slate-500">Open Conflicts</div>
        </div>
        <div className="glow-card rounded-xl p-4">
          <div className="text-2xl font-semibold text-emerald-600">{resolvedConflicts.length}</div>
          <div className="text-xs text-slate-500">Resolved</div>
        </div>
        <div className="glow-card rounded-xl p-4">
          <div className="text-2xl font-semibold text-amber-600">
            {scanResults?.overloaded_people?.length || 0}
          </div>
          <div className="text-xs text-slate-500">Overloaded People</div>
        </div>
        <div className="glow-card rounded-xl p-4">
          <div className="text-2xl font-semibold text-cyan-700">
            {scanResults?.knowledge_gaps?.length || 0}
          </div>
          <div className="text-xs text-slate-500">Knowledge Gaps</div>
        </div>
      </div>

      {/* Active Conflicts */}
      <div className="glow-card rounded-xl p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
          <AlertTriangle size={18} className="text-rose-600" />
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
                            conflict.status === 'reviewing' ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700'
                          }`}>
                            {conflict.status}
                          </span>
                        </div>
                        <p className="text-sm text-slate-700">{conflict.description}</p>

                        <div className="mt-3 space-y-2">
                          {entryA && (
                            <div className="flex items-center gap-2 text-xs p-2 rounded bg-white/80 border border-slate-200">
                              <span className="text-slate-500">A:</span>
                              <span className="text-slate-900 font-medium">{entryA.title}</span>
                              <span className="text-slate-500">v{entryA.version}</span>
                            </div>
                          )}
                          {entryB && (
                            <div className="flex items-center gap-2 text-xs p-2 rounded bg-white/80 border border-slate-200">
                              <span className="text-slate-500">B:</span>
                              <span className="text-slate-900 font-medium">{entryB.title}</span>
                              <span className="text-slate-500">v{entryB.version}</span>
                            </div>
                          )}
                        </div>

                        <div className="mt-2 text-[10px] text-slate-500 flex items-center gap-1">
                          <Clock size={10} />
                          Detected {new Date(conflict.detected_at).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => handleResolve(conflict.id)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-700 hover:bg-emerald-200 transition text-xs border border-emerald-200"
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
          <div className="text-center py-8 text-slate-500">
            <CheckCircle size={32} className="mx-auto mb-2 text-emerald-500 opacity-50" />
            <p className="text-sm">No active conflicts detected.</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Knowledge Gaps */}
        {scanResults?.knowledge_gaps && scanResults.knowledge_gaps.length > 0 && (
          <div className="glow-card rounded-xl p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Shield size={18} className="text-cyan-600" />
              Knowledge Gaps
            </h2>
            <div className="space-y-3">
              {scanResults.knowledge_gaps.map((gap, i) => (
                <div key={i} className="p-3 rounded-lg bg-cyan-50 border border-cyan-200">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-slate-900">{gap.team}</span>
                    <span className="text-xs text-cyan-700">{(gap.ratio * 100).toFixed(0)}% coverage</span>
                  </div>
                  <p className="text-xs text-slate-600">{gap.recommendation}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Stale Knowledge */}
        {scanResults?.stale_knowledge && scanResults.stale_knowledge.length > 0 && (
          <div className="glow-card rounded-xl p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Clock size={18} className="text-amber-600" />
              Stale Knowledge
            </h2>
            <div className="space-y-2">
              {scanResults.stale_knowledge.map((item, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-amber-50 border border-amber-200">
                  <span className="text-sm text-slate-700">{item.title}</span>
                  <span className="text-xs text-amber-700">{item.days_stale} days old</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
