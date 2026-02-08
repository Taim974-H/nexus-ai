import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { KnowledgeEntry, KnowledgeVersion } from '../types';
import {
  BookOpen, Clock, Tag, Shield, History, Plus,
  ChevronDown, ChevronUp, Search, Filter, Scale, RefreshCw
} from 'lucide-react';

export function SourceOfTruth() {
  const [entries, setEntries] = useState<KnowledgeEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEntry, setSelectedEntry] = useState<KnowledgeEntry | null>(null);
  const [versions, setVersions] = useState<KnowledgeVersion[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newEntry, setNewEntry] = useState({ title: '', content: '', category: 'fact', tags: '' });

  useEffect(() => {
    loadEntries();
  }, [categoryFilter]);

  const loadEntries = async () => {
    try {
      const data = await api.getKnowledge(categoryFilter === 'all' ? undefined : categoryFilter);
      setEntries(data);
      setLoading(false);
    } catch {
      setLoading(false);
    }
  };

  const loadVersions = async (entryId: number) => {
    const v = await api.getKnowledgeVersions(entryId);
    setVersions(v);
  };

  const handleSelectEntry = (entry: KnowledgeEntry) => {
    if (selectedEntry?.id === entry.id) {
      setSelectedEntry(null);
      setVersions([]);
    } else {
      setSelectedEntry(entry);
      loadVersions(entry.id);
    }
  };

  const handleCreate = async () => {
    if (!newEntry.title || !newEntry.content) return;
    await api.createKnowledge({
      title: newEntry.title,
      content: newEntry.content,
      category: newEntry.category,
      tags: newEntry.tags.split(',').map((t) => t.trim()).filter(Boolean),
    });
    setNewEntry({ title: '', content: '', category: 'fact', tags: '' });
    setShowCreateForm(false);
    loadEntries();
  };

  const filteredEntries = entries.filter((e) =>
    e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    e.content.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const categoryConfig: Record<string, { text: string; bg: string; icon: JSX.Element }> = {
    decision: { text: 'text-amber-700', bg: 'bg-amber-100', icon: <Scale size={14} className="text-amber-600" /> },
    fact: { text: 'text-blue-700', bg: 'bg-blue-100', icon: <BookOpen size={14} className="text-blue-600" /> },
    policy: { text: 'text-cyan-700', bg: 'bg-cyan-100', icon: <Shield size={14} className="text-cyan-600" /> },
    update: { text: 'text-emerald-700', bg: 'bg-emerald-100', icon: <RefreshCw size={14} className="text-emerald-600" /> },
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <BookOpen size={48} className="text-emerald-600 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 flex items-center gap-2">
            <BookOpen size={22} className="text-emerald-600" />
            Truth Ledger
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Versioned organizational knowledge - the living source of truth.
          </p>
        </div>
        <button
          onClick={() => setShowCreateForm(!showCreateForm)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition text-sm border border-emerald-200"
        >
          <Plus size={16} />
          Add Knowledge
        </button>
      </div>

      {/* Create Form */}
      {showCreateForm && (
        <div className="glow-card rounded-xl p-6 border border-emerald-200">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">New Knowledge Entry</h3>
          <div className="space-y-3">
            <input
              type="text"
              placeholder="Title"
              value={newEntry.title}
              onChange={(e) => setNewEntry({ ...newEntry, title: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-800 text-sm focus:border-emerald-400 focus:outline-none"
            />
            <textarea
              placeholder="Content"
              value={newEntry.content}
              onChange={(e) => setNewEntry({ ...newEntry, content: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-800 text-sm focus:border-emerald-400 focus:outline-none resize-none"
            />
            <div className="flex flex-wrap gap-3">
              <select
                value={newEntry.category}
                onChange={(e) => setNewEntry({ ...newEntry, category: e.target.value })}
                className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-800 text-sm focus:border-emerald-400 focus:outline-none"
              >
                <option value="fact">Fact</option>
                <option value="decision">Decision</option>
                <option value="policy">Policy</option>
                <option value="update">Update</option>
              </select>
              <input
                type="text"
                placeholder="Tags (comma-separated)"
                value={newEntry.tags}
                onChange={(e) => setNewEntry({ ...newEntry, tags: e.target.value })}
                className="flex-1 px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-800 text-sm focus:border-emerald-400 focus:outline-none"
              />
              <button
                onClick={handleCreate}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm hover:bg-emerald-500 transition"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search knowledge..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-800 text-sm focus:border-emerald-400 focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter size={14} className="text-slate-400" />
          {['all', 'decision', 'fact', 'policy', 'update'].map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1 rounded-full text-xs transition ${
                categoryFilter === cat
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'text-slate-500 hover:text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Entries List */}
      <div className="space-y-3">
        {filteredEntries.map((entry) => {
          const cat = categoryConfig[entry.category] || categoryConfig.fact;
          const isSelected = selectedEntry?.id === entry.id;

          return (
            <div key={entry.id} className="glow-card rounded-xl overflow-hidden">
              <button
                onClick={() => handleSelectEntry(entry)}
                className="w-full p-4 text-left flex items-start gap-4"
              >
                <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center">
                  {cat.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center flex-wrap gap-2 mb-1">
                    <h3 className="text-sm font-semibold text-slate-900 truncate">{entry.title}</h3>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${cat.text} ${cat.bg}`}>
                      {entry.category}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium text-slate-500 bg-slate-100">
                      v{entry.version}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 line-clamp-2">{entry.content}</p>
                  <div className="flex items-center flex-wrap gap-3 mt-2">
                    <span className="flex items-center gap-1 text-[10px] text-slate-500">
                      <Clock size={10} />
                      {new Date(entry.updated_at).toLocaleDateString()}
                    </span>
                    <span className="flex items-center gap-1 text-[10px] text-slate-500">
                      <Shield size={10} />
                      {(entry.confidence * 100).toFixed(0)}% confidence
                    </span>
                    {entry.tags.map((tag) => (
                      <span key={tag} className="flex items-center gap-1 text-[10px] text-emerald-700">
                        <Tag size={8} />
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
                {isSelected ? <ChevronUp size={16} className="text-slate-500" /> : <ChevronDown size={16} className="text-slate-500" />}
              </button>

              {/* Expanded: Version History */}
              {isSelected && (
                <div className="border-t border-slate-200 p-4 bg-slate-50">
                  <h4 className="text-xs font-semibold text-emerald-700 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <History size={12} />
                    Version History
                  </h4>
                  {versions.length > 0 ? (
                    <div className="space-y-2">
                      {versions.map((v) => (
                        <div key={v.id} className="flex items-start gap-3 p-2 rounded bg-white border border-slate-200">
                          <div className="w-6 h-6 rounded-full bg-emerald-100 flex items-center justify-center text-[10px] text-emerald-700 font-bold flex-shrink-0">
                            v{v.version}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-slate-700 line-clamp-2">{v.content}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[10px] text-slate-500">{v.change_reason}</span>
                              <span className="text-[10px] text-slate-400">
                                {new Date(v.timestamp).toLocaleString()}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">No version history available.</p>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {filteredEntries.length === 0 && (
          <div className="text-center py-12 text-slate-500">
            <BookOpen size={32} className="mx-auto mb-2 opacity-50" />
            <p className="text-sm">No knowledge entries found.</p>
          </div>
        )}
      </div>
    </div>
  );
}
