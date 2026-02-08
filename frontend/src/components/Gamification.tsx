import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { LeaderboardEntry, TeamLeaderboardEntry, BadgeInfo } from '../types';
import {
  Trophy, Star, Zap, Medal, Users, Crown, Flame, Award,
  TrendingUp, Target, Shield, Brain,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';

const BADGE_ICONS: Record<string, typeof Trophy> = {
  signal: Zap,
  volume: TrendingUp,
  knowledge: Brain,
  decision: Target,
  conflict: Shield,
  streak: Flame,
  social: Users,
  default: Award,
};

const RANK_ICONS = [Crown, Medal, Star];

export function Gamification() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [teamBoard, setTeamBoard] = useState<TeamLeaderboardEntry[]>([]);
  const [badges, setBadges] = useState<BadgeInfo[]>([]);
  const [tab, setTab] = useState<'players' | 'teams' | 'badges'>('players');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.getLeaderboard('all_time', 20),
      api.getTeamLeaderboard(),
      api.getBadges(),
    ]).then(([lb, tb, bg]) => {
      setLeaderboard(lb);
      setTeamBoard(tb);
      setBadges(bg);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <Trophy size={48} className="text-amber-500 animate-pulse mx-auto mb-4" />
          <p className="text-slate-500">Loading leaderboards...</p>
        </div>
      </div>
    );
  }

  const topTeamData = teamBoard
    .sort((a, b) => b.total_xp - a.total_xp)
    .slice(0, 10)
    .map((t) => ({ name: t.team.replace(/^(Enron-|SNAP-|ML-)/, ''), xp: t.total_xp, avg: Math.round(t.avg_xp) }));

  const COLORS = ['#f59e0b', '#3b82f6', '#10b981', '#8b5cf6', '#ec4899', '#f97316', '#06b6d4', '#84cc16'];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <section className="glow-card rounded-2xl p-6 reveal">
        <div className="flex items-center justify-between">
          <div>
            <p className="kicker">Gamification</p>
            <h1 className="font-display text-3xl text-slate-900 mt-2">Leaderboard & Achievements</h1>
            <p className="text-sm text-slate-600 mt-1">XP earned through messages, knowledge creation, decisions, and conflict resolution.</p>
          </div>
          <div className="flex gap-2">
            {(['players', 'teams', 'badges'] as const).map((t) => (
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

      {/* Players Tab */}
      {tab === 'players' && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 reveal" style={{ animationDelay: '0.05s' }}>
          {/* Top 3 Podium */}
          <div className="glow-card rounded-2xl p-6 lg:col-span-1">
            <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Crown size={18} className="text-amber-500" /> Top Contributors
            </h2>
            <div className="space-y-4">
              {leaderboard.slice(0, 3).map((entry, i) => {
                const RankIcon = RANK_ICONS[i] || Star;
                const colors = ['text-amber-500', 'text-slate-400', 'text-orange-400'];
              const bgs = ['bg-gradient-to-r from-amber-50 to-yellow-50 border-amber-300', 'bg-slate-50 border-slate-200', 'bg-gradient-to-r from-orange-50 to-amber-50 border-orange-200'];
              const shadows = ['shadow-amber-100/50', '', 'shadow-orange-100/50'];
              return (
                <div key={entry.person_id} className={`p-4 rounded-xl border ${bgs[i]} ${shadows[i] ? `shadow-lg ${shadows[i]}` : ''}`}>
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <RankIcon size={28} className={colors[i]} />
                      {i === 0 && <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-400 animate-pulse" />}
                    </div>
                      <div className="flex-1">
                        <div className="font-semibold text-slate-900">{entry.name}</div>
                        <div className="text-xs text-slate-500">{entry.role} - {entry.team}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-slate-900">{entry.xp.toLocaleString()} XP</div>
                        <div className="text-xs text-slate-500">Level {entry.level}</div>
                      </div>
                    </div>
                    {entry.streak_days > 0 && (
                      <div className="mt-2 flex items-center gap-1 text-xs text-orange-600">
                        <Flame size={12} /> {entry.streak_days}-day streak
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Full Leaderboard */}
          <div className="glow-card rounded-2xl p-6 lg:col-span-2">
            <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Trophy size={18} className="text-emerald-600" /> Full Rankings
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-slate-500 uppercase tracking-wider border-b border-slate-200">
                    <th className="pb-3 text-left">#</th>
                    <th className="pb-3 text-left">Name</th>
                    <th className="pb-3 text-left">Team</th>
                    <th className="pb-3 text-right">XP</th>
                    <th className="pb-3 text-right">Level</th>
                    <th className="pb-3 text-right">Streak</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map((entry) => (
                    <tr key={entry.person_id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="py-3 font-semibold text-slate-700">{entry.rank}</td>
                      <td className="py-3">
                        <div className="font-medium text-slate-900">{entry.name}</div>
                        <div className="text-xs text-slate-500">{entry.role}</div>
                      </td>
                      <td className="py-3 text-slate-600">{entry.team}</td>
                      <td className="py-3 text-right font-semibold text-emerald-700">{entry.xp.toLocaleString()}</td>
                      <td className="py-3 text-right">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-xs font-semibold">
                          Lv.{entry.level}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        {entry.streak_days > 0 ? (
                          <span className="flex items-center justify-end gap-1 text-orange-600">
                            <Flame size={12} /> {entry.streak_days}d
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Teams Tab */}
      {tab === 'teams' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 reveal" style={{ animationDelay: '0.05s' }}>
          <div className="glow-card rounded-2xl p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Users size={18} className="text-blue-600" /> Team XP Rankings
            </h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={topTeamData} layout="vertical">
                <XAxis type="number" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} width={120} />
                <Tooltip contentStyle={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }} />
                <Bar dataKey="xp" radius={[0, 4, 4, 0]}>
                  {topTeamData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="glow-card rounded-2xl p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Team Details</h2>
            <div className="space-y-3">
              {teamBoard.sort((a, b) => b.total_xp - a.total_xp).map((team) => (
                <div key={team.team} className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-slate-900">{team.team}</div>
                      <div className="text-xs text-slate-500">{team.member_count} members</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-emerald-700">{team.total_xp.toLocaleString()} XP</div>
                      <div className="text-xs text-slate-500">avg {Math.round(team.avg_xp)} / person</div>
                    </div>
                  </div>
                  {team.top_contributor && (
                    <div className="mt-2 text-xs text-slate-600 flex items-center gap-1">
                      <Star size={12} className="text-amber-500" />
                      Top: {team.top_contributor}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Badges Tab */}
      {tab === 'badges' && (
        <section className="glow-card rounded-2xl p-6 reveal" style={{ animationDelay: '0.05s' }}>
          <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <Award size={18} className="text-purple-600" /> Badge Catalog
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {badges.map((badge) => {
              const IconComponent = BADGE_ICONS[badge.category] || BADGE_ICONS.default;
              return (
                <div
                  key={badge.id}
                  className="p-5 rounded-xl border border-slate-200 bg-white hover:shadow-md transition"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-12 h-12 rounded-xl flex items-center justify-center"
                      style={{ backgroundColor: `${badge.color}20`, color: badge.color }}
                    >
                      <IconComponent size={24} />
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900">{badge.name}</div>
                      <div className="text-xs font-medium" style={{ color: badge.color }}>
                        +{badge.xp_value} XP
                      </div>
                    </div>
                  </div>
                  <p className="mt-3 text-sm text-slate-600">{badge.description}</p>
                  <div className="mt-2 text-xs text-slate-500">{badge.requirement}</div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
