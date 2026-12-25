// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  updateGamificationState: vi.fn(),
  refreshUserData: vi.fn(),
}));

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    updateGamificationState: mocks.updateGamificationState,
    refreshUserData: mocks.refreshUserData,
    user: { id: 'scholar-1', email: 'scholar@example.test' },
    isAuthenticated: true,
    gamification: { dailyQuestionsSolvedToday: 3, dailyAllowanceLimit: 25 },
  }),
}));

vi.mock('../src/services/authClient', () => ({
  AuthClient: {
    getSessionId: () => '1:scholar-1',
    hasSession: () => true,
    getCurrentUser: () => ({ id: 'scholar-1' }),
  },
}));

vi.mock('../src/utils/sound', () => ({
  sounds: { playSuccess: vi.fn(), playFailure: vi.fn(), playLevelUp: vi.fn() },
}));
vi.mock('canvas-confetti', () => ({ default: vi.fn() }));
vi.mock('../src/components/common/FormattedMathText', () => ({
  FormattedMathText: ({ text }: { text: string }) => <span>{text}</span>,
}));

import { PracticeConfigModal } from '../src/components/learn/PracticeConfigModal';
import { PracticeArena } from '../src/components/practice/PracticeArena';
import { PracticeResultsView } from '../src/components/practice/PracticeResultsView';
import { PracticeHistoryView } from '../src/components/practice/PracticeHistoryView';
import { OlympiadContestView } from '../src/components/practice/OlympiadContestView';

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  mocks.updateGamificationState.mockReset();
  mocks.refreshUserData.mockReset();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  await act(async () => {
    root.unmount();
  });
  container.remove();
});

describe('Learning Studio UI Audit', () => {
  it('supports Adaptive Mastery difficulty and configurable timed pacing in PracticeConfigModal', async () => {
    const onStart = vi.fn();
    await act(async () => {
      root.render(
        <PracticeConfigModal
          isOpen
          onClose={vi.fn()}
          onStart={onStart}
          initialSubjectId="math"
          initialTopicId="math-topic-monotonicity"
          dailyQuotaRemaining={22}
        />
      );
    });

    const adaptiveBtn = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Adaptive Mastery')
    )!;
    expect(adaptiveBtn).toBeTruthy();
    await act(async () => {
      adaptiveBtn.click();
    });

    const timedToggle = container.querySelector(
      'button[aria-label="Toggle Timed Exam Simulation"]'
    ) as HTMLButtonElement;
    await act(async () => {
      timedToggle.click();
    });

    const blitzBtn = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('60s / Q')
    )!;
    expect(blitzBtn).toBeTruthy();
    await act(async () => {
      blitzBtn.click();
    });

    const launchBtn = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Launch 5-Question Session')
    )!;
    await act(async () => {
      launchBtn.click();
    });

    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onStart.mock.calls[0][0]).toMatchObject({
      subjectId: 'math',
      topicId: 'math-topic-monotonicity',
      difficultyMode: 'adaptive',
      questionCount: 5,
      timed: true,
      timeLimitSeconds: 300,
    });
  });

  it('enforces timed countdown & auto-finish in PracticeArena and formats topic titles + primary fill-in-blank answers', async () => {
    vi.useFakeTimers();
    const onFinish = vi.fn();
    const fillQuestion: any = {
      id: 'q-math-fill-01',
      subjectId: 'math',
      topicId: 'math-topic-monotonicity',
      difficulty: 'easy',
      questionType: 'fill_in_blank',
      questionText: 'At an interior smooth extremum, the first derivative equals ____.',
      correctAnswer: '0/zero',
      explanation: "Fermat's theorem.",
      stepByStepSolution: ['Set derivative to zero.'],
      hints: ['Check tangent slope.'],
      tags: ['Calculus'],
      source: 'Benchmark',
      verificationStatus: 'verified',
      version: 1,
    };

    await act(async () => {
      root.render(
        <PracticeArena
          questions={[fillQuestion]}
          config={{ questionCount: 1, timed: true, timeLimitSeconds: 30 }}
          onFinishSession={onFinish}
          onExit={vi.fn()}
        />
      );
    });

    // Topic ID resolved to human-readable curriculum title ("Monotonicity & Extrema", not raw "math-topic-monotonicity")
    expect(container.textContent).not.toContain('math-topic-monotonicity');
    expect(container.textContent).toContain('0:30 left');

    // Advance countdown past 30s -> auto-finishes session
    await act(async () => {
      vi.advanceTimersByTime(31_000);
    });
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('renders authoritative xpAwarded (including 0 XP repeats) and English/Data Science filters in Results & History views', async () => {
    const sampleQuestion: any = {
      id: 'q-ds-01',
      subjectId: 'data_science',
      topicId: 'ds-topic-eval-metrics',
      difficulty: 'medium',
      questionType: 'single_choice',
      questionText: 'What does ROC-AUC measure?',
      options: ['Concordance', 'Accuracy'],
      correctAnswer: 'Concordance',
      explanation: 'Rank concordance.',
      stepByStepSolution: ['Step 1'],
      hints: [],
      tags: [],
      source: 'Bank',
      verificationStatus: 'verified',
      version: 1,
    };

    await act(async () => {
      root.render(
        <PracticeResultsView
          results={{
            totalQuestions: 1,
            correctCount: 1,
            totalXpEarned: 0,
            timeSpentSeconds: 15,
            questionReviews: [
              {
                question: sampleQuestion,
                userAnswer: 'Concordance',
                isCorrect: true,
                xpAwarded: 0,
                timeSpent: 15,
                hintsUsed: 0,
              },
            ],
          }}
          onRestart={vi.fn()}
          onReturnToCurriculum={vi.fn()}
        />
      );
    });

    // Must display actual +0 XP (same-day repeat or unverified), NOT hardcoded +5 XP
    expect(container.textContent).toContain('Correct (+0 XP)');
    expect(container.textContent).not.toContain('Correct (+5 XP)');

    // Check PracticeHistoryView includes english & data_science subject options and honors attempt.xpAwarded
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          attempts: [
            {
              id: 'att-repeat-1',
              questionId: 'q-eng-1',
              subjectId: 'english',
              topicId: 'eng-topic-rhetoric-syntax',
              difficulty: 'medium',
              selectedAnswer: 'A',
              correctAnswer: 'A',
              isCorrect: true,
              xpAwarded: 0,
              solvingTimeSeconds: 12,
              hintsRevealedCount: 0,
              submittedAt: new Date().toISOString(),
            },
          ],
        }),
      })
    );

    await act(async () => {
      root.render(<PracticeHistoryView />);
      await Promise.resolve();
    });

    const optionValues = [...container.querySelectorAll('select option')].map(
      (o) => (o as HTMLOptionElement).value
    );
    expect(optionValues).toContain('english');
    expect(optionValues).toContain('data_science');
    expect(container.textContent).toContain('+0 XP');
  });

  it('exposes IMO Mathematics Olympiad track in OlympiadContestView setup', async () => {
    await act(async () => {
      root.render(<OlympiadContestView />);
    });

    expect(container.textContent).toContain('IMO');
    expect(container.textContent).toContain('Mathematics Olympiad');
  });
});
