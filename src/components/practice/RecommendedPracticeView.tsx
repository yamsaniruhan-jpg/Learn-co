import React from 'react';
import { PracticeRecommendation, SubjectId } from '../../types/curriculum';
import { Sparkles, Zap, Clock, Award, ArrowRight, BookOpen, ShieldCheck } from 'lucide-react';

interface RecommendedPracticeViewProps {
  recommendations: PracticeRecommendation[];
  onLaunchRecommendation: (rec: PracticeRecommendation) => void;
}

export const RecommendedPracticeView: React.FC<RecommendedPracticeViewProps> = ({
  recommendations,
  onLaunchRecommendation,
}) => {
  const getTypeBadge = (type: string) => {
    switch (type) {
      case 'weakness_remediation':
        return <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase bg-[#FFE0E2] text-rose-800 dark:bg-[#361116] dark:text-rose-300 border border-[#E86D72] dark:border-[#8F2833]">Weakness Drill</span>;
      case 'exam_readiness':
        return <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase bg-[#FFF0C7] text-amber-800 dark:bg-[#2F2107] dark:text-amber-300 border border-[#E6B84D] dark:border-[#996B15]">Exam Benchmark</span>;
      case 'curriculum_progression':
      default:
        return <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase bg-[#ECE8FF] text-[#4737C9] dark:bg-[#1E1E26] dark:text-[#CCFF00] border border-[#C8BFEB] dark:border-[#2C2C38]">Next Concept</span>;
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[#191536] dark:text-white uppercase tracking-wider font-display flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-500" />
          <span>Curated AI Practice Recommendations</span>
        </h3>
        <span className="text-xs font-medium text-[#5F5A88] dark:text-[#9494A3]">Personalized to your target exam & memory gaps</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {recommendations.map((rec) => (
          <div
            key={rec.id}
            className="bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-2xl p-5 shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] flex flex-col justify-between space-y-4 transition-colors hover:border-[#6C5CE7] dark:hover:border-[#CCFF00]"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold font-mono uppercase bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#B8B8C6]">
                  {rec.subjectId}
                </span>
                {getTypeBadge(rec.type)}
              </div>

              <h4 className="text-sm font-bold text-[#191536] dark:text-white line-clamp-2 font-display">
                {rec.title}
              </h4>

              <p className="text-xs text-[#48436E] dark:text-[#B8B8C6] line-clamp-3 leading-relaxed">
                {rec.description}
              </p>

              <div className="p-2.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[11px] text-[#48436E] dark:text-[#B8B8C6]">
                <span className="font-bold text-[#6C5CE7] dark:text-[#CCFF00]">Why recommended: </span>
                {rec.reason}
              </div>
            </div>

            <div className="pt-3 border-t-2 border-[#ECE8FF] dark:border-[#2C2C38] flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5F5A88] dark:text-[#9494A3] tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                <span>{rec.estimatedMinutes}m</span>
                <span>•</span>
                <span className="text-amber-600 dark:text-amber-400 font-bold">+{rec.xpPotential} XP</span>
              </div>

              <button
                onClick={() => onLaunchRecommendation(rec)}
                className="px-3.5 py-1.5 bg-[#6C5CE7] hover:bg-[#5B4BC4] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] rounded-xl text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <span>Launch</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
