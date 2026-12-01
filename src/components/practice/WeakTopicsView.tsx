import React from 'react';
import { WeakTopicSignal, SubjectId } from '../../types/curriculum';
import { AlertTriangle, Zap, RotateCcw, ShieldAlert, ArrowRight, Clock } from 'lucide-react';

interface WeakTopicsViewProps {
  weakTopics: WeakTopicSignal[];
  onStartTargetedDrill: (topicId: string, subjectId: SubjectId, topicTitle: string) => void;
}

export const WeakTopicsView: React.FC<WeakTopicsViewProps> = ({
  weakTopics,
  onStartTargetedDrill,
}) => {
  const getDecayBadge = (risk: string) => {
    switch (risk) {
      case 'critical':
        return <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-[#FFE0E2] text-rose-800 dark:bg-[#361116] dark:text-rose-300 border border-[#E86D72] dark:border-[#8F2833]">Critical Decay</span>;
      case 'high':
        return <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-[#FFF0C7] text-amber-800 dark:bg-[#2F2107] dark:text-amber-300 border border-[#E6B84D] dark:border-[#996B15]">High Risk</span>;
      case 'moderate':
      default:
        return <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-[#ECE8FF] text-[#4737C9] dark:bg-[#1E1E26] dark:text-[#CCFF00] border border-[#C8BFEB] dark:border-[#2C2C38]">Moderate</span>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#361116] dark:bg-[#1A0D10] p-6 rounded-2xl border-2 border-[#8F2833] dark:border-[#8F2833] text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-[0_3px_0_#8F2833]">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <ShieldAlert className="w-5 h-5 text-rose-400" />
            <h2 className="text-lg font-bold font-display">Algorithmic Weak Topics & Knowledge Decay</h2>
          </div>
          <p className="text-xs text-rose-100 max-w-2xl leading-relaxed">
            Learn.co's Bayesian spaced-retention engine analyzes your accuracy rate and elapsed time between attempts to pinpoint foundational invariant gaps.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {weakTopics && weakTopics.length > 0 ? (
          weakTopics.map((topic) => (
            <div
              key={topic.topicId}
              className="bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-2xl p-5 shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-colors hover:border-[#6C5CE7] dark:hover:border-[#CCFF00]"
            >
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold font-mono uppercase bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#B8B8C6]">
                    {topic.subjectId}
                  </span>
                  <span className="text-sm font-bold text-[#191536] dark:text-white font-display">
                    {topic.topicTitle}
                  </span>
                  {getDecayBadge(topic.decayRisk)}
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-[#48436E] dark:text-[#B8B8C6] tabular-nums">
                  <span>
                    Empirical Accuracy: <strong className="text-rose-600 dark:text-rose-400 font-mono">{topic.accuracyRate}%</strong> ({topic.incorrectAttempts} incorrect / {topic.totalAttempts} total)
                  </span>
                  <span>•</span>
                  <span>{topic.recommendedAction}</span>
                </div>
              </div>

              <button
                onClick={() => onStartTargetedDrill(topic.topicId, topic.subjectId, topic.topicTitle)}
                className="px-4 py-2 bg-[#6C5CE7] hover:bg-[#5B4BC4] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-3.5 h-3.5 fill-current text-amber-300 dark:text-[#09090B]" />
                <span>Launch 5-Question Drill</span>
              </button>
            </div>
          ))
        ) : (
          <div className="p-8 text-center bg-[#FFFFFF] dark:bg-[#111114] rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#5F5A88] dark:text-[#9494A3] text-xs font-medium">
            No weak topic anomalies detected! Solve more questions to calibrate spaced retention.
          </div>
        )}
      </div>
    </div>
  );
};
