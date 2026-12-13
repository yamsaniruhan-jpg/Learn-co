import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ShieldCheck,
  Target,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { TopicAnalyticsDetail, ConceptMasteryEstimate } from '../../types/analytics';
import { SubjectId } from '../../types/curriculum';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Progress } from '../ui/Progress';

interface TopicAnalyticsTreeProps {
  topics: TopicAnalyticsDetail[];
  selectedSubject: SubjectId;
  onSelectSubject: (subjectId: SubjectId) => void;
  onNavigateTab?: (tab: string, context?: any) => void;
}

export const TopicAnalyticsTree: React.FC<TopicAnalyticsTreeProps> = ({
  topics,
  selectedSubject,
  onSelectSubject,
  onNavigateTab,
}) => {
  const [expandedTopicIds, setExpandedTopicIds] = useState<Record<string, boolean>>({});

  const toggleTopic = (id: string) => {
    setExpandedTopicIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const getLabelBadge = (label: ConceptMasteryEstimate['masteryLabel']) => {
    switch (label) {
      case 'MASTERED':
        return (
          <span className="px-2 py-0.5 rounded text-caption font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            MASTERED
          </span>
        );
      case 'STRONG':
        return (
          <span className="px-2 py-0.5 rounded text-caption font-bold bg-tint text-brand-text">
            STRONG
          </span>
        );
      case 'DEVELOPING':
        return (
          <span className="px-2 py-0.5 rounded text-caption font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
            DEVELOPING
          </span>
        );
      case 'LEARNING':
        return (
          <span className="px-2 py-0.5 rounded text-caption font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            LEARNING
          </span>
        );
      case 'NOT_STARTED':
      default:
        return (
          <span className="px-2 py-0.5 rounded text-caption font-bold bg-subtle text-ink-soft">
            NOT STARTED
          </span>
        );
    }
  };

  const subjects: { id: SubjectId; label: string }[] = [
    { id: 'math', label: 'Mathematics' },
    { id: 'cs', label: 'Computer Science' },
    { id: 'physics', label: 'Physics' },
    { id: 'chemistry', label: 'Chemistry' },
    { id: 'biology', label: 'Biology' },
    { id: 'english', label: 'English' },
    { id: 'data_science', label: 'Data Science' },
  ];

  return (
    <div className="space-y-6">
      {/* Subject Pill Selector */}
      <div className="flex gap-2 overflow-x-auto p-1 bg-subtle rounded-2xl border border-line">
        {subjects.map((sub) => (
          <button
            key={sub.id}
            onClick={() => onSelectSubject(sub.id)}
            className={`flex-1 py-2 px-4 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
              selectedSubject === sub.id
                ? 'bg-action text-white shadow-xs'
                : 'text-ink-soft hover:text-ink'
            }`}
          >
            {sub.label}
          </button>
        ))}
      </div>

      {/* Topics Hierarchy List */}
      <div className="space-y-4">
        {topics.map((topic) => {
          const isExpanded = expandedTopicIds[topic.topicId] ?? true;

          return (
            <Card
              key={topic.topicId}
              variant="default"
              padding="md"
              className="space-y-3 transition-all"
            >
              {/* Topic Header Summary */}
              <div
                onClick={() => toggleTopic(topic.topicId)}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer select-none"
              >
                <div className="flex items-center gap-3">
                  <button className="p-1 rounded-lg bg-subtle text-ink-muted hover:text-ink">
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </button>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-ink">
                      {topic.topicTitle}
                    </h3>
                    <span className="text-caption text-ink-muted tabular-nums">
                      {topic.concepts.length} concepts • {topic.attemptsCount} questions solved
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs font-semibold shrink-0">
                  <div className="text-right">
                    <span className="text-ink-muted block text-caption uppercase">
                      Topic Mastery
                    </span>
                    <span className="text-sm font-bold text-brand-text tabular-nums">
                      {topic.masteryScore}%
                    </span>
                  </div>

                  <div className="w-24 hidden sm:block">
                    <Progress value={topic.masteryScore} color="indigo" size="xs" />
                  </div>
                </div>
              </div>

              {/* Expanded Concepts Sub-Table */}
              {isExpanded && (
                <div className="mt-3 pt-3 border-t border-line space-y-2">
                  {topic.concepts.map((concept) => (
                    <div
                      key={concept.conceptId}
                      className="p-3 rounded-xl bg-canvas border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-ink">
                            {concept.conceptTitle}
                          </span>
                          {getLabelBadge(concept.masteryLabel)}
                          {concept.isWeakArea && (
                            <span className="px-1.5 py-0.5 rounded text-caption font-bold bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                              Weak Area
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-caption text-ink-muted tabular-nums">
                          <span>
                            Accuracy: <strong className="text-ink-soft">{concept.accuracy !== null ? `${concept.accuracy}%` : 'N/A'}</strong> ({concept.correctCount}/{concept.attemptsCount})
                          </span>
                          <span>•</span>
                          <span>
                            Retention Stability: <strong className="text-ink-soft">{concept.retentionStrength}%</strong>
                          </span>
                          <span>•</span>
                          <span>
                            Revision: <strong className="text-brand-text capitalize">{concept.revisionStatus.replace('_', ' ')}</strong>
                          </span>
                        </div>
                      </div>

                      {/* Mini Bar & Practice Launch */}
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="w-16">
                          <div className="text-right text-caption font-bold text-ink-soft mb-0.5 tabular-nums">
                            {concept.masteryScore}%
                          </div>
                          <Progress
                            value={concept.masteryScore}
                            color={
                              concept.masteryScore >= 80
                                ? 'emerald'
                                : concept.masteryScore >= 50
                                ? 'indigo'
                                : 'rose'
                            }
                            size="xs"
                          />
                        </div>

                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            if (onNavigateTab) {
                              onNavigateTab('practice', {
                                subjectId: concept.subjectId,
                                conceptId: concept.conceptId,
                                topicId: concept.conceptTitle,
                              });
                            }
                          }}
                          className="text-xs text-brand-text hover:bg-tint py-1 px-2.5"
                        >
                          <span>Practice</span>
                          <ArrowRight className="w-3 h-3 ml-1" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
};
