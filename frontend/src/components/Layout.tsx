import { ReactNode } from 'react';
import type { ViewType } from '../types';
import {
  LayoutDashboard,
  Network,
  Users,
  BookOpen,
  GitBranch,
  AlertTriangle,
  MessageSquare,
  Brain,
  Radar,
  Trophy,
  Mail,
  Link2,
  Shield,
} from 'lucide-react';

interface LayoutProps {
  children: ReactNode;
  currentView: ViewType;
  onNavigate: (view: ViewType) => void;
  openaiConnected?: boolean;
}

const navItems: { id: ViewType; label: string; icon: ReactNode; group?: string }[] = [
  { id: 'dashboard', label: 'Command Center', icon: <LayoutDashboard size={18} />, group: 'core' },
  { id: 'graph', label: 'Signal Map', icon: <Network size={18} />, group: 'core' },
  { id: 'stakeholders', label: 'Stakeholder Constellation', icon: <Users size={18} />, group: 'core' },
  { id: 'knowledge', label: 'Truth Ledger', icon: <BookOpen size={18} />, group: 'core' },
  { id: 'flow', label: 'Flow Loom', icon: <GitBranch size={18} />, group: 'core' },
  { id: 'conflicts', label: 'Noise Firewall', icon: <AlertTriangle size={18} />, group: 'core' },
  { id: 'assistant', label: 'Command Bridge', icon: <MessageSquare size={18} />, group: 'core' },
  { id: 'email-log', label: 'Chief Decisions', icon: <Shield size={18} />, group: 'chief' },
  { id: 'gamification', label: 'Leaderboard', icon: <Trophy size={18} />, group: 'chief' },
  { id: 'team-connections', label: 'Team Connections', icon: <Link2 size={18} />, group: 'chief' },
];

export function Layout({ children, currentView, onNavigate, openaiConnected }: LayoutProps) {
  return (
    <div className="app-shell flex h-screen">
      {/* Sidebar */}
      <aside className="side-rail w-72 flex flex-col">
        {/* Logo */}
        <div className="p-6 border-b border-black/5">
          <div className="flex items-center gap-3">
            <div className="brand-orb w-11 h-11 rounded-2xl flex items-center justify-center relative">
              <Brain size={18} className="text-white" />
              <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-white" />
            </div>
            <div>
              <h1 className="text-lg font-display text-slate-900 tracking-tight">
                Nexus<span className="text-teal-600">AI</span>
              </h1>
              <p className="kicker" style={{ fontSize: '9px', letterSpacing: '0.28em' }}>Intelligence Layer</p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
          {navItems.filter((i) => i.group === 'core').map((item) => (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`nav-pill w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm ${
                currentView === item.id ? 'active font-semibold' : 'font-medium'
              }`}
            >
              {item.icon}
              <span className="text-left">{item.label}</span>
            </button>
          ))}

          <div className="pt-3 pb-1 px-3">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Chief Agent</span>
          </div>

          {navItems.filter((i) => i.group === 'chief').map((item) => (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`nav-pill w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm ${
                currentView === item.id ? 'active font-semibold' : 'font-medium'
              }`}
            >
              {item.icon}
              <span className="text-left">{item.label}</span>
            </button>
          ))}
        </nav>

        {/* Status */}
        <div className="p-5 border-t border-black/5 space-y-3 text-xs">
          <div className="flex items-center gap-2 text-[11px] text-slate-600 font-semibold">
            <span className="pulse-dot" />
            Agent Mesh Live
          </div>
          <div className="grid grid-cols-2 gap-2">
            {['Memory', 'Coordinator', 'Critic', 'Chief'].map((label) => (
              <span key={label} className="status-chip">
                <Radar size={10} />
                {label}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <span className={`h-2 w-2 rounded-full ${openaiConnected ? 'bg-emerald-500' : 'bg-slate-300'}`} />
            <span className={openaiConnected ? 'text-emerald-600' : 'text-slate-400'}>
              {openaiConnected ? 'LLM connected' : 'LLM not configured'}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
