import {
  CreatorResource,
  CreatorResourceType,
  GenerateResourceRequest,
} from '../types/creator';
import {
  PracticeSessionConfig,
  QuestionBankItem,
  SubjectId,
} from '../types/curriculum';
import {
  DayOfWeek,
  PlanGenerationInput,
  PlanGenerationResult,
  PlannerAdaptationRecommendation,
  PlannerAnalytics,
  ScheduleConflict,
  StudyGoal,
  StudyPlan,
  StudyScheduleSettings,
  StudyTask,
  TopicSubtopicGroup,
} from '../types/planner';
import {
  AuthorizedLearnerInsights,
  MentorMatchRecommendation,
  MentorProfile,
  MentorshipGoal,
  MentorshipMessage,
  MentorshipRelationship,
  MentorshipSession,
  MentorshipTask,
} from '../types/mentorship';
import { loadSubjectCurriculum } from '../data/curriculumLoader';
import { AuthClient } from '../services/authClient';
import { evaluateStudyRelevance, STUDY_ONLY_REFUSAL_MESSAGE } from './studyGuardrail';

export const GUEST_MODE_STORAGE_KEY = 'learnco_guest_mode';
export const GUEST_QUOTA_SESSION_KEY = 'learnco_guest_ephemeral_quota_v1';
export const GUEST_QUOTA_UPDATED_EVENT = 'learnco_guest_quota_updated';

export const GUEST_LIMITS = {
  practiceQuestions: 5,
  doubts: 3,
  creations: 2,
} as const;

export type GuestQuotaKind = keyof typeof GUEST_LIMITS;

export interface GuestQuotaState {
  practiceQuestionsUsed: number;
  doubtsUsed: number;
  creationsUsed: number;
}

const DEFAULT_QUOTA_STATE: GuestQuotaState = {
  practiceQuestionsUsed: 0,
  doubtsUsed: 0,
  creationsUsed: 0,
};

