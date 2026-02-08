import { useState, useCallback, useMemo, useEffect } from 'react';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { KnowledgeGraphView } from './components/KnowledgeGraph';
import { StakeholderMap } from './components/StakeholderMap';
import { SourceOfTruth } from './components/SourceOfTruth';
import { CommunicationFlow } from './components/CommunicationFlow';
import { ConflictDetection } from './components/ConflictDetection';
import { AIAssistant } from './components/AIAssistant';
import { Gamification } from './components/Gamification';
import { EmailLog } from './components/EmailLog';
import { TeamConnections } from './components/TeamConnections';
import type { ViewType } from './types';
import { api } from './api/client';

export default function App() {
  const [currentView, setCurrentView] = useState<ViewType>('dashboard');
  const [openaiStatus, setOpenaiStatus] = useState<boolean>(false);

  useEffect(() => {
    api.health().then((h: any) => {
      setOpenaiStatus(h.openai_connected ?? false);
    }).catch(() => {});
  }, []);

  const handleNavigate = useCallback((view: ViewType) => {
    setCurrentView(view);
  }, []);

  const views = useMemo(() => [
    { id: 'dashboard' as ViewType, component: <Dashboard onNavigate={handleNavigate} /> },
    { id: 'graph' as ViewType, component: <KnowledgeGraphView /> },
    { id: 'stakeholders' as ViewType, component: <StakeholderMap /> },
    { id: 'knowledge' as ViewType, component: <SourceOfTruth /> },
    { id: 'flow' as ViewType, component: <CommunicationFlow /> },
    { id: 'conflicts' as ViewType, component: <ConflictDetection /> },
    { id: 'assistant' as ViewType, component: <AIAssistant /> },
    { id: 'gamification' as ViewType, component: <Gamification /> },
    { id: 'email-log' as ViewType, component: <EmailLog /> },
    { id: 'team-connections' as ViewType, component: <TeamConnections /> },
  ], [handleNavigate]);

  return (
    <Layout currentView={currentView} onNavigate={handleNavigate} openaiConnected={openaiStatus}>
      {views.map((v) => (
        <div
          key={v.id}
          style={{ display: currentView === v.id ? 'block' : 'none' }}
          className="h-full"
        >
          {v.component}
        </div>
      ))}
    </Layout>
  );
}
