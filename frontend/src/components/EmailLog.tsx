import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { EmailLogEntry, ChiefDecision } from '../types';
import {
  Mail, Send, Inbox, AlertCircle, CheckCircle,
  Clock, Shield, Brain, Zap, Search,
} from 'lucide-react';

export function EmailLog() {
  const [emails, setEmails] = useState<EmailLogEntry[]>([]);
  const [decisions, setDecisions] = useState<ChiefDecision[]>([]);
  const [tab, setTab] = useState<'emails' | 'decisions' | 'simulate'>('decisions');
  const [loading, setLoading] = useState(true);
  const [simSubject, setSimSubject] = useState('');
  const [simBody, setSimBody] = useState('');
  const [simResult, setSimResult] = useState<Record<string, unknown> | null>(null);
  const [simulating, setSimulating] = useState(false);

  useEffect(() => {
    Promise.all([
      api.getEmailLogs(50),
      api.getChiefDecisions(),
    ]).then(([e, d]) => {
      setEmails(e);
      setDecisions(d);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const handleSimulate = async () => {
    if (!simSubject.trim() && !simBody.trim()) return;
    setSimulating(true);
    try {
      const result = await api.chiefEmail({
        subject: simSubject || 'CEO Request',
        body: simBody,
        from_addr: 'ceo@company.com',
      });
      setSimResult(result);
      // Refresh data
      const [e, d] = await Promise.all([api.getEmailLogs(50), api.getChiefDecisions()]);
      setEmails(e);
      setDecisions(d);
    } catch (err) {
      setSimResult({ error: 'Failed to process email' });
    }
    setSimulating(false);
  };

  const handleHealthCheck = async () => {
    setSimulating(true);
    try {
      const result = await api.chiefHealthCheck();
      setSimResult(result);
      const d = await api.getChiefDecisions();
      setDecisions(d);
    } catch {
      setSimResult({ error: 'Health check failed' });
    }
    setSimulating(false);
  };

  const severityColors: Record<string, string> = {
    low: 'bg-blue-100 text-blue-700',
    medium: 'bg-amber-100 text-amber-700',
    high: 'bg-orange-100 text-orange-700',
    critical: 'bg-red-100 text-red-700',
  };

  const statusColors: Record<string, string> = {
    auto_executed: 'bg-emerald-100 text-emerald-700',
    executed_notified: 'bg-blue-100 text-blue-700',
    pending_approval: 'bg-amber-100 text-amber-700',
    approved: 'bg-emerald-100 text-emerald-700',
    rejected: 'bg-red-100 text-red-700',
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <Brain size={48} className="text-emerald-600 animate-pulse mx-auto mb-4" />
          <p className="text-slate-500">Loading Chief Agent data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <section className="glow-card rounded-2xl p-6 reveal">
        <div className="flex items-center justify-between">
          <div>
            <p className="kicker">AI Chief of Staff</p>
            <h1 className="font-display text-3xl text-slate-900 mt-2">Decisions & Communications</h1>
            <p className="text-sm text-slate-600 mt-1">
              Autonomous decisions, CEO email handling, and organizational health monitoring.
            </p>
          </div>
          <div className="flex gap-2">
            {(['decisions', 'emails', 'simulate'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-4 py-2 rounded-xl text-sm font-semibold capitalize transition ${
                  tab === t
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {t === 'simulate' ? 'CEO Simulator' : t}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Decisions Tab */}
      {tab === 'decisions' && (
        <section className="space-y-4 reveal" style={{ animationDelay: '0.05s' }}>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Shield size={18} className="text-emerald-600" /> Chief Decisions ({decisions.length})
            </h2>
            <button
              onClick={handleHealthCheck}
              disabled={simulating}
              className="btn-primary px-4 py-2 rounded-xl text-sm font-semibold"
            >
              {simulating ? 'Running...' : 'Run Health Check'}
            </button>
          </div>

          {decisions.length === 0 ? (
            <div className="glow-card rounded-2xl p-8 text-center">
              <Brain size={48} className="text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500">No decisions yet. Run a health check or simulate a CEO email to get started.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {decisions.map((d) => (
                <div key={d.id} className="glow-card rounded-xl p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-slate-900">{d.title}</h3>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${severityColors[d.severity] || 'bg-slate-100 text-slate-600'}`}>
                          {d.severity}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${statusColors[d.status] || 'bg-slate-100 text-slate-600'}`}>
                          {d.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 mt-2">{d.description}</p>
                      {d.auto_actions_taken && (
                        <div className="mt-2 p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
                          <Zap size={12} className="inline mr-1" /> Actions: {d.auto_actions_taken}
                        </div>
                      )}
                    </div>
                    <div className="text-right text-xs text-slate-500 whitespace-nowrap">
                      <div>{d.category}</div>
                      {d.created_at && <div className="mt-1">{new Date(d.created_at).toLocaleString()}</div>}
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-4 text-xs text-slate-500">
                    {d.requires_ceo_approval && (
                      <span className="flex items-center gap-1">
                        <AlertCircle size={12} className="text-amber-500" /> CEO approval required
                      </span>
                    )}
                    {d.ceo_notified && (
                      <span className="flex items-center gap-1">
                        <Send size={12} className="text-blue-500" /> CEO notified
                      </span>
                    )}
                    {d.ceo_response && (
                      <span className="flex items-center gap-1">
                        <CheckCircle size={12} className="text-emerald-500" /> Response: {d.ceo_response}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Emails Tab */}
      {tab === 'emails' && (
        <section className="space-y-4 reveal" style={{ animationDelay: '0.05s' }}>
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <Mail size={18} className="text-blue-600" /> Email Communication Log
          </h2>

          {emails.length === 0 ? (
            <div className="glow-card rounded-2xl p-8 text-center">
              <Inbox size={48} className="text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500">No email logs yet. Use the CEO Simulator to generate communications.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {emails.map((e) => (
                <div key={e.id} className="glow-card rounded-xl p-4">
                  <div className="flex items-center gap-3">
                    {e.direction === 'outbound' ? (
                      <Send size={16} className="text-blue-500" />
                    ) : (
                      <Inbox size={16} className="text-emerald-500" />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 text-sm">{e.subject}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          e.status === 'sent' ? 'bg-emerald-100 text-emerald-700' :
                          e.status === 'simulated' ? 'bg-blue-100 text-blue-700' :
                          'bg-slate-100 text-slate-600'
                        }`}>
                          {e.status}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        {e.from_addr} → {e.to_addr}
                      </div>
                    </div>
                    <div className="text-xs text-slate-400">
                      {e.created_at && new Date(e.created_at).toLocaleString()}
                    </div>
                  </div>
                  {e.body && (
                    <div className="mt-2 text-xs text-slate-600 bg-slate-50 rounded-lg p-3 max-h-32 overflow-y-auto whitespace-pre-wrap">
                      {e.body.replace(/<[^>]+>/g, ' ').slice(0, 500)}
                    </div>
                  )}
                  {e.missing_fields && (
                    <div className="mt-2 text-xs text-amber-600 flex items-center gap-1">
                      <AlertCircle size={12} /> Missing info: {e.missing_fields}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Simulate Tab */}
      {tab === 'simulate' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 reveal" style={{ animationDelay: '0.05s' }}>
          <div className="glow-card rounded-2xl p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Send size={18} className="text-blue-600" /> Simulate CEO Email
            </h2>
            <p className="text-sm text-slate-600 mb-4">
              Test the Chief Agent's email handling. Try requests like "send me company stats",
              "approve the hiring decision", or "what's our team performance?".
            </p>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Subject</label>
                <input
                  type="text"
                  value={simSubject}
                  onChange={(e) => setSimSubject(e.target.value)}
                  placeholder="e.g., Request: Company Overview Stats"
                  className="mt-1 w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400 outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Body</label>
                <textarea
                  value={simBody}
                  onChange={(e) => setSimBody(e.target.value)}
                  placeholder="e.g., Can you send me an overview of the company stats? I need to know how we're performing across all departments."
                  rows={5}
                  className="mt-1 w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400 outline-none resize-none"
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleSimulate}
                  disabled={simulating}
                  className="btn-primary px-6 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2"
                >
                  {simulating ? <Clock size={16} className="animate-spin" /> : <Send size={16} />}
                  {simulating ? 'Processing...' : 'Send to Chief Agent'}
                </button>
                <button
                  onClick={handleHealthCheck}
                  disabled={simulating}
                  className="btn-ghost px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2"
                >
                  <Search size={16} /> Health Check
                </button>
              </div>
              <div className="text-xs text-slate-500 space-y-1">
                <p className="font-semibold">Try these example emails:</p>
                <button
                  onClick={() => { setSimSubject('Stats Request'); setSimBody('Send me an overview of all company statistics.'); }}
                  className="block text-emerald-600 hover:text-emerald-700"
                >"Send me company stats"</button>
                <button
                  onClick={() => { setSimSubject('Team Performance'); setSimBody('How is the Engineering team performing this quarter?'); }}
                  className="block text-emerald-600 hover:text-emerald-700"
                >"How is Engineering performing?"</button>
                <button
                  onClick={() => { setSimSubject('Approval'); setSimBody('APPROVE the latest hiring decision.'); }}
                  className="block text-emerald-600 hover:text-emerald-700"
                >"Approve the hiring decision"</button>
              </div>
            </div>
          </div>

          <div className="glow-card rounded-2xl p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Brain size={18} className="text-emerald-600" /> Chief Agent Response
            </h2>
            {simResult ? (
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 max-h-[500px] overflow-y-auto">
                <pre className="text-xs text-slate-700 whitespace-pre-wrap font-mono">
                  {JSON.stringify(simResult, null, 2)}
                </pre>
              </div>
            ) : (
              <div className="flex items-center justify-center h-64 text-slate-400">
                <div className="text-center">
                  <Mail size={48} className="mx-auto mb-3 text-slate-300" />
                  <p className="text-sm">Send a simulated CEO email to see the Chief Agent's response.</p>
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
