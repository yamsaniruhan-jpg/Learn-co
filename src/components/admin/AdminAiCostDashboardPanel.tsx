import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Coins,
  Cpu,
  Database,
  DollarSign,
  Layers,
  Plus,
  RefreshCw,
  Save,
  Sliders,
  Trash2,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AiCostClient } from '../../services/aiCostClient';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Dialog } from '../ui/Dialog';
import { emitAiCreditsUpdated } from '../common/AIUsageIndicator';
import type { AdminAiCostDashboard, AiCostConfigState } from '../../types/aiCost';

interface AdminAiCostDashboardPanelProps {
  onNotify: (msg: string) => void;
}

export const AdminAiCostDashboardPanel: React.FC<AdminAiCostDashboardPanelProps> = ({ onNotify }) => {
  const [windowDays, setWindowDays] = useState<number>(30);
  const [dashboard, setDashboard] = useState<AdminAiCostDashboard | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [savingConfig, setSavingConfig] = useState<boolean>(false);
  const [clearingCache, setClearingCache] = useState<boolean>(false);

  // Editable config draft
  const [configDraft, setConfigDraft] = useState<AiCostConfigState | null>(null);

  // Credit adjustment modal state
  const [creditTargetUserId, setCreditTargetUserId] = useState<string>('');
  const [creditAmount, setCreditAmount] = useState<string>('50');
  const [creditReason, setCreditReason] = useState<string>('Admin credit grant');
  const [isCreditModalOpen, setIsCreditModalOpen] = useState<boolean>(false);
  const [adjustingCredits, setAdjustingCredits] = useState<boolean>(false);

  // Question Bank Batch Generator state
  const [batchSubject, setBatchSubject] = useState<string>('cs');
  const [batchTopic, setBatchTopic] = useState<string>('');
  const [batchDifficulty, setBatchDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [batchType, setBatchType] = useState<'multiple_choice' | 'true_false' | 'fill_in_blank' | 'match'>('multiple_choice');
  const [batchCount, setBatchCount] = useState<number>(5);
  const [generatingBatch, setGeneratingBatch] = useState<boolean>(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await AiCostClient.getAdminAiCosts(windowDays);
      setDashboard(data);
      setConfigDraft(data.config);
    } catch (err: any) {
      setError(err?.message || 'Unable to load AI cost governance metrics.');
    } finally {
      setLoading(false);
    }
  }, [windowDays]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleClearCache = async () => {
    setClearingCache(true);
    try {
      const res = await AiCostClient.clearAdminAiCache();
      onNotify(`Cleared ${res.clearedPersistent} persistent cache entries and ${res.clearedCopilot} Copilot cache entries.`);
      await loadDashboard();
    } catch (err: any) {
      onNotify(err?.message || 'Failed to clear caches.');
    } finally {
      setClearingCache(false);
    }
  };

  const handleSaveConfig = async () => {
    if (!configDraft) return;
    setSavingConfig(true);
    try {
      const updated = await AiCostClient.updateAdminAiConfig({
        models: configDraft.models,
        limits: configDraft.limits,
        alerts: configDraft.alerts,
        cache: configDraft.cache,
      });
      setConfigDraft(updated);
      onNotify('Saved AI model routing, quota limits, and alert thresholds.');
      await loadDashboard();
    } catch (err: any) {
      onNotify(err?.message || 'Failed to update AI cost configuration.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleAdjustCredits = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(creditAmount);
    if (!creditTargetUserId.trim() || !Number.isFinite(numeric) || numeric === 0) return;
    setAdjustingCredits(true);
    try {
      await AiCostClient.adjustUserAiCredits({
        targetUserId: creditTargetUserId.trim(),
        amount: Math.round(numeric),
        reason: creditReason.trim() || 'Admin manual adjustment',
      });
      emitAiCreditsUpdated();
      onNotify(`Adjusted AI credits by ${numeric > 0 ? `+${numeric}` : numeric} for ${creditTargetUserId.trim()}.`);
      setIsCreditModalOpen(false);
      await loadDashboard();
    } catch (err: any) {
      onNotify(err?.message || 'Credit adjustment failed.');
    } finally {
      setAdjustingCredits(false);
    }
  };

  const handleGenerateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchTopic.trim()) return;
    setGeneratingBatch(true);
    try {
      const res = await AiCostClient.generateAdminQuestionBatch({
        subject: batchSubject,
        topic: batchTopic.trim(),
        difficulty: batchDifficulty,
        questionType: batchType,
        count: batchCount,
      });
      onNotify(`Added ${res.storedCount} reusable ${batchType.replace(/_/g, ' ')} question(s) to Question Bank (total: ${res.bankStats.totalCount}).`);
      setBatchTopic('');
      await loadDashboard();
    } catch (err: any) {
      onNotify(err?.message || 'Batch Question Bank generation failed.');
    } finally {
      setGeneratingBatch(false);
    }
  };

  if (loading && !dashboard) {
    return (
      <div className="p-8 rounded-2xl border border-[#E4E2F2] dark:border-slate-800 bg-white dark:bg-slate-900 text-center text-sm text-slate-500">
        Loading AI expenditure, token telemetry, and cache analytics...
      </div>
    );
  }

  if (error && !dashboard) {
    return (
      <div className="p-6 rounded-2xl border border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300 flex items-center justify-between gap-4">
        <span>{error}</span>
        <Button size="sm" variant="outline" onClick={() => void loadDashboard()}>
          Retry
        </Button>
      </div>
    );
  }

  if (!dashboard) return null;
  const s = dashboard.summary;

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E2F2] dark:border-slate-800">
        <div>
          <h2 className="text-lg font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <span>AI Cost Governance &amp; Efficiency Monitor</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Real-time spend, cache hit rates, Question Bank reuse, model distribution, and server-side quota enforcement.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            {[7, 14, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setWindowDays(d)}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg cursor-pointer tabular-nums ${
                  windowDays === d
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Coins className="w-4 h-4 text-amber-500" />}
            onClick={() => setIsCreditModalOpen(true)}
          >
            Grant Credits
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Trash2 className="w-4 h-4 text-rose-500" />}
            onClick={() => void handleClearCache()}
            disabled={clearingCache}
          >
            {clearingCache ? 'Clearing...' : 'Clear Cache'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => void loadDashboard()}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* Active Alerts */}
      {dashboard.alerts.length > 0 && (
        <div className="space-y-2">
          {dashboard.alerts.map((alert) => (
            <div
              key={alert.id}
              className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 text-xs font-semibold ${
                alert.severity === 'critical'
                  ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                  : 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{alert.message}</span>
              </div>
              <span className="tabular-nums font-black shrink-0 uppercase">{alert.severity}</span>
            </div>
          ))}
        </div>
      )}

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="p-4 border-[#E4E2F2] dark:border-slate-800">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total AI Spend ({windowDays}d)</div>
          <div className="text-2xl font-black tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            ${s.totalSpendUsd.toFixed(4)}
          </div>
          <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
            Est. Saved: ${s.totalSavedUsd.toFixed(4)}
          </div>
        </Card>

        <Card className="p-4 border-[#E4E2F2] dark:border-slate-800">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Daily / Monthly Spend</div>
          <div className="text-2xl font-black tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            ${s.dailySpendUsd.toFixed(4)}
          </div>
          <div className="text-[11px] font-semibold text-slate-500 mt-0.5 tabular-nums">
            Month: ${s.monthlySpendUsd.toFixed(4)} / ${dashboard.config.limits.monthlySpendLimitUsd}
          </div>
        </Card>

        <Card className="p-4 border-[#E4E2F2] dark:border-slate-800">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total AI Operations</div>
          <div className="text-2xl font-black tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {s.totalRequests.toLocaleString()}
          </div>
          <div className="text-[11px] font-semibold text-slate-500 mt-0.5 tabular-nums">
            Avg/User: ${s.avgCostPerUserUsd.toFixed(4)} ({s.activeUsers} users)
          </div>
        </Card>

        <Card className="p-4 border-[#E4E2F2] dark:border-slate-800">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Cache &amp; Bank Reuse Rate</div>
          <div className="text-2xl font-black tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            {s.cacheHitRatePct.toFixed(1)}%
          </div>
          <div className="text-[11px] font-semibold text-slate-500 mt-0.5 tabular-nums">
            Cache: {s.cacheHits} · Bank: {s.questionBankHits} ({s.questionBankSize} stored)
          </div>
        </Card>

        <Card className="p-4 border-[#E4E2F2] dark:border-slate-800">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Input Tokens</div>
          <div className="text-xl font-black tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {s.totalInputTokens.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            Prompt compaction saved {s.totalTokensSaved.toLocaleString()} tok
          </div>
        </Card>

        <Card className="p-4 border-[#E4E2F2] dark:border-slate-800">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Output Tokens</div>
          <div className="text-xl font-black tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {s.totalOutputTokens.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Bounded by per-feature output caps</div>
        </Card>

        <Card className="p-4 border-[#E4E2F2] dark:border-slate-800">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Cache Layers Breakdown</div>
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1.5 space-y-0.5 tabular-nums">
            <div>Exact: {dashboard.cacheBreakdown.exactHits} · Semantic: {dashboard.cacheBreakdown.semanticHits}</div>
            <div>FAQ: {dashboard.cacheBreakdown.faqHits} · Bank: {dashboard.cacheBreakdown.questionBankHits}</div>
          </div>
        </Card>

        <Card className="p-4 border-[#E4E2F2] dark:border-slate-800">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Active Cache Store</div>
          <div className="text-xl font-black tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {dashboard.cacheBreakdown.persistentEntries} entries
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Redis: {dashboard.cacheBreakdown.redisActive ? 'Connected' : 'DB Persistent Fallback'}
          </div>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5 border-[#E4E2F2] dark:border-slate-800">
          <h3 className="text-sm font-black text-slate-900 dark:text-slate-100 mb-3 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-indigo-500" />
            <span>Daily Spend vs. Estimated Savings (USD)</span>
          </h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dashboard.dailySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="spendUsd" name="Actual Spend ($)" stroke="#4F46E5" fill="#4F46E5" fillOpacity={0.2} />
                <Area type="monotone" dataKey="savedUsd" name="Est. Saved ($)" stroke="#10B981" fill="#10B981" fillOpacity={0.2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 border-[#E4E2F2] dark:border-slate-800">
          <h3 className="text-sm font-black text-slate-900 dark:text-slate-100 mb-3 flex items-center gap-2">
            <Layers className="w-4 h-4 text-emerald-500" />
            <span>Requests &amp; Spend by Feature</span>
          </h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dashboard.byFeature.slice(0, 8)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="feature" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="requests" name="Total Calls" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                <Bar dataKey="cacheHits" name="Cache/Bank Hits" fill="#10B981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Model Usage & Most Expensive Operations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5 border-[#E4E2F2] dark:border-slate-800 space-y-3">
          <h3 className="text-sm font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-indigo-500" />
            <span>Model Usage Distribution</span>
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-slate-200 dark:border-slate-700 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="py-2 pr-2">Model</th>
                  <th className="py-2 px-2">Tier</th>
                  <th className="py-2 px-2 text-right">Calls</th>
                  <th className="py-2 px-2 text-right">Tokens</th>
                  <th className="py-2 pl-2 text-right">Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {dashboard.byModel.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-4 text-center text-slate-500">
                      No AI calls recorded in this window.
                    </td>
                  </tr>
                ) : (
                  dashboard.byModel.map((m) => (
                    <tr key={`${m.model}-${m.tier}`}>
                      <td className="py-2 pr-2 font-bold text-slate-900 dark:text-slate-100">{m.model}</td>
                      <td className="py-2 px-2 uppercase text-[10px] font-bold text-slate-500">{m.tier}</td>
                      <td className="py-2 px-2 text-right">{m.requests} ({m.sharePct.toFixed(0)}%)</td>
                      <td className="py-2 px-2 text-right">{(m.inputTokens + m.outputTokens).toLocaleString()}</td>
                      <td className="py-2 pl-2 text-right font-bold">${m.spendUsd.toFixed(4)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="p-5 border-[#E4E2F2] dark:border-slate-800 space-y-3">
          <h3 className="text-sm font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-amber-500" />
            <span>Most Expensive AI Operations</span>
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-slate-200 dark:border-slate-700 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="py-2 pr-2">Operation</th>
                  <th className="py-2 px-2">Model</th>
                  <th className="py-2 px-2 text-right">Tokens</th>
                  <th className="py-2 pl-2 text-right">Cost (USD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {dashboard.mostExpensiveOperations.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-4 text-center text-slate-500">
                      No paid operations recorded yet.
                    </td>
                  </tr>
                ) : (
                  dashboard.mostExpensiveOperations.slice(0, 8).map((op) => (
                    <tr key={op.id}>
                      <td className="py-2 pr-2 font-bold text-slate-900 dark:text-slate-100">{op.feature}</td>
                      <td className="py-2 px-2 text-slate-600 dark:text-slate-400">{op.model}</td>
                      <td className="py-2 px-2 text-right">{(op.inputTokens + op.outputTokens).toLocaleString()}</td>
                      <td className="py-2 pl-2 text-right font-bold">${op.estimatedCostUsd.toFixed(5)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Top Users + Question Bank Batch Generator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 p-5 border-[#E4E2F2] dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-500" />
              <span>Per-User Spend &amp; Credit Balances</span>
            </h3>
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setIsCreditModalOpen(true)}
            >
              Adjust Credits
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-slate-200 dark:border-slate-700 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="py-2 pr-2">User</th>
                  <th className="py-2 px-2 text-right">Requests</th>
                  <th className="py-2 px-2 text-right">Spend ($)</th>
                  <th className="py-2 px-2 text-right">Credits Left</th>
                  <th className="py-2 pl-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {dashboard.topUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-4 text-center text-slate-500">
                      No per-user AI records yet.
                    </td>
                  </tr>
                ) : (
                  dashboard.topUsers.slice(0, 10).map((u) => (
                    <tr key={u.userId}>
                      <td className="py-2 pr-2 font-semibold text-slate-900 dark:text-slate-100">
                        <div>{u.displayName || u.userId}</div>
                        {u.email && <div className="text-[10px] text-slate-500">{u.email}</div>}
                      </td>
                      <td className="py-2 px-2 text-right">{u.requests}</td>
                      <td className="py-2 px-2 text-right">${u.spendUsd.toFixed(4)}</td>
                      <td className="py-2 px-2 text-right font-bold">{u.creditBalance}</td>
                      <td className="py-2 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setCreditTargetUserId(u.userId);
                            setCreditAmount('50');
                            setIsCreditModalOpen(true);
                          }}
                          className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline cursor-pointer"
                        >
                          + Credits
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="lg:col-span-5 p-5 border-[#E4E2F2] dark:border-slate-800 space-y-3">
          <h3 className="text-sm font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Database className="w-4 h-4 text-emerald-500" />
            <span>Batch Populate Reusable Question Bank</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pre-generate batches of reusable questions so future student quiz requests cost 0 AI tokens and 0 credits.
          </p>
          <form onSubmit={handleGenerateBatch} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Batch Subject"
                value={batchSubject}
                onChange={(e) => setBatchSubject(e.target.value)}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold"
              >
                <option value="math">Mathematics</option>
                <option value="cs">Computer Science</option>
                <option value="physics">Physics</option>
                <option value="chemistry">Chemistry</option>
                <option value="biology">Biology</option>
                <option value="data_science">Data Science</option>
              </select>
              <select
                aria-label="Batch Difficulty"
                value={batchDifficulty}
                onChange={(e) => setBatchDifficulty(e.target.value as any)}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Batch Question Type"
                value={batchType}
                onChange={(e) => setBatchType(e.target.value as any)}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold"
              >
                <option value="multiple_choice">Multiple Choice</option>
                <option value="true_false">True / False</option>
                <option value="fill_in_blank">Fill in the Blank</option>
                <option value="match">Match Pairs</option>
              </select>
              <input
                type="number"
                min={1}
                max={15}
                value={batchCount}
                onChange={(e) => setBatchCount(Math.max(1, Math.min(15, Number(e.target.value) || 5)))}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums"
              />
            </div>
            <input
              type="text"
              required
              value={batchTopic}
              onChange={(e) => setBatchTopic(e.target.value)}
              placeholder="Topic (e.g. Bayes Theorem, Binary Trees, Electrochemistry)"
              className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
            <Button type="submit" variant="primary" size="sm" disabled={generatingBatch || !batchTopic.trim()}>
              {generatingBatch ? 'Generating Batch...' : 'Generate & Store Batch'}
            </Button>
          </form>
        </Card>
      </div>

      {/* Configurable Routing, Quotas & Alerts */}
      {configDraft && (
        <Card className="p-5 border-[#E4E2F2] dark:border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-indigo-500" />
              <span>Model Routing, Quotas &amp; Spending Alert Configuration</span>
            </h3>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Save className="w-4 h-4" />}
              onClick={() => void handleSaveConfig()}
              disabled={savingConfig}
            >
              {savingConfig ? 'Saving...' : 'Save Governance Config'}
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="space-y-1">
              <label className="font-bold text-slate-600 dark:text-slate-400">Lite Tier Model (Simple Tasks)</label>
              <input
                type="text"
                value={configDraft.models.lite}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, models: { ...configDraft.models, lite: e.target.value } })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-600 dark:text-slate-400">Standard Tier Model</label>
              <input
                type="text"
                value={configDraft.models.standard}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, models: { ...configDraft.models, standard: e.target.value } })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-600 dark:text-slate-400">Advanced Reasoning Model</label>
              <input
                type="text"
                value={configDraft.models.advanced}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, models: { ...configDraft.models, advanced: e.target.value } })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-600 dark:text-slate-400">Global Daily Spend Limit (USD)</label>
              <input
                type="number"
                step="0.5"
                min={0.01}
                value={configDraft.limits.dailySpendLimitUsd}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    limits: { ...configDraft.limits, dailySpendLimitUsd: Number(e.target.value) || 25 },
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-600 dark:text-slate-400">Global Monthly Spend Limit (USD)</label>
              <input
                type="number"
                step="1"
                min={0.01}
                value={configDraft.limits.monthlySpendLimitUsd}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    limits: { ...configDraft.limits, monthlySpendLimitUsd: Number(e.target.value) || 400 },
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-600 dark:text-slate-400">Daily Spend Alert Threshold (USD)</label>
              <input
                type="number"
                step="0.5"
                min={0.01}
                value={configDraft.alerts.dailySpendAlertUsd}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    alerts: { ...configDraft.alerts, dailySpendAlertUsd: Number(e.target.value) || 15 },
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-600 dark:text-slate-400">Free Tier Daily Req Limit</label>
              <input
                type="number"
                min={1}
                value={configDraft.limits.dailyRequestLimitByTier.free}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    limits: {
                      ...configDraft.limits,
                      dailyRequestLimitByTier: {
                        ...configDraft.limits.dailyRequestLimitByTier,
                        free: Math.max(1, Number(e.target.value) || 40),
                      },
                    },
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-600 dark:text-slate-400">Semantic Cache Threshold (0.6-0.98)</label>
              <input
                type="number"
                step="0.02"
                min={0.6}
                max={0.98}
                value={configDraft.cache.semanticThreshold}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    cache: {
                      ...configDraft.cache,
                      semanticThreshold: Math.min(0.98, Math.max(0.6, Number(e.target.value) || 0.84)),
                    },
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums"
              />
            </div>
            <div className="flex items-center gap-4 pt-5">
              <label className="inline-flex items-center gap-2 font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={configDraft.cache.enabled}
                  onChange={(e) =>
                    setConfigDraft({
                      ...configDraft,
                      cache: { ...configDraft.cache, enabled: e.target.checked },
                    })
                  }
                />
                <span>Response Cache</span>
              </label>
              <label className="inline-flex items-center gap-2 font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={configDraft.cache.semanticEnabled}
                  onChange={(e) =>
                    setConfigDraft({
                      ...configDraft,
                      cache: { ...configDraft.cache, semanticEnabled: e.target.checked },
                    })
                  }
                />
                <span>Semantic Cache</span>
              </label>
            </div>
          </div>
        </Card>
      )}

      {/* Grant / Deduct User Credits Modal */}
      <Dialog
        isOpen={isCreditModalOpen}
        onClose={() => setIsCreditModalOpen(false)}
        title="Adjust User AI Credits"
        description="Server-verified credit grants or deductions recorded to the tamper-proof credit ledger."
        maxWidth="md"
      >
        <form onSubmit={handleAdjustCredits} className="space-y-4 text-xs">
          <div className="space-y-1">
            <label className="font-bold text-slate-700 dark:text-slate-300">Target User ID</label>
            <input
              type="text"
              required
              value={creditTargetUserId}
              onChange={(e) => setCreditTargetUserId(e.target.value)}
              placeholder="e.g. usr-123..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div className="space-y-1">
            <label className="font-bold text-slate-700 dark:text-slate-300">Credit Delta (positive to grant, negative to deduct)</label>
            <input
              type="number"
              required
              value={creditAmount}
              onChange={(e) => setCreditAmount(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <label className="font-bold text-slate-700 dark:text-slate-300">Audit Reason</label>
            <input
              type="text"
              value={creditReason}
              onChange={(e) => setCreditReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsCreditModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={adjustingCredits}>
              {adjustingCredits ? 'Applying...' : 'Apply Credit Adjustment'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};
