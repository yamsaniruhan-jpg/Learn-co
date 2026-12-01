import React, { useState, useEffect } from 'react';
import { BarChart3, CheckCircle2, TrendingUp, ShieldCheck, Target, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '../ui/Button';
import { AnalyticsClient } from '../../services/analyticsClient';
import { LearnerAnalyticsDashboardData } from '../../types/analytics';

interface ExamForecasterViewProps {
  onNavigateToTab: (tabId: string) => void;
}

export const ExamForecasterView: React.FC<ExamForecasterViewProps> = ({ onNavigateToTab }) => {
  const [data, setData] = useState<LearnerAnalyticsDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    AnalyticsClient.getDashboard()
      .then((res) => {
        if (active) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load readiness forecast');
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const readiness = data?.examReadiness;
  const activeSubjects = (data?.subjectSummaries || []).filter((s) => s.totalAttempts > 0);
  const isColdStart = !data || data.isColdStart || data.totalAttemptsCount === 0;

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in duration-200 pb-12">
      <div className="rounded-2xl bg-[#191536] dark:bg-[#111114] text-white p-6 sm:p-8 shadow-[0_6px_0_#4B3CC4] dark:shadow-[0_6px_0_#252530] border-2 border-[#6C5CE7] dark:border-[#2C2C38] flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#2A2452] dark:bg-[#18181F] text-xs font-bold text-[#CCFF00] border-2 border-[#5547B8] dark:border-[#2C2C38] whitespace-nowrap">
            <BarChart3 className="w-3.5 h-3.5 text-[#CCFF00]" />
            <span>Predictive Grade Forecasting & Readiness Intelligence</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            AI Exam Forecaster & Readiness Index
          </h1>
          <p className="text-sm text-[#D7D0FF] dark:text-[#B8B8C6] max-w-xl">
            Statistical projection of exam readiness calculated from your verified practice attempts, concept masteries, and syllabus coverage.
          </p>
        </div>
        <Button
          variant="primary"
          size="md"
          onClick={() => onNavigateToTab('practice')}
          className="min-h-[44px] shrink-0"
        >
          Practice Arena
        </Button>
      </div>

      {isLoading ? (
        <div className="p-10 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] flex items-center justify-center gap-3 text-sm text-[#48436E] dark:text-[#B8B8C6]">
          <Loader2 className="w-5 h-5 animate-spin text-[#6C5CE7] dark:text-[#CCFF00]" />
          <span>Calculating predictive exam readiness from telemetry...</span>
        </div>
      ) : error ? (
        <div className="p-8 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF]">
                Sign in or start practicing to view personalized forecasts
              </h3>
              <p className="text-xs text-[#48436E] dark:text-[#B8B8C6] mt-0.5">{error}</p>
            </div>
          </div>
          <Button variant="primary" size="sm" onClick={() => onNavigateToTab('practice')} className="min-h-[44px]">
            Start Diagnostic Practice
          </Button>
        </div>
      ) : isColdStart || !readiness ? (
        <div className="p-8 sm:p-10 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#ECE8FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#6C5CE7] dark:text-[#CCFF00] flex items-center justify-center mx-auto">
            <Target className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-lg font-bold text-[#191536] dark:text-[#FFFFFF]">
              No Diagnostic Telemetry Yet
            </h2>
            <p className="text-xs sm:text-sm text-[#48436E] dark:text-[#B8B8C6]">
              Complete practice questions in the Practice Arena to unlock real-time score forecasting, syllabus coverage tracking, and concept mastery bands.
            </p>
          </div>
          <Button variant="primary" size="md" onClick={() => onNavigateToTab('practice')} className="min-h-[44px]">
            Launch First Diagnostic Drill
          </Button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] space-y-2">
              <span className="text-xs font-bold text-[#48436E] dark:text-[#9494A3] uppercase tracking-wider">
                {readiness.examName || 'Overall Exam Readiness'}
              </span>
              <div className="text-3xl font-black text-[#191536] dark:text-[#FFFFFF] tabular-nums">
                {Math.round(readiness.estimatedReadinessScore)}%
              </div>
              <p className="text-xs text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Band: {readiness.readinessBand.replace(/_/g, ' ')}</span>
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] space-y-2">
              <span className="text-xs font-bold text-[#48436E] dark:text-[#9494A3] uppercase tracking-wider">
                Syllabus & Concept Mastery
              </span>
              <div className="text-3xl font-black text-[#191536] dark:text-[#FFFFFF] tabular-nums">
                {Math.round(readiness.conceptMasteryPercent)}%
              </div>
              <p className="text-xs text-[#6C5CE7] dark:text-[#CCFF00] font-bold flex items-center gap-1 tabular-nums">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{Math.round(readiness.syllabusCoveragePercent)}% Syllabus Coverage</span>
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] space-y-2">
              <span className="text-xs font-bold text-[#48436E] dark:text-[#9494A3] uppercase tracking-wider">
                Verified Diagnostic Accuracy
              </span>
              <div className="text-3xl font-black text-[#191536] dark:text-[#FFFFFF] tabular-nums">
                {data.overallAccuracy !== null ? `${Math.round(data.overallAccuracy)}%` : 'N/A'}
              </div>
              <p className="text-xs text-[#48436E] dark:text-[#B8B8C6] font-bold flex items-center gap-1 tabular-nums">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Across {data.totalAttemptsCount} Verified Attempts</span>
              </p>
            </div>
          </div>

          {readiness.summaryNarrative && (
            <div className="p-5 rounded-2xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs sm:text-sm text-[#191536] dark:text-[#FFFFFF] leading-relaxed">
              <span className="font-bold text-[#191536] dark:text-[#FFFFFF] mr-1.5">Readiness Brief:</span>
              {readiness.summaryNarrative}
            </div>
          )}

          {activeSubjects.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeSubjects.map((subj) => (
                <div
                  key={subj.subjectId}
                  className="p-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF]">
                      {subj.name}
                    </span>
                    <span className="text-xs font-bold text-[#6C5CE7] dark:text-[#CCFF00] tabular-nums whitespace-nowrap">
                      {Math.round(subj.masteryPercentage)}% Mastery
                    </span>
                  </div>
                  <div className="text-xs text-[#48436E] dark:text-[#B8B8C6] flex items-center justify-between tabular-nums">
                    <span>Accuracy: {subj.accuracyPercentage !== null ? `${Math.round(subj.accuracyPercentage)}%` : 'N/A'}</span>
                    <span>{subj.totalAttempts} attempts</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

