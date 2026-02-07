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
  Zap,
} from 'lucide-react';

interface LayoutProps {
  children: ReactNode;
  currentView: ViewType;
  onNavigate: (view: ViewType) => void;
  openaiConnected?: boolean;
}

const navItems: { id: ViewType; label: string; icon: ReactNode }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} /> },
  { id: 'graph', label: 'Knowledge Graph', icon: <Network size={20} /> },
  { id: 'stakeholders', label: 'Stakeholder Map', icon: <Users size={20} /> },
  { id: 'knowledge', label: 'Source of Truth', icon: <BookOpen size={20} /> },
  { id: 'flow', label: 'Comm Flow', icon: <GitBranch size={20} /> },
  { id: 'conflicts', label: 'Conflicts', icon: <AlertTriangle size={20} /> },
  { id: 'assistant', label: 'AI Assistant', icon: <MessageSquare size={20} /> },
];

export function Layout({ children, currentView, onNavigate, openaiConnected }: LayoutProps) {
  return (
    <div className="flex h-screen bg-gray-950">
      {/* Sidebar */}
      <aside className="w-64 border-r border-gray-800 bg-gray-950 flex flex-col">
        {/* Logo */}
        <div className="p-5 border-b border-gray-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
              <Brain size={20} className="text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white tracking-tight">NexusAI</h1>
              <p className="text-[10px] text-indigo-400 font-medium tracking-widest uppercase">
                AI Chief of Staff
              </p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                currentView === item.id
                  ? 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/20'
                  : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800/50 border border-transparent'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>

        {/* Status */}
        <div className="p-4 border-t border-gray-800">
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <div className="pulse-dot" />
            <span>AI Agents Active</span>
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-gray-500">
            <Zap size={12} className="text-yellow-500" />
            <span>Real-time monitoring</span>
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs">
            <div className={`w-2 h-2 rounded-full ${openaiConnected ? 'bg-green-400' : 'bg-gray-600'}`} />
            <span className={openaiConnected ? 'text-green-400' : 'text-gray-600'}>
              {openaiConnected ? 'OpenAI Connected' : 'OpenAI Not Configured'}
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