export function isGuestExplorationActive(): boolean {
  try {
    return !AuthClient.hasSession() && localStorage.getItem(GUEST_MODE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function getGuestQuotaState(): GuestQuotaState {
  try {
    const raw = sessionStorage.getItem(GUEST_QUOTA_SESSION_KEY);
    if (!raw) return { ...DEFAULT_QUOTA_STATE };
    const parsed = JSON.parse(raw);
    return {
      practiceQuestionsUsed: Number.isFinite(parsed?.practiceQuestionsUsed)
        ? Math.max(0, parsed.practiceQuestionsUsed)
        : 0,
      doubtsUsed: Number.isFinite(parsed?.doubtsUsed) ? Math.max(0, parsed.doubtsUsed) : 0,
      creationsUsed: Number.isFinite(parsed?.creationsUsed) ? Math.max(0, parsed.creationsUsed) : 0,
    };
  } catch {
    return { ...DEFAULT_QUOTA_STATE };
  }
}

export function getGuestQuotaRemaining(): {
  practiceRemaining: number;
  doubtsRemaining: number;
  creationsRemaining: number;
  state: GuestQuotaState;
} {
  const state = getGuestQuotaState();
  return {
    practiceRemaining: Math.max(0, GUEST_LIMITS.practiceQuestions - state.practiceQuestionsUsed),
    doubtsRemaining: Math.max(0, GUEST_LIMITS.doubts - state.doubtsUsed),
    creationsRemaining: Math.max(0, GUEST_LIMITS.creations - state.creationsUsed),
    state,
  };
}

export function canConsumeGuestQuota(kind: GuestQuotaKind, amount = 1): boolean {
  const rem = getGuestQuotaRemaining();
  if (kind === 'practiceQuestions') return rem.practiceRemaining >= amount;
  if (kind === 'doubts') return rem.doubtsRemaining >= amount;
  return rem.creationsRemaining >= amount;
}

export function consumeGuestQuota(kind: GuestQuotaKind, amount = 1): GuestQuotaState {
  const state = getGuestQuotaState();
  const next: GuestQuotaState = {
    ...state,
    practiceQuestionsUsed:
      kind === 'practiceQuestions'
        ? Math.min(GUEST_LIMITS.practiceQuestions, state.practiceQuestionsUsed + amount)
        : state.practiceQuestionsUsed,
    doubtsUsed:
      kind === 'doubts' ? Math.min(GUEST_LIMITS.doubts, state.doubtsUsed + amount) : state.doubtsUsed,
    creationsUsed:
      kind === 'creations'
        ? Math.min(GUEST_LIMITS.creations, state.creationsUsed + amount)
        : state.creationsUsed,
  };
  try {
    sessionStorage.setItem(GUEST_QUOTA_SESSION_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(GUEST_QUOTA_UPDATED_EVENT, { detail: next }));
  } catch {
    // Ignore storage access errors in SSR/locked tabs
  }
  return next;
}

export function clearGuestSessionData(): void {
  try {
    localStorage.removeItem(GUEST_MODE_STORAGE_KEY);
    sessionStorage.removeItem(GUEST_QUOTA_SESSION_KEY);
    window.dispatchEvent(new CustomEvent(GUEST_QUOTA_UPDATED_EVENT, { detail: DEFAULT_QUOTA_STATE }));
  } catch {
    // Ignore
  }
}

const FALLBACK_SUBJECT_BANK: Record<SubjectId, QuestionBankItem[]> = {
  math: [
    {
      id: 'guest-math-1',
      subjectId: 'math',
      chapterId: 'ch-calculus',
      topicId: 'Limits & Derivatives',
      conceptId: 'concept-chain-rule',
      questionType: 'single_choice',
      difficulty: 'easy',
      questionText: 'What is the derivative $\\frac{d}{dx}(\\sin(3x^2))$ with respect to $x$?',
      options: ['$6x\\cos(3x^2)$', '$3x\\cos(3x^2)$', '$\\cos(6x)$', '$-6x\\cos(3x^2)$'],
      correctAnswer: '$6x\\cos(3x^2)$',
      explanation: 'By the Chain Rule, $\\frac{d}{dx}[f(g(x))] = f\'(g(x))g\'(x) = \\cos(3x^2) \\cdot 6x$.',
      stepByStepSolution: [
        'Let $u = 3x^2$, so $y = \\sin(u)$.',
        'Differentiate outer function: $\\frac{dy}{du} = \\cos(u)$.',
        'Differentiate inner function: $\\frac{du}{dx} = 6x$.',
        'Multiply: $6x\\cos(3x^2)$.',
      ],
      hints: ['Apply the Chain Rule: outer derivative times inner derivative.'],
      examTracks: ['all', 'jee_main', 'ap_stem'],
      tags: ['guest-preview'],
      source: 'guest_preview',
      verificationStatus: 'verified',
      version: 1,
    },
    {
      id: 'guest-math-2',
      subjectId: 'math',
      chapterId: 'ch-calculus',
      topicId: 'L’Hôpital’s Rule',
      conceptId: 'concept-limits-continuity',
      questionType: 'single_choice',
      difficulty: 'medium',
      questionText: 'Evaluate $\\lim_{x \\to 0} \\frac{e^{2x} - 1}{x}$.',
      options: ['$2$', '$1$', '$0$', '$e^2$'],
      correctAnswer: '$2$',
      explanation: 'Since substituting $x=0$ gives $0/0$, apply L’Hôpital’s rule: $\\frac{2e^{2x}}{1}$ at $x=0$ is $2$.',
      stepByStepSolution: [
        'Confirm indeterminate form $0/0$ at $x=0$.',
        'Differentiate numerator: $2e^{2x}$; denominator: $1$.',
        'Evaluate at $x=0$: $2e^0 = 2$.',
      ],
      hints: ['Check whether direct substitution produces $0/0$.'],
      examTracks: ['all', 'jee_main', 'ap_stem'],
      tags: ['guest-preview'],
      source: 'guest_preview',
      verificationStatus: 'verified',
      version: 1,
    },
  ],
  physics: [
    {
      id: 'guest-phys-1',
      subjectId: 'physics',
      chapterId: 'ch-mechanics',
      topicId: 'Work & Energy',
      conceptId: 'concept-newtons-laws-dynamics',
      questionType: 'single_choice',
      difficulty: 'easy',
      questionText: 'A $2\\,\\text{kg}$ block slides down a frictionless incline of height $5\\,\\text{m}$ from rest ($g = 10\\,\\text{m/s}^2$). What is its speed at the bottom?',
      options: ['$10\\,\\text{m/s}$', '$5\\,\\text{m/s}$', '$20\\,\\text{m/s}$', '$50\\,\\text{m/s}$'],
      correctAnswer: '$10\\,\\text{m/s}$',
      explanation: 'By conservation of mechanical energy, $mgh = \\frac{1}{2}mv^2 \\Rightarrow v = \\sqrt{2gh} = \\sqrt{2 \\cdot 10 \\cdot 5} = 10\\,\\text{m/s}$.',
      stepByStepSolution: [
        'Potential energy lost: $\\Delta U = mgh$.',
        'Kinetic energy gained: $K = \\frac{1}{2}mv^2$.',
        'Solve $v = \\sqrt{2gh} = \\sqrt{100} = 10\\,\\text{m/s}$.',
      ],
      hints: ['Mass cancels out when conserving mechanical energy.'],
      examTracks: ['all', 'jee_main', 'ap_stem'],
      tags: ['guest-preview'],
      source: 'guest_preview',
      verificationStatus: 'verified',
      version: 1,
    },
  ],
  chemistry: [
    {
      id: 'guest-chem-1',
      subjectId: 'chemistry',
      chapterId: 'ch-organic',
      topicId: 'SN2 Reaction Mechanism',
      conceptId: 'concept-sn2-mechanism',
      questionType: 'single_choice',
      difficulty: 'medium',
      questionText: 'Which stereochemical outcome characterizes a bimolecular nucleophilic substitution ($S_N2$) at a single chiral carbon center?',
      options: [
        '100% Walden inversion of configuration',
        'Complete racemization (50:50 mixture)',
        'Strict retention of configuration',
        'Formation of a planar carbocation intermediate',
      ],
      correctAnswer: '100% Walden inversion of configuration',
      explanation: 'In an $S_N2$ concerted step, the nucleophile attacks $180^\\circ$ opposite the leaving group, inverting tetrahedral stereochemistry.',
      stepByStepSolution: [
        'The nucleophile approaches from the backside to overlap the $\\sigma^*$ antibonding orbital.',
        'Transition state is trigonal bipyramidal.',
        'Leaving group departs, flipping stereochemical configuration.',
      ],
      hints: ['Backside attack minimizes steric hindrance and aligns with $\\sigma^*$.'],
      examTracks: ['all', 'jee_main'],
      tags: ['guest-preview'],
      source: 'guest_preview',
      verificationStatus: 'verified',
      version: 1,
    },
  ],
  cs: [
    {
      id: 'guest-cs-1',
      subjectId: 'cs',
      chapterId: 'ch-algorithms',
      topicId: 'Dynamic Programming & Complexity',
      conceptId: 'concept-dynamic-programming',
      questionType: 'single_choice',
      difficulty: 'medium',
      questionText: 'What is the worst-case time complexity of binary search on a sorted array of $n$ elements?',
      options: ['$O(\\log n)$', '$O(n)$', '$O(n \\log n)$', '$O(1)$'],
      correctAnswer: '$O(\\log n)$',
      explanation: 'Each comparison eliminates half of the remaining search interval, giving at most $\\lceil \\log_2 n \\rceil$ steps.',
      stepByStepSolution: [
        'Initial search range length is $n$.',
        'After $k$ steps, remaining size is $n / 2^k$.',
        'Stop when $n / 2^k = 1 \\Rightarrow k = \\log_2 n$.',
      ],
      hints: ['Count how many times you can halve $n$ before reaching $1$.'],
      examTracks: ['all', 'ict_hackathon', 'ai_ml_foundations'],
      tags: ['guest-preview'],
      source: 'guest_preview',
      verificationStatus: 'verified',
      version: 1,
    },
  ],
  biology: [
    {
      id: 'guest-bio-1',
      subjectId: 'biology',
      chapterId: 'ch-genetics',
      topicId: 'CRISPR-Cas9 Gene Editing',
      conceptId: 'concept-crispr-cas9',
      questionType: 'single_choice',
      difficulty: 'medium',
      questionText: 'What sequence motif must immediately flank the target DNA for *Streptococcus pyogenes* Cas9 to bind and cleave?',
      options: ['PAM ($5\'-NGG-3\'$)', 'TATA box', 'Poly-A tail', 'Shine-Dalgarno sequence'],
      correctAnswer: 'PAM ($5\'-NGG-3\'$)',
      explanation: 'Cas9 requires the Protospacer Adjacent Motif (PAM) $5\'-NGG-3\'$ before unwinding the DNA duplex to check sgRNA complementarity.',
      stepByStepSolution: [
        'Cas9 scans double-stranded DNA for PAM sequences.',
        'Upon finding $5\'-NGG-3\'$, R-loop formation tests sgRNA pairing.',
        'HNH and RuvC domains create a double-strand break.',
      ],
      hints: ['It prevents Cas9 from cleaving its own CRISPR locus in bacteria.'],
      examTracks: ['all', 'ap_stem'],
      tags: ['guest-preview'],
      source: 'guest_preview',
      verificationStatus: 'verified',
      version: 1,
    },
  ],
  english: [
    {
      id: 'guest-eng-1',
      subjectId: 'english',
      chapterId: 'ch-rhetoric',
      topicId: 'Syntactic Parallelism',
      conceptId: 'concept-parallelism',
      questionType: 'single_choice',
      difficulty: 'easy',
      questionText: 'Which sentence maintains strict grammatical parallelism?',
      options: [
        'She likes reading proofs, deriving theorems, and writing code.',
        'She likes reading proofs, to derive theorems, and writing code.',
        'She likes to read proofs, deriving theorems, and writes code.',
        'She likes reading proofs, theorems derived, and coding.',
      ],
      correctAnswer: 'She likes reading proofs, deriving theorems, and writing code.',
      explanation: 'All three coordinated items use gerund phrases (`reading...`, `deriving...`, `writing...`).',
      stepByStepSolution: [
        'Identify the coordinate conjunction connecting series elements.',
        'Match grammatical form across every item in the list.',
      ],
      hints: ['Check that every item after "likes" has the exact same verb form.'],
      examTracks: ['all'],
      tags: ['guest-preview'],
      source: 'guest_preview',
      verificationStatus: 'verified',
      version: 1,
    },
  ],
  data_science: [
    {
      id: 'guest-ds-1',
      subjectId: 'data_science',
      chapterId: 'ch-ml',
      topicId: 'Bias-Variance & Regularization',
      conceptId: 'concept-regularization',
      questionType: 'single_choice',
      difficulty: 'medium',
      questionText: 'Which property uniquely distinguishes L1 (Lasso) regularization from L2 (Ridge) regularization?',
      options: [
        'L1 drives irrelevant weights strictly to zero (sparse feature selection)',
        'L1 always increases model variance',
        'L2 eliminates all correlated features completely',
        'L1 requires closed-form matrix inversion without optimization',
      ],
      correctAnswer: 'L1 drives irrelevant weights strictly to zero (sparse feature selection)',
      explanation: 'The L1 diamond constraint region has corners on coordinate axes, promoting exact zero coefficients.',
      stepByStepSolution: [
        'L1 penalty adds $\\lambda \\sum |w_i|$ to the loss.',
        'Subgradient behavior at zero snaps small weights to $0$.',
      ],
      hints: ['Compare the geometry of $|w_1| + |w_2| \\le c$ vs $w_1^2 + w_2^2 \\le c$.'],
      examTracks: ['all', 'ai_ml_foundations'],
      tags: ['guest-preview'],
      source: 'guest_preview',
      verificationStatus: 'verified',
      version: 1,
    },
  ],
};

export async function generateGuestPracticeQuestions(
  config: PracticeSessionConfig,
  maxQuestions: number = GUEST_LIMITS.practiceQuestions
): Promise<QuestionBankItem[]> {
  const remaining = Math.min(
    Math.max(1, maxQuestions),
    Math.max(1, config.questionCount || GUEST_LIMITS.practiceQuestions),
    GUEST_LIMITS.practiceQuestions
  );
  const excludeSet = new Set(config.excludeQuestionIds || []);
  const subjectId = (config.subjectId || 'math') as SubjectId;
  const generated: QuestionBankItem[] = [];

  try {
    const curriculum = await loadSubjectCurriculum(subjectId, config.examTrack || 'all');
    if (curriculum) {
      const chapters = curriculum.chapters || [];
      for (const ch of chapters) {
        for (const topic of ch.topics || []) {
          if (config.topicId && topic.id !== config.topicId) continue;
          for (const sub of topic.subtopics || []) {
            if (config.subtopicId && sub.id !== config.subtopicId) continue;
            for (const c of sub.concepts || []) {
              if (config.conceptId && c.id !== config.conceptId) continue;
              const qId = `guest-curr-${c.id}`;
              if (excludeSet.has(qId)) continue;
              const summaryText = c.summary || c.formalDefinition || c.title;
              const wrongChoices = [
                'It applies strictly to discrete constants with zero rate of change.',
                'It violates conservation laws under linear coordinate transformations.',
                'None of the first-principles conditions hold outside trivial boundaries.',
              ];
              generated.push({
                id: qId,
                subjectId,
                chapterId: ch.id,
                topicId: topic.title || topic.id,
                conceptId: c.id,
                questionType: 'single_choice',
                difficulty:
                  config.difficultyMode === 'hard'
                    ? 'hard'
                    : config.difficultyMode === 'easy'
                    ? 'easy'
                    : 'medium',
                questionText: `Concept Check (${c.title}): Which statement accurately captures this principle?`,
                options: [summaryText, ...wrongChoices],
                correctAnswer: summaryText,
                explanation: `${c.title}: ${c.intuitiveExplanation || summaryText}`,
                stepByStepSolution: c.keyFormulas?.[0]
                  ? [`Key formula (${c.keyFormulas[0].label}): $${c.keyFormulas[0].latex}$`]
                  : [`Review the core definition of ${c.title}.`],
                hints: c.commonPitfalls?.[0]
                  ? [`Watch out for: ${c.commonPitfalls[0].trapTitle}`]
                  : [`Focus on the core invariant defining ${c.title}.`],
                examTracks: ch.examTracks || ['all'],
                tags: ['guest-preview', subjectId],
                source: 'guest_preview',
                verificationStatus: 'verified',
                version: 1,
              });
              if (generated.length >= remaining) return generated;
            }
          }
        }
      }
    }
  } catch {
    // Fallback to static STEM bank below
  }

  const fallbackList = FALLBACK_SUBJECT_BANK[subjectId] || FALLBACK_SUBJECT_BANK.math;
  const allFallbacks = [
    ...fallbackList,
    ...Object.values(FALLBACK_SUBJECT_BANK).flat().filter((q) => q.subjectId !== subjectId),
  ];

  for (const item of allFallbacks) {
    if (generated.length >= remaining) break;
    if (!excludeSet.has(item.id) && !generated.some((g) => g.id === item.id)) {
      generated.push(item);
    }
  }

  return generated.slice(0, remaining);
}

export function generateGuestDoubtReply(
  prompt: string,
  options?: {
    mode?: string;
    hintFirst?: boolean;
    revealFullSolution?: boolean;
    hasImage?: boolean;
  }
): string {
  const cleanPrompt = prompt.trim();
  const relevance = evaluateStudyRelevance(cleanPrompt);
  if (!relevance.allowed) {
    return relevance.message || STUDY_ONLY_REFUSAL_MESSAGE;
  }
  const lower = cleanPrompt.toLowerCase();
  const hintFirst = Boolean(options?.hintFirst) && !options?.revealFullSolution;

  let domainTitle = 'STEM First-Principles Breakdown';
  let keyHint = 'Identify the conserved invariant, governing definition, or boundary condition first before substituting numbers.';
  let answer = 'Isolate the governing relationship for the system, express unknowns cleanly in terms of knowns, and check units/domain limits.';
  let steps = [
    `1. Parse the problem statement cleanly${options?.hasImage ? ' (note: Guest Mode does not send image pixels to cloud Gemini Vision — describe key numbers/equations in text for exact step verification)' : ''}: "${cleanPrompt.slice(0, 120)}${cleanPrompt.length > 120 ? '…' : ''}".`,
    '2. Write down the primary law, theorem, or identity connecting your given variables.',
    '3. Simplify algebraically before evaluating edge cases or signs.',
  ];
  let checkQ = 'What happens to your result when the main variable approaches $0$ or $\\infty$? Does it stay physically/mathematically consistent?';

  if (/sn2|nucleophil|walden|organic|stereochem/.test(lower)) {
    domainTitle = 'Organic Mechanism ($S_N2$)';
    keyHint = 'Check substrate steric crowding and solvent polarity: $S_N2$ prefers unhindered primary centers and polar aprotic solvents.';
    answer = '$S_N2$ proceeds in one concerted step via $180^\\circ$ backside nucleophilic attack, producing Walden inversion.';
    steps = [
      '1. Overlap occurs between the nucleophile HOMO and carbon–leaving-group $\\sigma^*$ antibonding orbital.',
      '2. Carbon passes through a pentacoordinate trigonal bipyramidal transition state (rate $= k[\\text{Sub}][\\text{Nu}]$).',
      '3. As the leaving group departs opposite the incoming bond, tetrahedral stereochemistry inverts.',
    ];
    checkQ = 'Why is a tertiary alkyl halide practically unreactive under pure $S_N2$ conditions?';
  } else if (/extrema|derivative|limit|calculus|integral|chain rule|gradient/.test(lower)) {
    domainTitle = 'Calculus & Optimization';
    keyHint = 'Examine how the sign of the derivative $f\'(x)$ changes across the critical point or check higher-order derivatives.';
    answer = 'When $f\'(c)=0$ and $f\'\'(c)=0$, the First Derivative Sign Test or higher-order Taylor terms classify the critical point.';
    steps = [
      '1. Expand $f(c+h) - f(c) \\approx \\frac{f^{(n)}(c)}{n!} h^n$ up to the first non-zero derivative order $n$.',
      '2. If $n$ is **even**, $h^n \\ge 0$, giving a local minimum ($f^{(n)}(c) > 0$) or maximum ($f^{(n)}(c) < 0$).',
      '3. If $n$ is **odd**, $h^n$ flips sign around $h=0$, so $c$ is an inflection point (saddle in higher dimensions).',
    ];
    checkQ = 'Classify $x=0$ for both $f(x)=x^4$ and $g(x)=x^3$ using the rule above.';
  } else if (/newton|force|energy|momentum|physics|kinematic/.test(lower)) {
    domainTitle = 'Classical Mechanics';
    keyHint = 'Draw a Free Body Diagram in an inertial frame (or include pseudo-forces $-ma_{\\text{frame}}$ in non-inertial frames).';
    answer = 'Resolve net force components along orthogonal axes ($\\sum \\vec{F} = m\\vec{a}$) or equate work done to $\\Delta K$.';
    steps = [
      '1. Choose coordinate axes aligned with known acceleration or incline geometry.',
      '2. Balance constraint forces and compute net tangential driving force.',
      '3. Integrate or apply $v^2 = u^2 + 2as$ / conservation of energy.',
    ];
    checkQ = 'Did you verify dimensions ($\\text{kg}\\cdot\\text{m}/\\text{s}^2$) and limiting cases like friction $\\mu \\to 0$?';
  } else if (/dp|dynamic programming|binary search|algorithm|complexity|tree|graph/.test(lower)) {
    domainTitle = 'Algorithms & Complexity';
    keyHint = 'Define the minimal subproblem state $dp[i]$ and recurrence before worrying about space compression.';
    answer = 'An optimal algorithm exploits optimal substructure and tight state transitions to avoid redundant recomputation.';
    steps = [
      '1. Define state variables uniquely capturing all history needed for future choices.',
      '2. Write recurrence relation + base cases explicitly.',
      '3. Verify total time = $(\\text{\\# states}) \\times (\\text{transition cost})$. ',
    ];
    checkQ = 'Can your DP state space be compressed to a rolling 1D array without violating transition dependencies?';
  }

  if (hintFirst) {
    return `**Hint:** (${domainTitle} · Guest Preview)\n${keyHint}\n\n**Check yourself:** ${checkQ}`;
  }

  return `**Answer:** (${domainTitle} · Guest Preview)\n${answer}\n\n**Step-by-step:**\n${steps.join('\n')}\n\n**Check yourself:** ${checkQ}`;
}

export async function extractTextFromFileClient(file: File): Promise<string> {
  const lower = file.name.toLowerCase();
  if (!lower.endsWith('.pdf')) {
    if (typeof file.text === 'function') {
      const txt = await file.text();
      return txt.trim();
    }
    return '';
  }
  try {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let raw = '';
    const cap = Math.min(bytes.length, 512_000);
    for (let i = 0; i < cap; i++) {
      const code = bytes[i];
      if ((code >= 32 && code <= 126) || code === 10 || code === 13) {
        raw += String.fromCharCode(code);
      } else {
        raw += ' ';
      }
    }
    // Extract literal strings inside PDF (...) operators or readable prose blocks
    const pdfLiterals = Array.from(raw.matchAll(/\(([^()\\]{4,200})\)/g))
      .map((m) => m[1].trim())
      .filter((s) => /[A-Za-z]{2,}/.test(s));
    if (pdfLiterals.length > 0) {
      return pdfLiterals.join(' ').replace(/\s+/g, ' ').slice(0, 4000);
    }
  } catch {
    // Fallback below
  }
  return `PDF document "${file.name}" (${Math.max(1, Math.round(file.size / 1024))} KB) uploaded in Guest Mode.`;
}

function splitKeywordsAndSentences(rawText: string, title: string): string[] {
  const cleaned = (rawText || '')
    .replace(/\r\n/g, '\n')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12);

  if (cleaned.length >= 3) return cleaned.slice(0, 6);
  return [
    `${title}: Foundational definitions, governing invariants, and structural assumptions.`,
    `Core relationship linking variables, boundary constraints, and equilibrium conditions in ${title}.`,
    `Common misconception check: verify units, sign conventions, and domain restrictions before concluding.`,
    `Worked example walkthrough and active-recall check for ${title}.`,
  ];
}

export function generateGuestCreatorResource(req: GenerateResourceRequest): CreatorResource {
  const relevance = evaluateStudyRelevance([req.title, req.sourceText, req.sourceUrl], {
    allowLongAcademicDoc: true,
  });
  if (!relevance.allowed) {
    throw new Error(relevance.message || STUDY_ONLY_REFUSAL_MESSAGE);
  }
  const now = new Date().toISOString();
  const title = (req.title || `${req.subjectId.toUpperCase()} Guest Study Pack`).trim();
  const sourceBody = req.sourceText?.trim() || (req.sourceUrl ? `Source reference: ${req.sourceUrl}` : '');
  const points = splitKeywordsAndSentences(sourceBody, title);
  const type: CreatorResourceType = req.resourceType;

  const content: any = {};

  if (type === 'flashcards') {
    content.flashcards = points.map((pt, i) => ({
      id: `guest-fc-${i + 1}`,
      front: `Key Concept #${i + 1} (${title}): Explain the principle behind "${pt.slice(0, 72)}${pt.length > 72 ? '…' : ''}"`,
      back: pt,
      hint: `Connect concept #${i + 1} back to the governing law in ${req.subjectId.toUpperCase()}.`,
    }));
  } else if (type === 'quiz') {
    content.quiz = points.slice(0, 4).map((pt, i) => ({
      id: `guest-qz-${i + 1}`,
      question: `Question ${i + 1} (${title}): Which statement accurately reflects the source concept?`,
      options: [
        pt,
        'The relationship breaks down whenever independent variables remain finite.',
        'Order of operations does not matter regardless of domain bounds.',
        'No boundary check is required under this model.',
      ],
      correctIndex: 0,
      explanation: pt,
      bloomLevel: 'Understand',
    }));
  } else if (type === 'summary') {
    content.summary = {
      executiveSummary: `${title} (${req.subjectId.toUpperCase()} · ${req.difficulty}):\n\n${points.join(' ')}`,
      theoremsAndPrinciples: points.slice(0, 3).map((pt, i) => ({
        name: `Principle ${i + 1}`,
        statement: pt,
      })),
      misconceptions: [
        {
          misconception: 'Applying formulas without verifying underlying domain assumptions',
          correction: 'Always confirm continuity, frame of reference, or unit dimensions first.',
        },
      ],
      actionableTakeaways: points.slice(0, 3),
    };
  } else if (type === 'notes') {
    content.notes = {
      title,
      overview: `Structured Guest Mode study notes synthesized for ${title}.`,
      sections: points.map((pt, i) => ({
        heading: `Section ${i + 1}: Core Derivation & Analysis`,
        markdownContent: `${pt}\n\n• Verify limiting cases for Section ${i + 1}.`,
      })),
    };
  } else if (type === 'slides') {
    content.slides = points.map((pt, i) => ({
      slideNumber: i + 1,
      title: `Slide ${i + 1}: ${title}`,
      subtitle: `${req.subjectId.toUpperCase()} · Key Takeaway #${i + 1}`,
      bullets: [pt, 'Verify assumptions & unit consistency'],
      speakerNotes: `Emphasize why this step holds from first principles: ${pt}`,
    }));
  } else if (type === 'worksheet') {
    content.worksheet = {
      title,
      instructions: 'Work through each problem step-by-step before expanding the rubric.',
      difficulty: req.difficulty,
      problems: points.slice(0, 3).map((pt, i) => ({
        id: `guest-ws-${i + 1}`,
        problemNumber: i + 1,
        problemStatement: `Problem ${i + 1}: Explain and verify — ${pt}`,
        hints: ['Identify the primary invariant governing this statement.'],
        solutionSteps: [pt],
        finalAnswer: pt,
        rubricScore: 10,
      })),
    };
  } else if (type === 'mindmap') {
    content.mindmap = {
      rootTopic: title,
      nodes: [
        {
          id: 'node-root',
          parentId: null,
          label: title,
          description: `Central topic for ${req.subjectId.toUpperCase()}`,
          category: 'Core',
        },
        ...points.map((pt, i) => ({
          id: `node-${i + 1}`,
          parentId: 'node-root',
          label: `Concept ${i + 1}`,
          description: pt,
          category: 'Principle',
        })),
      ],
    };
  } else {
    content.keyConcepts = points.map((pt, i) => ({
      concept: `${title} · Concept ${i + 1}`,
      definition: pt,
      invariant: pt,
      example: '',
    }));
  }

  return {
    id: `res-guest-${Date.now()}`,
    userId: 'guest_scholar_id',
    title,
    resourceType: type,
    subjectId: req.subjectId,
    difficulty: req.difficulty,
    version: 1,
    status: 'ready',
    isPublic: false,
    tags: ['guest-preview', req.subjectId],
    content,
    createdAt: now,
    updatedAt: now,
  };
}

function isoDateOffset(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toISOString().split('T')[0];
}

function svgMonogramAvatar(initials: string, bgHex: string, fgHex = '#FFFFFF'): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="20" fill="${bgHex}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="system-ui,sans-serif" font-size="32" font-weight="700" fill="${fgHex}">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function computeGuestPlannerAnalytics(
  tasks: StudyTask[],
  settings: StudyScheduleSettings
): PlannerAnalytics {
  const todayStr = isoDateOffset(0);
  const subjectBreakdown: PlannerAnalytics['subjectBreakdown'] = {
    math: { plannedMinutes: 0, completedMinutes: 0, tasksCount: 0 },
    cs: { plannedMinutes: 0, completedMinutes: 0, tasksCount: 0 },
    physics: { plannedMinutes: 0, completedMinutes: 0, tasksCount: 0 },
    chemistry: { plannedMinutes: 0, completedMinutes: 0, tasksCount: 0 },
    biology: { plannedMinutes: 0, completedMinutes: 0, tasksCount: 0 },
    english: { plannedMinutes: 0, completedMinutes: 0, tasksCount: 0 },
    data_science: { plannedMinutes: 0, completedMinutes: 0, tasksCount: 0 },
  };

  let totalPlannedMinutes = 0;
  let completedMinutes = 0;
  let completedTasksCount = 0;
  let overdueTasksCount = 0;
  let weakAreaTasksCount = 0;
  let spacedRevisionTasksCount = 0;

  const dailyMap: Record<string, { totalMinutes: number; tasksCount: number }> = {};

  for (const t of tasks) {
    const mins = t.estimatedDurationMinutes || 30;
    totalPlannedMinutes += mins;
    if (t.status === 'COMPLETED') {
      completedTasksCount += 1;
      completedMinutes += t.actualDurationMinutes || mins;
    } else if (t.status !== 'SKIPPED' && t.scheduledDate < todayStr) {
      overdueTasksCount += 1;
    }
    if (t.taskType === 'REVIEW_MISTAKES') weakAreaTasksCount += 1;
    if (t.isSpacedRevision || t.taskType === 'REVISION') spacedRevisionTasksCount += 1;

    if (subjectBreakdown[t.subjectId]) {
      subjectBreakdown[t.subjectId].plannedMinutes += mins;
      subjectBreakdown[t.subjectId].tasksCount += 1;
      if (t.status === 'COMPLETED') {
        subjectBreakdown[t.subjectId].completedMinutes += t.actualDurationMinutes || mins;
      }
    }

    if (!dailyMap[t.scheduledDate]) {
      dailyMap[t.scheduledDate] = { totalMinutes: 0, tasksCount: 0 };
    }
    dailyMap[t.scheduledDate].totalMinutes += mins;
    dailyMap[t.scheduledDate].tasksCount += 1;
  }

  const dailyLimit = settings.dailyAvailableMinutes || 120;
  const dailyWorkloadForecast = Array.from({ length: 7 }, (_, i) => {
    const date = isoDateOffset(i);
    const entry = dailyMap[date] || { totalMinutes: 0, tasksCount: 0 };
    return {
      date,
      totalMinutes: entry.totalMinutes,
      tasksCount: entry.tasksCount,
      isOverloaded: entry.totalMinutes > dailyLimit,
    };
  });

  const plannedTasksCount = tasks.length;
  const completionRatePercent =
    plannedTasksCount > 0 ? Math.round((completedTasksCount / plannedTasksCount) * 100) : 0;

  return {
    totalPlannedMinutes,
    completedMinutes,
    plannedTasksCount,
    completedTasksCount,
    completionRatePercent,
    consistencyStreakDays: 3,
    overdueTasksCount,
    weakAreaTasksCount,
    spacedRevisionTasksCount,
    subjectBreakdown,
    dailyWorkloadForecast,
  };
}

export function buildGuestPlannerOverview(): {
  plan: StudyPlan;
  tasks: StudyTask[];
  goals: StudyGoal[];
  settings: StudyScheduleSettings;
  analytics: PlannerAnalytics;
  conflicts: ScheduleConflict[];
  recommendations: PlannerAdaptationRecommendation[];
} {
  const now = new Date().toISOString();
  const todayStr = isoDateOffset(0);
  const tomorrowStr = isoDateOffset(1);
  const day2Str = isoDateOffset(2);
  const targetEndStr = isoDateOffset(21);

  const settings: StudyScheduleSettings = {
    userId: 'guest_scholar_id',
    availableDays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
    dailyAvailableMinutes: 120,
    preferredStartTime: '17:30',
    preferredEndTime: '20:00',
    preferredSessionLength: 45,
    breakDurationMinutes: 10,
    unavailablePeriods: [],
    autoRescheduleMissed: true,
    reminderNotifications: true,
    reminderMinutesBefore: 15,
    targetExamTrack: 'Advanced STEM Mastery',
  };

  const goals: StudyGoal[] = [
    {
      id: 'guest-goal-1',
      userId: 'guest_scholar_id',
      title: 'Differential Calculus & Optimization Mastery',
      description: 'Complete chain-rule, L’Hôpital limits, and boundary extrema drills.',
      targetExam: 'AP Calculus BC / JEE Prep',
      targetScore: '92%',
      startDate: todayStr,
      deadline: targetEndStr,
      subjects: ['math', 'physics'],
      topics: ['Derivatives & Chain Rule', 'Conservation of Mechanical Energy'],
      progressPercent: 45,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'guest-goal-2',
      userId: 'guest_scholar_id',
      title: 'Organic Stereochemistry & Algorithms',
      description: 'Review SN2 Walden inversion conditions and binary search complexity.',
      targetExam: 'STEM Olympiad Core',
      targetScore: '90%',
      startDate: todayStr,
      deadline: isoDateOffset(28),
      subjects: ['chemistry', 'cs'],
      topics: ['SN2 Substitution', 'Asymptotic Complexity'],
      progressPercent: 30,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const tasks: StudyTask[] = [
    {
      id: 'guest-task-1',
      planId: 'guest-plan-1',
      userId: 'guest_scholar_id',
      goalId: 'guest-goal-1',
      title: 'Derivatives: Chain Rule & Composite Functions',
      description: 'Walk through first-principles proof and solve 3 composite differentiation checkpoints.',
      taskType: 'LEARN_CONCEPT',
      subjectId: 'math',
      conceptTitle: 'Chain Rule',
      scheduledDate: todayStr,
      scheduledStartTime: '17:30',
      scheduledEndTime: '18:15',
      estimatedDurationMinutes: 45,
      priority: 'HIGH',
      status: 'COMPLETED',
      completedAt: now,
      orderIndex: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'guest-task-2',
      planId: 'guest-plan-1',
      userId: 'guest_scholar_id',
      goalId: 'guest-goal-1',
      title: 'Kinematics & Mechanical Energy Conservation',
      description: 'Timed active-recall set connecting gravitational potential energy to exit velocity.',
      taskType: 'PRACTICE_QUESTIONS',
      subjectId: 'physics',
      conceptTitle: 'Conservation of Energy',
      scheduledDate: todayStr,
      scheduledStartTime: '18:25',
      scheduledEndTime: '19:10',
      estimatedDurationMinutes: 45,
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      orderIndex: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'guest-task-3',
      planId: 'guest-plan-1',
      userId: 'guest_scholar_id',
      goalId: 'guest-goal-2',
      title: 'SN2 Backside Attack & Walden Inversion Review',
      description: 'Spaced repetition flashcards covering polar aprotic solvents and leaving groups.',
      taskType: 'REVISION',
      subjectId: 'chemistry',
      conceptTitle: 'Nucleophilic Substitution',
      scheduledDate: tomorrowStr,
      scheduledStartTime: '17:30',
      scheduledEndTime: '18:15',
      estimatedDurationMinutes: 45,
      priority: 'NORMAL',
      status: 'NOT_STARTED',
      isSpacedRevision: true,
      revisionCycle: 2,
      orderIndex: 2,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'guest-task-4',
      planId: 'guest-plan-1',
      userId: 'guest_scholar_id',
      goalId: 'guest-goal-2',
      title: 'Binary Search Invariants & Log-Time Proofs',
      description: 'Verify loop termination conditions and worst-case comparison bounds.',
      taskType: 'PRACTICE_QUESTIONS',
      subjectId: 'cs',
      conceptTitle: 'Binary Search',
      scheduledDate: day2Str,
      scheduledStartTime: '17:30',
      scheduledEndTime: '18:15',
      estimatedDurationMinutes: 45,
      priority: 'NORMAL',
      status: 'NOT_STARTED',
      orderIndex: 3,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const plan: StudyPlan = {
    id: 'guest-plan-1',
    userId: 'guest_scholar_id',
    title: 'Guest Preview: 21-Day STEM Mastery Sprint',
    description:
      'Interactive Guest Mode schedule preview combining concept mastery, spaced revision, and daily practice blocks (nothing saved).',
    goalIds: goals.map((g) => g.id),
    subjects: ['math', 'physics', 'chemistry', 'cs'],
    startDate: todayStr,
    targetEndDate: targetEndStr,
    status: 'ACTIVE',
    version: 1,
    totalTasksCount: tasks.length,
    completedTasksCount: 1,
    totalEstimatedHours: 3,
    completedHours: 0.75,
    aiGenerated: true,
    createdAt: now,
    updatedAt: now,
  };

  const analytics = computeGuestPlannerAnalytics(tasks, settings);
  const recommendations: PlannerAdaptationRecommendation[] = [
    {
      id: 'guest-rec-1',
      title: 'Reinforce SN2 Stereochemistry Retention',
      reason: 'Preview adaptive rule: schedule a 15-minute recall check 24 hours after initial derivation.',
      type: 'REINFORCE_WEAK_AREA',
      impactDescription: 'Projects +14% recall stability across reaction mechanism questions.',
      suggestedAction: {},
    },
  ];

  return {
    plan,
    tasks,
    goals,
    settings,
    analytics,
    conflicts: [],
    recommendations,
  };
}

const GUEST_TOPIC_BANK: Record<SubjectId, { topic: string; subtopics: string[] }[]> = {
  math: [
    { topic: 'Differential Calculus', subtopics: ['Chain Rule & Implicit Differentiation', 'Mean Value Theorem & Extrema', 'L’Hôpital Indeterminate Limits'] },
    { topic: 'Linear Algebra', subtopics: ['Eigenvalues & Eigenvectors', 'Orthogonal Projections'] },
  ],
  physics: [
    { topic: 'Classical Mechanics', subtopics: ['Conservation of Mechanical Energy', 'Rotational Inertia & Torque', 'Oscillations & Resonance'] },
    { topic: 'Electromagnetism', subtopics: ['Gauss’s Law Symmetry', 'Faraday Induction & Lenz’s Law'] },
  ],
  chemistry: [
    { topic: 'Organic Reaction Mechanisms', subtopics: ['SN1 vs SN2 Kinetics & Stereochemistry', 'E1/E2 Elimination Competition'] },
    { topic: 'Chemical Equilibrium & Thermo', subtopics: ['Gibbs Free Energy & spontaneity', 'Acid-Base Buffer Equilibria'] },
  ],
  cs: [
    { topic: 'Algorithms & Complexity', subtopics: ['Binary Search Invariants', 'Graph Traversal (BFS/DFS)', 'Dynamic Programming Recurrences'] },
  ],
  biology: [
    { topic: 'Molecular Genetics', subtopics: ['CRISPR-Cas9 PAM Recognition', 'Transcription Regulation & Operons'] },
  ],
  english: [
    { topic: 'Analytical Rhetoric', subtopics: ['Parallelism & Syntax Precision', 'Evidence Synthesis'] },
  ],
  data_science: [
    { topic: 'Statistical Learning', subtopics: ['Bias-Variance Tradeoff', 'L1 vs L2 Regularization'] },
  ],
};

export function identifyGuestTopics(input: {
  subjects: SubjectId[];
  targetExamTrack?: string;
  customFocus?: string;
}): { topics: TopicSubtopicGroup[]; source: 'curated' } {
  const relevance = evaluateStudyRelevance([input.targetExamTrack, input.customFocus], {
    contextDomain: 'planner',
  });
  if (!relevance.allowed) {
    throw new Error(relevance.message || STUDY_ONLY_REFUSAL_MESSAGE);
  }
  const topics: TopicSubtopicGroup[] = [];
  for (const subj of input.subjects) {
    const list = GUEST_TOPIC_BANK[subj] || GUEST_TOPIC_BANK.math;
    list.forEach((grp, idx) => {
      topics.push({
        subjectId: subj,
        topic: grp.topic,
        weight: idx === 0 ? 'HIGH' : 'CORE',
        subtopics: grp.subtopics,
      });
    });
  }
  return { topics, source: 'curated' };
}

export function generateGuestStudyPlan(input: PlanGenerationInput): PlanGenerationResult {
  const relevance = evaluateStudyRelevance(
    [input.goalTitle, input.targetExamTrack, ...(input.priorityTopics || [])],
    { contextDomain: 'planner' }
  );
  if (!relevance.allowed) {
    throw new Error(relevance.message || STUDY_ONLY_REFUSAL_MESSAGE);
  }
  const now = new Date().toISOString();
  const todayStr = isoDateOffset(0);
  const subjects = input.subjects.length > 0 ? input.subjects : (['math'] as SubjectId[]);
  const topicLabels =
    input.priorityTopics && input.priorityTopics.length > 0
      ? input.priorityTopics.slice(0, 6)
      : subjects.map((s) => `${s.toUpperCase()} Core Foundations`);

  const sessionLen = input.preferredSessionLength || 45;
  const tasks: Partial<StudyTask>[] = topicLabels.map((label, idx) => ({
    id: `guest-gen-task-${Date.now()}-${idx}`,
    userId: 'guest_scholar_id',
    title: label,
    description: `Guest Mode preview session (${input.targetExamTrack}) · Not permanently saved.`,
    taskType: idx % 2 === 0 ? 'LEARN_CONCEPT' : 'PRACTICE_QUESTIONS',
    subjectId: subjects[idx % subjects.length],
    scheduledDate: isoDateOffset(Math.floor(idx / 2)),
    scheduledStartTime: input.preferredStartTime || '17:30',
    estimatedDurationMinutes: sessionLen,
    priority: idx === 0 ? 'HIGH' : 'NORMAL',
    status: 'NOT_STARTED',
    isSpacedRevision: Boolean(input.includeSpacedRevision && idx % 3 === 2),
    orderIndex: idx,
    createdAt: now,
    updatedAt: now,
  }));

  const totalHours = Math.round(((tasks.length * sessionLen) / 60) * 10) / 10;

  return {
    plan: {
      id: `guest-plan-${Date.now()}`,
      userId: 'guest_scholar_id',
      title: input.goalTitle || 'Guest Preview Study Plan',
      description: `Temporary Guest Mode plan (${input.targetExamTrack}) · Sign in to persist and sync across devices.`,
      subjects,
      startDate: todayStr,
      targetEndDate: input.targetDate || isoDateOffset(21),
      status: 'ACTIVE',
      version: 1,
      totalTasksCount: tasks.length,
      completedTasksCount: 0,
      totalEstimatedHours: totalHours,
      completedHours: 0,
      aiGenerated: true,
      createdAt: now,
      updatedAt: now,
    },
    tasks,
    goal: {
      id: `guest-gen-goal-${Date.now()}`,
      userId: 'guest_scholar_id',
      title: input.goalTitle || 'Guest Study Goal',
      targetExam: input.targetExamTrack,
      startDate: todayStr,
      deadline: input.targetDate || isoDateOffset(21),
      subjects,
      topics: topicLabels,
      progressPercent: 0,
      status: 'ACTIVE',
    },
    summaryText: `Generated ${tasks.length} temporary preview sessions in Guest Mode (nothing saved).`,
  };
}

export function buildGuestMentorshipState(publicMentors: MentorProfile[]): {
  mentors: MentorProfile[];
  recommendations: MentorMatchRecommendation[];
  relationships: MentorshipRelationship[];
  goals: MentorshipGoal[];
  tasks: MentorshipTask[];
  sessions: MentorshipSession[];
  messages: MentorshipMessage[];
  insights: AuthorizedLearnerInsights;
} {
  const now = new Date().toISOString();
  const fallbackMentors: MentorProfile[] =
    publicMentors.length > 0
      ? publicMentors
      : [
          {
            id: 'guest-mentor-1',
            userId: 'mentor-preview-1',
            name: 'Dr. Elena Rostova',
            avatarUrl: svgMonogramAvatar('ER', '#6C5CE7'),
            headline: 'Applied Mathematics & Olympiad Proofs Mentor',
            bio: 'Specializes in first-principles calculus, invariant methods, and structured problem-solving critiques.',
            subjects: ['math', 'physics'],
            areasOfExpertise: ['Multivariable Calculus', 'Classical Mechanics', 'Proof Strategy'],
            teachingExperienceYears: 8,
            education: 'Ph.D. Applied Mathematics',
            credentials: ['MIT Putnam Seminar Lead', 'Verified STEM Educator'],
            supportedTracks: ['Advanced STEM Mastery & JEE/AP', 'College Calculus & Analysis'],
            availability: {
              days: ['Saturday', 'Sunday'],
              timeSlots: ['16:00 UTC', '18:00 UTC'],
              timezone: 'UTC',
              cadence: 'weekly',
            },
            mentoringStyle: 'Socratic questioning paired with concise post-session drill prescriptions.',
            languages: ['English'],
            isVerified: true,
            acceptingNewMentees: true,
            maxMentees: 8,
            activeMenteesCount: 5,
            rating: 4.94,
            reviewCount: 42,
            sessionsCompleted: 186,
            responseRatePercent: 98,
            format: ['one_on_one', 'weekly_checkin'],
            pricingType: 'free_community',
            createdAt: now,
            updatedAt: now,
          },
          {
            id: 'guest-mentor-2',
            userId: 'mentor-preview-2',
            name: 'Prof. Marcus Chen',
            avatarUrl: svgMonogramAvatar('MC', '#008C80'),
            headline: 'Algorithms, Systems & Organic Synthesis Coach',
            bio: 'Guides learners through asymptotic proof structure, DP transitions, and stereochemical mechanisms.',
            subjects: ['cs', 'chemistry'],
            areasOfExpertise: ['Algorithms & Complexity', 'SN1/SN2 Kinetics', 'Graph Theory'],
            teachingExperienceYears: 6,
            education: 'M.S. Computer Science & Chemical Engineering',
            credentials: ['ICPC Regional Coach', 'Verified STEM Educator'],
            supportedTracks: ['Research & Olympiad Preparation', 'Organic Synthesis & Mechanisms'],
            availability: {
              days: ['Saturday', 'Sunday'],
              timeSlots: ['14:00 UTC', '20:00 UTC'],
              timezone: 'UTC',
              cadence: 'biweekly',
            },
            mentoringStyle: 'Stepwise invariant debugging with targeted active-recall checkpoints.',
            languages: ['English'],
            isVerified: true,
            acceptingNewMentees: true,
            maxMentees: 6,
            activeMenteesCount: 3,
            rating: 4.89,
            reviewCount: 29,
            sessionsCompleted: 112,
            responseRatePercent: 96,
            format: ['one_on_one', 'async_review'],
            pricingType: 'free_community',
            createdAt: now,
            updatedAt: now,
          },
        ];

  const primaryMentor = fallbackMentors[0];
  const relationshipId = 'guest-rel-preview';

  const recommendations: MentorMatchRecommendation[] = fallbackMentors.slice(0, 2).map((m, idx) => ({
    mentor: m,
    matchScore: idx === 0 ? 96 : 91,
    matchReasons: [
      `Aligned with ${m.subjects.map((s) => s.toUpperCase()).join(' & ')} curriculum tracks`,
      'Active weekend live mentorship availability',
    ],
    sharedSubjects: m.subjects,
    matchingTargetTrack: true,
    availabilityAlignment: 'Weekend slots match your study window',
  }));

  const relationship: MentorshipRelationship = {
    id: relationshipId,
    learnerId: 'guest_scholar_id',
    learnerName: 'Guest Explorer',
    learnerAvatar: svgMonogramAvatar('GE', '#2D2A4A'),
    mentorId: primaryMentor.id,
    mentorName: primaryMentor.name,
    mentorAvatar: primaryMentor.avatarUrl,
    mentorHeadline: primaryMentor.headline,
    status: 'ACTIVE',
    subjectId: primaryMentor.subjects[0] || 'math',
    targetTrack: primaryMentor.supportedTracks[0] || 'Advanced STEM Mastery',
    startDate: isoDateOffset(-7),
    lastInteractionDate: isoDateOffset(0),
    agreedCadence: 'weekly',
    privacySettings: {
      shareMasteryProgress: true,
      sharePracticeActivity: true,
      shareMistakesAndMisconceptions: true,
      shareActiveGoals: true,
      shareCreatorStudioNotebooks: false,
      shareCopilotSessions: false,
    },
    notesCount: 2,
    sessionsCount: 1,
    goalsCount: 2,
    createdAt: now,
    updatedAt: now,
  };

  const goals: MentorshipGoal[] = [
    {
      id: 'guest-mgoal-1',
      mentorshipId: relationshipId,
      learnerId: 'guest_scholar_id',
      mentorId: primaryMentor.id,
      subjectId: relationship.subjectId,
      title: 'Master Chain Rule & Indeterminate Limit Proofs',
      description: 'Complete 3 timed proof breakdowns and review boundary conditions with mentor.',
      targetDate: isoDateOffset(14),
      status: 'IN_PROGRESS',
      progressPercent: 60,
      establishedBy: 'mentor',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const tasks: MentorshipTask[] = [
    {
      id: 'guest-mtask-1',
      mentorshipId: relationshipId,
      learnerId: 'guest_scholar_id',
      mentorId: primaryMentor.id,
      title: 'Derive d/dx[sin(3x^2)] and verify critical points',
      description: 'Bring worked steps to our next 1-on-1 study room session.',
      dueDate: isoDateOffset(2),
      status: 'TODO',
      subjectId: relationship.subjectId,
      createdAt: now,
    },
  ];

  const sessions: MentorshipSession[] = [
    {
      id: 'guest-msess-1',
      mentorshipId: relationshipId,
      learnerId: 'guest_scholar_id',
      mentorId: primaryMentor.id,
      title: '1-on-1 Calculus Invariants & Exam Strategy (Preview)',
      scheduledDate: isoDateOffset(2),
      startTime: '17:00',
      durationMinutes: 45,
      status: 'SCHEDULED',
      topicsCovered: ['Chain Rule', 'Boundary Extrema'],
      inPlatformMeetingId: 'guest-room-preview',
      sharedNotes: 'Preview room notes: bring 2 tricky derivative questions to walk through live.',
      privateMentorNotes: '',
      actionItemsCount: 2,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const messages: MentorshipMessage[] = [
    {
      id: 'guest-mmsg-1',
      mentorshipId: relationshipId,
      senderId: primaryMentor.id,
      senderRole: 'mentor',
      senderName: primaryMentor.name,
      senderAvatar: primaryMentor.avatarUrl,
      recipientId: 'guest_scholar_id',
      content:
        'Welcome to Guest Preview! Here you can explore the mentorship workspace, review shared goals, and preview 1-on-1 study rooms. Sign in anytime to connect with a real mentor.',
      isRead: true,
      createdAt: now,
    },
  ];

  const insights: AuthorizedLearnerInsights = {
    learnerId: 'guest_scholar_id',
    learnerName: 'Guest Explorer',
    learnerAvatar: svgMonogramAvatar('GE', '#2D2A4A'),
    targetExam: 'Advanced STEM Mastery',
    targetScore: '92%',
    studyTimeThisWeek: 180,
    currentStreak: 3,
    privacy: relationship.privacySettings,
    masteryHighlights: {
      strongConcepts: [
        { id: 'c1', title: 'Chain Rule Differentiation', score: 88, subjectId: 'math' },
        { id: 'c2', title: 'Binary Search Bounds', score: 84, subjectId: 'cs' },
      ],
      weakConcepts: [
        { id: 'c3', title: 'SN2 Stereochemical Inversion', score: 62, subjectId: 'chemistry' },
      ],
      averageRetention: 78,
    },
    practiceActivity: {
      totalAttempted: 12,
      accuracyPercentage: 83,
      dailyStreak: 3,
      recentAccuracyTrend: [70, 75, 80, 83],
    },
    activeGoals: goals,
  };

  return {
    mentors: fallbackMentors,
    recommendations,
    relationships: [relationship],
    goals,
    tasks,
    sessions,
    messages,
    insights,
  };
}
