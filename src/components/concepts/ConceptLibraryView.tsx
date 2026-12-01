import React, { useState, useMemo, useEffect } from 'react';
import {
  BookOpen,
  Library,
  Sparkles,
  BookMarked,
  FileText,
  Search,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  GraduationCap,
  Atom,
  Binary,
  Calculator,
  FlaskConical,
  Compass,
  Bot,
  Play,
  Bookmark,
  Check,
  Filter,
  Zap,
  Flame,
  ArrowRight,
  Share2,
  Download,
  Eye,
  ListOrdered,
  Lightbulb,
  Award,
  BarChart3,
  Layers,
  Microscope,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { FormattedMathText, cleanLatexToNormalText } from '../common/FormattedMathText';
import { Badge } from '../ui/Badge';
import { SubjectCurriculumSkeleton } from '../ui/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { SUBJECT_SUMMARIES } from '../../data/curriculumMeta';
import { LearningClient } from '../../services/learningClient';
import { ConceptDetail, SubjectCurriculum, SubjectId } from '../../types/curriculum';

export interface ConceptBookChapter {
  id: string;
  chapterNumber: number;
  title: string;
  readingTimeMinutes: number;
  summary: string;
  sections: {
    heading: string;
    content: string;
    formula?: string;
    keyPoints?: string[];
  }[];
  workedExample?: {
    problem: string;
    solutionSteps: string[];
    finalAnswer: string;
  };
  quizCheck?: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
}

export interface ConceptBook {
  id: string;
  title: string;
  subtitle: string;
  author: string;
  subject: SubjectId;
  subjectLabel: string;
  edition: string;
  pagesOrChaptersCount: number;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  color: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
  chapters: ConceptBookChapter[];
}

export interface AIDeepDiveDocument {
  id: string;
  title: string;
  subject: SubjectId;
  category: string;
  readTime: string;
  abstract: string;
  intuition: string;
  rigorAndFormulas: {
    title: string;
    latexOrEquation: string;
    explanation: string;
  }[];
  stepByStepDerivation: string[];
  commonPitfalls: string[];
  realWorldApplication: string;
  recommendedPractice: string;
}

const STEM_BOOKS: ConceptBook[] = [
  {
    id: 'book-calc-01',
    title: 'Advanced Calculus & Mathematical Analysis',
    subtitle: 'Rigorous Foundations: Limits, Derivatives, Differential Forms & Multivariable Integrals',
    author: 'Prof. J. Stewart & M. Spivak (Curated Edition)',
    subject: 'math',
    subjectLabel: 'Mathematics',
    edition: '9th International Rigor Edition',
    pagesOrChaptersCount: 6,
    difficulty: 'Advanced',
    color: 'bg-[#6C5CE7]',
    icon: Calculator,
    description: 'A comprehensive theoretical and practical treatise on differential calculus, limits via epsilon-delta formalism, series convergence, and multivariable vector fields.',
    chapters: [
      {
        id: 'calc-ch-1',
        chapterNumber: 1,
        title: 'Rigorous Epsilon-Delta Formalism & Topological Limits',
        readingTimeMinutes: 12,
        summary: 'Transitioning from intuitive limits to strict Weierstrass epsilon-delta bounds and topological continuity on Metric Spaces.',
        sections: [
          {
            heading: '1.1 The Classical Limit Definition',
            content: 'In rigorous real analysis, we assert that the limit of f(x) as x approaches c equals L if and only if for every arbitrarily small positive real number ε > 0, there exists a corresponding δ > 0 such that whenever 0 < |x - c| < δ, the absolute distance |f(x) - L| < ε.',
            formula: '∀ ε > 0, ∃ δ > 0 : 0 < |x - c| < δ ⟹ |f(x) - L| < ε',
            keyPoints: [
              'Epsilon (ε) dictates the vertical error tolerance around the limit value L.',
              'Delta (δ) specifies the horizontal neighborhood radius around the input point c.',
              'The bound must hold for ALL chosen ε > 0, no matter how infinitesimal.',
            ],
          },
          {
            heading: '1.2 Algebraic Limit Theorems & Squeeze Sieve',
            content: 'If both lim f(x) and lim g(x) exist at c, the limit operator is strictly linear: lim [a·f(x) + b·g(x)] = a·lim f(x) + b·lim g(x). Furthermore, if g(x) ≤ f(x) ≤ h(x) on an open neighborhood around c, and lim g(x) = lim h(x) = L, then f(x) is squeezed to L.',
            formula: 'lim_{x→0} (sin x / x) = 1  via Squeeze Theorem on Sector Geometry',
          },
        ],
        workedExample: {
          problem: 'Prove rigorously using ε-δ that lim_{x→3} (4x - 5) = 7.',
          solutionSteps: [
            '1. Let ε > 0 be arbitrary.',
            '2. We seek δ > 0 such that 0 < |x - 3| < δ implies |(4x - 5) - 7| < ε.',
            '3. Simplify the error term: |(4x - 5) - 7| = |4x - 12| = 4|x - 3|.',
            '4. We require 4|x - 3| < ε, which translates to |x - 3| < ε / 4.',
            '5. Set δ = ε / 4. Whenever 0 < |x - 3| < δ, we have |(4x - 5) - 7| = 4|x - 3| < 4(ε/4) = ε.',
          ],
          finalAnswer: 'Q.E.D. The limit is rigorously verified by setting δ = ε / 4.',
        },
        quizCheck: {
          question: 'If you are proving lim_{x→2} (3x + 1) = 7 with ε = 0.06, what is the maximum valid value of δ?',
          options: ['0.06', '0.02', '0.18', '0.03'],
          correctIndex: 1,
          explanation: 'Since |(3x + 1) - 7| = |3x - 6| = 3|x - 2| < ε, we need |x - 2| < ε/3. With ε = 0.06, δ = 0.06 / 3 = 0.02.',
        },
      },
      {
        id: 'calc-ch-2',
        chapterNumber: 2,
        title: 'Mean Value Theorem, Taylor Series & Higher Derivations',
        readingTimeMinutes: 15,
        summary: 'Explore Rolle’s theorem, the Mean Value Theorem (MVT), and infinite power series expansions using Taylor and Maclaurin polynomials with Lagrange remainder bounds.',
        sections: [
          {
            heading: '2.1 The Mean Value Theorem (MVT)',
            content: 'Let f: [a, b] → ℝ be continuous on [a, b] and differentiable on (a, b). Then there exists at least one point c ∈ (a, b) where the instantaneous rate of change equals the average secant slope.',
            formula: "f'(c) = [f(b) - f(a)] / (b - a)",
            keyPoints: [
              'Guarantees tangent parallelism to the chord connecting boundary points.',
              'Fundamental prerequisite for proving the Fundamental Theorem of Calculus.',
              'Extends directly to Cauchy Mean Value Theorem for ratio of two derivatives.',
            ],
          },
          {
            heading: '2.2 Taylor Series Expansions with Lagrange Remainder',
            content: 'Any infinitely differentiable function f(x) can be approximated around x = a by its polynomial series. The Lagrange remainder term R_n(x) quantifies the exact truncation error.',
            formula: "f(x) = ∑_{k=0}^{n} [f^(k)(a) / k!] · (x - a)^k + R_n(x)",
          },
        ],
      },
      {
        id: 'calc-ch-3',
        chapterNumber: 3,
        title: 'AP Calculus BC: Integration by Parts, Partial Fractions & Volumes',
        readingTimeMinutes: 16,
        summary: 'Master advanced antiderivative techniques (LIATE by parts, non-repeated linear partial fractions, inverse trig) and 3D slice volumes (washers, shells, and known cross-sections).',
        sections: [
          {
            heading: '3.1 Integration by Parts & Partial Fraction Decomposition',
            content: 'Reversing the product rule gives ∫ u dv = u·v - ∫ v du (choose u via LIATE). Proper rational functions P(x)/Q(x) with distinct linear roots decompose cleanly into ∑ A_i / (x - r_i), integrating directly into logarithmic terms.',
            formula: '∫ u dv = u·v − ∫ v du   |   V_washer = π ∫_a^b [R(x)² − r(x)²] dx',
            keyPoints: [
              'Always perform polynomial long division before partial fractions if deg(numerator) ≥ deg(denominator).',
              'For cross-sectional solids with known area A(x), integrate ∫_a^b A(x) dx WITHOUT an extra factor of π.',
              'Rectifiable smooth curve length equals ∫_a^b √(1 + [f\'(x)]²) dx.',
            ],
          },
        ],
        workedExample: {
          problem: 'Evaluate ∫₀¹ 3 / [(x + 1)(x + 2)] dx using partial fractions.',
          solutionSteps: [
            '1. Set 3 / [(x + 1)(x + 2)] = A/(x + 1) + B/(x + 2), so 3 = A(x + 2) + B(x + 1).',
            '2. Substitute x = -1 → A = 3; substitute x = -2 → B = -3.',
            '3. Integrate: [3 ln|x + 1| - 3 ln|x + 2|]₀¹ = 3 ln|(x + 1)/(x + 2)|₀¹.',
            '4. Evaluate bounds: 3 ln(2/3) - 3 ln(1/2) = 3 ln(4/3).',
          ],
          finalAnswer: 'Exact value: 3 ln(4/3)',
        },
        quizCheck: {
          question: 'A solid has base bounded by y = √x, y = 0, and x = 4, with square cross-sections perpendicular to the x-axis. What is its volume?',
          options: ['8', '8π', '16', '4π'],
          correctIndex: 0,
          explanation: 'Square side is s(x) = √x, so slice area is A(x) = s(x)² = x. Volume = ∫₀⁴ x dx = [x²/2]₀⁴ = 8 (no factor of π).',
        },
      },
      {
        id: 'calc-ch-4',
        chapterNumber: 4,
        title: "AP Calculus BC: Differential Equations, Slope Fields & Euler's Method",
        readingTimeMinutes: 15,
        summary: "Analyze qualitative trajectories on slope fields, step numerical initial-value approximations with Euler's method, solve separable ODEs, and model bounded logistic populations.",
        sections: [
          {
            heading: '4.1 Logistic Growth & Euler Numerical Stepping',
            content: "Starting from (x₀, y₀), Euler's method iterates y_{n+1} = y_n + F(x_n, y_n)·Δx. Autonomous logistic systems dP/dt = kP(1 - P/L) stabilize at carrying capacity L and attain peak growth speed at P = L/2.",
            formula: 'dP/dt = kP(1 − P/L)   |   Peak Growth Rate at P = L/2',
            keyPoints: [
              'If solution curves are strictly concave up (d²y/dx² > 0), Euler tangent steps always underestimate.',
              'Convert ln|y| = g(x) + C₁ carefully into y = C e^{g(x)} and match square-root signs to y(x₀).',
            ],
          },
        ],
        quizCheck: {
          question: 'A population obeys dP/dt = 0.004 P (650 - P) with P(0) = 80. At what population is growth fastest?',
          options: ['P = 325', 'P = 650', 'P = 162.5', 'P = 80'],
          correctIndex: 0,
          explanation: 'Carrying capacity is L = 650, so dP/dt is maximized at the inflection level P = L/2 = 325.',
        },
      },
      {
        id: 'calc-ch-5',
        chapterNumber: 5,
        title: 'AP Calculus BC: Infinite Series, Convergence Tests & Power Series',
        readingTimeMinutes: 18,
        summary: 'Diagnose convergence via Integral, Limit Comparison, Ratio, and Alternating Series tests; determine exact intervals of convergence including endpoints; bound Maclaurin remainders.',
        sections: [
          {
            heading: '5.1 Ratio Test, Interval Endpoints & Error Bounds',
            content: 'Compute R via lim |a_{n+1}/a_n| < 1, then test x = c - R and x = c + R individually using p-series, comparison, or Alternating Series tests. Alternating remainder satisfies |S - S_n| ≤ b_{n+1}.',
            formula: 'L = lim_{n→∞} |a_{n+1} / a_n| < 1   |   |R_n(x)| ≤ [M · |x − c|^{n+1}] / (n + 1)!',
            keyPoints: [
              'The nth-term test ONLY proves divergence when lim a_n ≠ 0; lim a_n = 0 never proves convergence.',
              'Read higher derivatives cleanly from Maclaurin series via c_n = f^(n)(0) / n!.',
            ],
          },
        ],
        quizCheck: {
          question: 'If the Maclaurin series of f(x) begins 1 - 3x² + 5x⁴ - ···, what is f^(4)(0)?',
          options: ['120', '5', '20', '24'],
          correctIndex: 0,
          explanation: 'The x⁴ coefficient equals f^(4)(0)/4! = 5, so f^(4)(0) = 5 × 24 = 120.',
        },
      },
      {
        id: 'calc-ch-6',
        chapterNumber: 6,
        title: 'AP Calculus BC: Parametric, Planar Vector & Polar Calculus',
        readingTimeMinutes: 15,
        summary: 'Compute dy/dx and d²y/dx² along parametric curves, separate 2D vector displacement from speed-integrated distance, and evaluate polar tangents and sector areas.',
        sections: [
          {
            heading: '6.1 Parametric Curvature & Polar Sector Integrals',
            content: 'Parametric concavity divides d/dt(dy/dx) once more by dx/dt. Total particle distance integrates scalar speed √(x\'(t)² + y\'(t)²). Polar area sweeps fan sectors ½ ∫_α^β (r_out² - r_in²) dθ.',
            formula: 'd²y/dx² = [d/dt(dy/dx)] / (dx/dt)   |   A_polar = ½ ∫_α^β r(θ)² dθ',
            keyPoints: [
              'Never compute d²y/dx² as y\'\'(t)/x\'\'(t).',
              'Solve r(θ) = 0 carefully to avoid double-tracing petals or circles like r = cos θ.',
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'book-cs-01',
    title: 'Algorithms, Data Structures & Asymptotics',
    subtitle: 'From Big-O Asymptotic Complexity to Dynamic Programming & Graph Flows',
    author: 'T. Cormen, C. Leiserson, R. Rivest (CLRS Paradigm)',
    subject: 'cs',
    subjectLabel: 'Computer Science',
    edition: '4th Comprehensive Edition',
    pagesOrChaptersCount: 5,
    difficulty: 'Advanced',
    color: 'bg-[#0D9488]',
    icon: Binary,
    description: 'The master standard text covering divide-and-conquer algorithms, AVL and Red-Black Trees, Greedy invariants, Dijkstra / Floyd-Warshall graph networks, and NP-Completeness.',
    chapters: [
      {
        id: 'cs-ch-1',
        chapterNumber: 1,
        title: 'Asymptotic Analysis & The Master Recurrence Theorem',
        readingTimeMinutes: 10,
        summary: 'Mathematical rigor of Big-O, Big-Omega, Big-Theta, and the three canonical branches of the Master Recurrence Theorem.',
        sections: [
          {
            heading: '1.1 Formal Asymptotic Notations',
            content: 'We say f(n) = O(g(n)) if there exist positive constants c and n₀ such that 0 ≤ f(n) ≤ c·g(n) for all n ≥ n₀. Big-Omega (Ω) bounds from below, while Big-Theta (Θ) asserts tight asymptotically matching bounds.',
            formula: 'f(n) = Θ(g(n)) ⟺ f(n) = O(g(n)) ∧ f(n) = Ω(g(n))',
            keyPoints: [
              'Ignores low-order terms and multiplicative machine constants.',
              'Master Theorem solves divide-and-conquer recurrences: T(n) = a·T(n/b) + f(n).',
              'Compares f(n) against n^(log_b a) critical exponent.',
            ],
          },
        ],
        workedExample: {
          problem: 'Solve the recurrence T(n) = 2T(n/2) + n using Master Theorem.',
          solutionSteps: [
            '1. Identify parameters: a = 2, b = 2, f(n) = n.',
            '2. Compute critical exponent: log_b(a) = log_2(2) = 1. So n^(log_b a) = n¹ = n.',
            '3. Compare f(n) = n with n¹: They are asymptotically identical (f(n) = Θ(n¹)).',
            '4. By Case 2 of the Master Theorem, T(n) = Θ(n^(log_b a) · log n) = Θ(n log n).',
          ],
          finalAnswer: 'T(n) = Θ(n log n) (The classic MergeSort complexity).',
        },
        quizCheck: {
          question: 'What is the asymptotic complexity of T(n) = 4T(n/2) + n?',
          options: ['Θ(n log n)', 'Θ(n²)', 'Θ(n³)', 'Θ(log n)'],
          correctIndex: 1,
          explanation: 'log_b(a) = log_2(4) = 2. Since f(n) = n = O(n^(2 - ε)) with ε = 1, Case 1 applies, yielding Θ(n²).',
        },
      },
    ],
  },
  {
    id: 'book-phys-01',
    title: 'University Physics: Mechanics & Electrodynamics',
    subtitle: 'Newtonian Vector Mechanics, Energy Conservation, Maxwell Equations & Relativity',
    author: 'H. Young & R. Freedman (University Physics Foundation)',
    subject: 'physics',
    subjectLabel: 'Physics',
    edition: '15th Global STEM Edition',
    pagesOrChaptersCount: 5,
    difficulty: 'Intermediate',
    color: 'bg-[#D97706]',
    icon: Atom,
    description: 'Systematic derivations of classical vector mechanics, rotational inertia tensors, fluid mechanics, wave equations, and electromagnetic vector calculus.',
    chapters: [
      {
        id: 'phys-ch-1',
        chapterNumber: 1,
        title: 'Rotational Inertia Tensors & Angular Momentum Conservation',
        readingTimeMinutes: 14,
        summary: 'Translating linear kinematics to rotational rigid-body dynamics via moment of inertia integration and torque cross products.',
        sections: [
          {
            heading: '1.1 Moment of Inertia Integration',
            content: 'For continuous mass distributions, the moment of inertia I about an axis is defined by volume integral I = ∫ r² dm = ∫ r² ρ(r) dV. The Parallel Axis Theorem states I = I_cm + M·d².',
            formula: 'I = ∫ r² dm  |  I_{parallel} = I_{cm} + M·d²',
          },
        ],
      },
    ],
  },
  {
    id: 'book-chem-01',
    title: 'Organic Chemistry: Mechanism, Orbitals & Synthesis',
    subtitle: 'Reaction Energetics, SN1/SN2 Stereochemistry, Aromaticity & Spectroscopy',
    author: 'D. Klein & P. Vollhardt (Mechanistic Synthesis)',
    subject: 'chemistry',
    subjectLabel: 'Chemistry',
    edition: '8th Molecular Edition',
    pagesOrChaptersCount: 4,
    difficulty: 'Advanced',
    color: 'bg-[#9333EA]',
    icon: FlaskConical,
    description: 'Deep dive into frontier molecular orbital theory (HOMO/LUMO), nucleophilic substitutions, elimination kinetics, and retrosynthetic analysis.',
    chapters: [
      {
        id: 'chem-ch-1',
        chapterNumber: 1,
        title: 'SN1 vs SN2 Nucleophilic Substitution Kinetics & Stereochemistry',
        readingTimeMinutes: 11,
        summary: 'Mechanistic bifurcation between bimolecular backside attack (inversion of configuration) vs unimolecular carbocation intermediate (racemization).',
        sections: [
          {
            heading: '1.1 SN2 Mechanism and Walden Inversion',
            content: 'SN2 proceeds in a single concerted step where the nucleophile attacks the electrophilic carbon from the backside (180° away from leaving group), causing inversion of chiral stereocenter geometry.',
            formula: 'Rate = k · [Substrate] · [Nucleophile] (Second Order Kinetics)',
          },
        ],
      },
    ],
  },
  {
    id: 'book-bio-01',
    title: 'Molecular Biology, Immunology & Cell Physiology',
    subtitle: 'Central Dogma Regulation, MHC Adaptive Immunity & Endocrine Cascades',
    author: 'N. Campbell & B. Alberts (Curated Edition)',
    subject: 'biology',
    subjectLabel: 'Biology',
    edition: '12th Molecular Synthesis Edition',
    pagesOrChaptersCount: 4,
    difficulty: 'Intermediate',
    color: 'bg-[#E11D48]',
    icon: Microscope,
    description: 'Comprehensive guide covering chemiosmosis, CRISPR/PCR mechanics, MHC-I/II antigen presentation, and GPCR glycemic feedback.',
    chapters: [
      {
        id: 'bio-ch-1',
        chapterNumber: 1,
        title: 'Antigen Presentation (MHC-I/II) & Clonal Immunological Memory',
        readingTimeMinutes: 12,
        summary: 'Contrast CD8+ cytotoxic clearing of intracellular infections via MHC-I against CD4+ helper mobilization and IgG memory via MHC-II.',
        sections: [
          {
            heading: '1.1 Rule of 8 Co-Receptor Pairing',
            content: 'Nucleated host cells sample endogenous cytosolic peptides onto MHC Class I for CD8+ cytotoxic T cells (1 × 8 = 8). Professional antigen-presenting cells display phagocytosed exogenous peptides onto MHC Class II for CD4+ helper T cells (2 × 4 = 8).',
            formula: 'MHC-I ↔ CD8+ Cytotoxic T Cells   |   MHC-II ↔ CD4+ Helper T Cells',
          },
        ],
        quizCheck: {
          question: 'Which cell population displays endogenous cytosolic peptides on MHC Class I?',
          options: ['Nearly all nucleated somatic cells', 'Mature erythrocytes only', 'Only dendritic cells', 'Platelets only'],
          correctIndex: 0,
          explanation: 'Nearly all nucleated body cells express MHC-I so cytotoxic T cells can detect viral hijacking or malignancy.',
        },
      },
    ],
  },
  {
    id: 'book-ds-01',
    title: 'Statistical Learning, Bayesian Updating & Dimensionality',
    subtitle: 'Conjugate Posteriors, Bias-Variance, Spectral PCA & Time Series',
    author: 'G. James, D. Witten & A. Gelman (Curated Edition)',
    subject: 'data_science',
    subjectLabel: 'Data Science',
    edition: '3rd Applied Inference Edition',
    pagesOrChaptersCount: 4,
    difficulty: 'Advanced',
    color: 'bg-[#0284C7]',
    icon: BarChart3,
    description: 'Bridges NHST vs. Bayesian Beta-Binomial updating, ROC/PR curves under class imbalance, PCA eigenvectors, and walk-forward time-series validation.',
    chapters: [
      {
        id: 'ds-ch-1',
        chapterNumber: 1,
        title: 'Beta-Binomial Conjugate Updating & PCA Variance Retention',
        readingTimeMinutes: 13,
        summary: 'Compute closed-form conjugate posterior means from pseudo-counts and preserve causality across temporal cross-validation splits.',
        sections: [
          {
            heading: '1.1 Closed-Form Conjugate Posteriors',
            content: 'Starting from prior Beta(α, β) and observing k successes in n trials yields posterior Beta(α + k, β + n - k) with posterior mean (α + k)/(α + β + n).',
            formula: 'E[θ | k, n] = (α + k) / (α + β + n)   |   EVR_k = ∑_{i=1}^k λ_i / Tr(Σ)',
          },
        ],
      },
    ],
  },
  {
    id: 'book-eng-01',
    title: 'Analytical Rhetoric, Research Synthesis & Literary Stylistics',
    subtitle: 'Toulmin Warrants, Steel-Manning, Free Indirect Discourse & Syntax',
    author: 'W. Booth & C. Brooks (Curated Rhetoric Edition)',
    subject: 'english',
    subjectLabel: 'English & Rhetoric',
    edition: '5th Rhetoric & Composition Edition',
    pagesOrChaptersCount: 4,
    difficulty: 'Intermediate',
    color: 'bg-[#7C3AED]',
    icon: BookMarked,
    description: 'Develops forensic argumentation, primary-source triangulation, close third-person focalization, and periodic vs. cumulative syntactic control.',
    chapters: [
      {
        id: 'eng-ch-1',
        chapterNumber: 1,
        title: 'Concessive Steel-Manning & Free Indirect Discourse',
        readingTimeMinutes: 11,
        summary: 'Build bulletproof scholarly arguments by engaging the strongest opposing formulation and analyzing subtle shifts in narrative focalization.',
        sections: [
          {
            heading: '1.1 Detecting Free Indirect Discourse',
            content: 'Free indirect discourse retains third-person pronouns and past tense while absorbing a character\'s own biased idioms, exclamations, and rhetorical questions without quotation marks.',
            formula: 'Third-person grammar + Subjective character idiom − Reporting tag = Free Indirect Discourse',
          },
        ],
      },
    ],
  },
];

const AI_GENERATED_DOCUMENTS: AIDeepDiveDocument[] = [
  {
    id: 'doc-ai-01',
    title: 'Backpropagation & Gradient Descent via Matrix Calculus',
    subject: 'cs',
    category: 'Deep Learning & Optimization',
    readTime: '8 min read',
    abstract: 'A first-principles mathematical breakdown of reverse-mode automatic differentiation in deep neural networks using Jacobians and tensor contractions.',
    intuition: 'Imagine adjusting dials on a massive machine to minimize sound distortion. Backpropagation calculates exactly how much twisting each dial to the left or right reduces the output error, propagated backwards from output layer to inputs.',
    rigorAndFormulas: [
      {
        title: 'Chain Rule for Multi-Layer Perceptron',
        latexOrEquation: '∂L / ∂W^(l) = δ^(l) · (a^(l-1))^T',
        explanation: 'The weight gradient is the outer product of the downstream error delta vector δ and the upstream layer activation transpose.',
      },
      {
        title: 'Backpropagated Error Delta Recursion',
        latexOrEquation: 'δ^(l) = [(W^(l+1))^T · δ^(l+1)] ⊙ σ\'(z^(l))',
        explanation: 'Error signals flow backward through the transpose weight matrix scaled element-wise by the activation function derivative.',
      },
    ],
    stepByStepDerivation: [
      '1. Define the scalar objective loss L = (1/2) ||y_true - a^(L)||².',
      '2. Compute initial error at the final output layer: δ^(L) = ∇_a L ⊙ σ\'(z^(L)).',
      '3. Formulate the recurrent step: derive ∂L / ∂z^(l) using total derivative chain rule over layer l+1.',
      '4. Express weight update: W^(l) ← W^(l) - η · (∂L / ∂W^(l)).',
    ],
    commonPitfalls: [
      'Vanishing / Exploding Gradients: Repeated multiplication by weights with singular values < 1 or > 1 causes exponential decay or blowup.',
      'Incorrect Matrix Transposition in tensor implementations leading to broadcast dimension mismatches.',
    ],
    realWorldApplication: 'Powers modern LLMs, Transformers, computer vision convolutional networks, and reinforcement learning policy gradients.',
    recommendedPractice: 'Try implementing a 2-layer neural network from scratch in NumPy without PyTorch autograd.',
  },
  {
    id: 'doc-ai-02',
    title: 'Eigenvalues, Eigenvectors & Spectral Decomposition',
    subject: 'math',
    category: 'Linear Algebra & Dimensionality',
    readTime: '7 min read',
    abstract: 'Rigorous derivation of characteristic equations, diagonalizability, orthogonal matrices, and Principal Component Analysis (PCA).',
    intuition: 'When a matrix transforms space by stretching, rotating, and shearing, eigenvectors are the rare special axes that do NOT change direction—they only stretch or shrink by a factor equal to their eigenvalue λ.',
    rigorAndFormulas: [
      {
        title: 'Characteristic Equation',
        latexOrEquation: 'det(A - λ·I) = 0',
        explanation: 'For a non-zero vector v to satisfy A·v = λ·v, the matrix (A - λI) must have a non-trivial null space, which occurs if and only if its determinant is zero.',
      },
      {
        title: 'Spectral Theorem for Symmetric Matrices',
        latexOrEquation: 'A = Q · Λ · Q^T  (where Q is orthogonal, Q^T Q = I)',
        explanation: 'Every real symmetric matrix can be factored into orthogonal eigenvector columns Q and diagonal eigenvalue matrix Λ.',
      },
    ],
    stepByStepDerivation: [
      '1. Start with the eigenvalue definition: A·v = λ·v for v ≠ 0.',
      '2. Rearrange to standard linear system: (A - λ·I)·v = 0.',
      '3. Since v is non-zero, (A - λI) is singular, hence det(A - λI) = 0.',
      '4. Solve the degree-n polynomial roots to find all eigenvalues {λ₁, λ₂, ..., λ_n}.',
      '5. Substitute each λ_i back into (A - λ_i·I)·v = 0 to solve for the eigenspace basis vectors.',
    ],
    commonPitfalls: [
      'Assuming all matrices are diagonalizable: defective matrices with repeated eigenvalues may lack a full set of linearly independent eigenvectors.',
      'Confusing algebraic multiplicity with geometric multiplicity.',
    ],
    realWorldApplication: 'Google PageRank algorithm, Quantum Mechanics state observables, Image Compression via SVD, and Vibration Modal Analysis.',
    recommendedPractice: 'Compute the eigenvalues and verify orthogonality for a 3x3 symmetric covariance matrix.',
  },
  {
    id: 'doc-ai-03',
    title: 'Thermodynamic Entropy, Microstates & The Second Law',
    subject: 'physics',
    category: 'Statistical Mechanics & Thermodynamics',
    readTime: '9 min read',
    abstract: 'Bridging macroscopic Clausius entropy dS = dQ_rev/T with Ludwig Boltzmann statistical microstate multiplicity S = k_B ln Ω.',
    intuition: 'Entropy is not merely "disorder"—it is a direct logarithmic count of the number of microscopic arrangements (microstates) that correspond to the exact same macroscopic state.',
    rigorAndFormulas: [
      {
        title: 'Boltzmann Entropy Formula',
        latexOrEquation: 'S = k_B · ln(Ω)',
        explanation: 'The fundamental bridge between microstate multiplicity Ω and thermodynamic entropy S, where k_B = 1.380649 × 10⁻²³ J/K.',
      },
      {
        title: 'Carnot Maximum Efficiency Limit',
        latexOrEquation: 'η_max = 1 - (T_cold / T_hot)',
        explanation: 'No heat engine operating between two thermal reservoirs can exceed the reversible Carnot cycle efficiency.',
      },
    ],
    stepByStepDerivation: [
      '1. Consider two isolated subsystems with multiplicities Ω₁(E₁) and Ω₂(E₂).',
      '2. Total combined multiplicity is multiplicative: Ω_total = Ω₁ × Ω₂.',
      '3. To make entropy additive (S_total = S₁ + S₂), the relation must be logarithmic: S ∝ ln Ω.',
      '4. Multiplying by Boltzmann constant k_B establishes energetic dimensions of Joules/Kelvin.',
    ],
    commonPitfalls: [
      'Confusing reversible heat transfer dQ_rev with irreversible path heat.',
      'Assuming entropy cannot decrease locally (it can, provided environmental entropy increases by a greater amount).',
    ],
    realWorldApplication: 'Heat engines, refrigerators, information theory (Shannon entropy), and chemical equilibrium Gibbs free energy (ΔG = ΔH - TΔS).',
    recommendedPractice: 'Derive the entropy change for the isothermal expansion of an ideal gas.',
  },
  {
    id: 'doc-ai-04',
    title: 'AP Calculus BC Mastery: Series Convergence & Lagrange Error Bounds',
    subject: 'math',
    category: 'AP Calculus BC & Real Analysis',
    readTime: '10 min read',
    abstract: 'A complete diagnostic decision tree uniting Ratio, Integral, Limit Comparison, and Alternating Series tests with power-series endpoint verification and remainder bounds.',
    intuition: 'Series convergence tests are specialized filters: first confirm terms go to zero, then inspect structure—factorials/powers invoke Ratio Test, rational algebraic powers invoke Limit Comparison against 1/n^p, and alternating signs trigger Leibniz decreasing-magnitude checks.',
    rigorAndFormulas: [
      {
        title: 'Lagrange & Alternating Remainder Bounds',
        latexOrEquation: '|S - S_N| ≤ b_{N+1}  (Alternating)   |   |R_N(x)| ≤ M · |x - c|^{N+1} / (N + 1)!',
        explanation: 'Use the Alternating remainder whenever signs alternate monotonically toward zero; otherwise bound |f^(N+1)(t)| on the interval.',
      },
      {
        title: 'Logistic Growth Equilibrium & Inflection',
        latexOrEquation: 'dP/dt = kP(1 - P/L)  ⟹  Peak growth rate at P = L/2,  lim_{t→∞} P(t) = L',
        explanation: 'Carrying capacity L acts as a stable horizontal asymptote regardless of whether P₀ starts above or below L.',
      },
    ],
    stepByStepDerivation: [
      '1. Check lim_{n→∞} a_n: if nonzero or DNE, the series diverges immediately.',
      '2. Apply Ratio Test for x^n or n!: solve L(x) < 1 to obtain open interval (c - R, c + R).',
      '3. Plug both endpoints x = c ± R individually into the original series and classify with p-series, comparison, or AST.',
      '4. Construct new Taylor series cleanly via substitution, termwise differentiation, or termwise integration.',
    ],
    commonPitfalls: [
      'Concluding convergence merely because lim a_n = 0 (fails on harmonic series ∑ 1/n).',
      'Omitting endpoint checks at x = c ± R or dropping n! when solving f^(n)(0) = n! · c_n.',
    ],
    realWorldApplication: 'Numerical ODE solvers in aerospace trajectory integration, scientific calculator trig evaluation, and signal-processing filter approximations.',
    recommendedPractice: 'Test endpoints on ∑ (x - 3)^n / (n · 2^n) and bound ∫₀^{0.5} cos(x²) dx with two terms.',
  },
  {
    id: 'doc-ai-05',
    title: 'Adaptive Immunology & Second-Messenger Signal Amplification',
    subject: 'biology',
    category: 'Immunology & Cell Signaling',
    readTime: '8 min read',
    abstract: 'Integrating MHC Class I/II antigen display with clonal selection and hormone-triggered GPCR enzymatic amplification.',
    intuition: 'Adaptive immunity divides labor cleanly between internal surveillance (every nucleated cell flashes MHC-I) and external threat briefing (professional APCs flash MHC-II to CD4+ coordinators).',
    rigorAndFormulas: [
      {
        title: 'Rule of 8 & cAMP Cascade',
        latexOrEquation: 'MHC-I × CD8+ = 8   |   MHC-II × CD4+ = 8   |   GPCR → Gα-GTP → AC → cAMP → PKA',
        explanation: 'Signal cascades turn tiny extracellular hormone concentrations into large metabolic enzyme responses.',
      },
    ],
    stepByStepDerivation: [
      '1. Phagocyte processes exogenous antigen and loads peptide fragments onto MHC Class II.',
      '2. CD4+ T-cell receptor + CD4 binds MHC-II, releasing cytokines that activate matching B-cell clones.',
      '3. Activated B cells differentiate into plasma cells (IgM → class-switched IgG) and long-lived memory B cells.',
    ],
    commonPitfalls: [
      'Confusing MHC-I (all nucleated cells) with MHC-II (dendritic cells, macrophages, B cells).',
      'Assuming skeletal muscle exports glucose via glucagon (it lacks glucose-6-phosphatase).',
    ],
    realWorldApplication: 'mRNA vaccine design, monoclonal antibody therapeutics, and cholera/pertussis G-protein toxicology.',
    recommendedPractice: 'Trace how cholera toxin locks Gαs in its GTP-bound state.',
  },
  {
    id: 'doc-ai-06',
    title: 'Bayesian Conjugate Updating & Spectral PCA Geometry',
    subject: 'data_science',
    category: 'Statistical Modeling & ML',
    readTime: '8 min read',
    abstract: 'Connecting closed-form Beta-Binomial updating, frequentist vs. credible intervals, and standardized covariance eigendecomposition.',
    intuition: 'Bayesian updating treats prior parameters as starter pseudo-counts that real data smoothly updates, while PCA rotates standardized coordinate axes to align with maximum feature variance.',
    rigorAndFormulas: [
      {
        title: 'Beta-Binomial Update & PCA Variance',
        latexOrEquation: 'E[θ | k, n] = (α + k)/(α + β + n)   |   Σ = (1/(n-1)) X^T X',
        explanation: 'Always fit standardization and PCA solely on training folds to prevent validation leakage.',
      },
    ],
    stepByStepDerivation: [
      '1. Standardize training features to zero mean and unit variance.',
      '2. Compute sample covariance matrix Σ and sort eigenvectors by descending eigenvalues λ_i.',
      '3. Select k components meeting target cumulative explained variance ratio ∑ λ_i / Tr(Σ).',
    ],
    commonPitfalls: [
      'Running PCA on unscaled columns with mixed units (meters vs. dollars).',
      'Using random shuffled K-fold validation instead of walk-forward splits on time series.',
    ],
    realWorldApplication: 'Bayesian A/B experimentation platforms, genomics dimensionality reduction, and financial ARIMA forecasting.',
    recommendedPractice: 'Compute posterior Beta mean after 8/10 successes starting from Beta(3, 7).',
  },
];

interface ConceptLibraryViewProps {
  onOpenCopilotWithContext?: (prompt: string) => void;
  onNavigateToPractice?: () => void;
}

export const ConceptLibraryView: React.FC<ConceptLibraryViewProps> = ({
  onOpenCopilotWithContext,
  onNavigateToPractice,
}) => {
  const { gamification } = useAuth();
  const [activeTab, setActiveTab] = useState<'books' | 'ai-docs' | 'syllabus'>('books');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Selected items for modal/reader
  const [selectedBook, setSelectedBook] = useState<ConceptBook | null>(null);
  const [selectedChapterIndex, setSelectedChapterIndex] = useState<number>(0);
  const [selectedAIDoc, setSelectedAIDoc] = useState<AIDeepDiveDocument | null>(null);
  const [selectedConcept, setSelectedConcept] = useState<ConceptDetail | null>(null);
  const [syllabusQuizAnswer, setSyllabusQuizAnswer] = useState<number | null>(null);
  const [quizAnswer, setQuizAnswer] = useState<number | null>(null);
  const [quizSubmitted, setQuizSubmitted] = useState<boolean>(false);
  const [bookmarkedItems, setBookmarkedItems] = useState<Record<string, boolean>>({});
  const [loadedSubjects, setLoadedSubjects] = useState<Record<string, SubjectCurriculum>>({});
  const [isLoadingSyllabus, setIsLoadingSyllabus] = useState<boolean>(false);

  // Lazy-load syllabus curriculum per subject only when browsing the syllabus tab
  useEffect(() => {
    if (activeTab !== 'syllabus') return;
    const targetSubject: SubjectId =
      selectedSubject === 'all' ? 'math' : (selectedSubject as SubjectId);
    if (loadedSubjects[targetSubject]) return;

    let cancelled = false;
    setIsLoadingSyllabus(true);
    LearningClient.getSubjectCurriculum(targetSubject)
      .then((subjectData) => {
        if (!cancelled && subjectData) {
          setLoadedSubjects((prev) => ({ ...prev, [subjectData.id]: subjectData }));
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingSyllabus(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, selectedSubject, loadedSubjects]);

  const toggleBookmark = (id: string) => {
    setBookmarkedItems((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const filteredBooks = useMemo(() => {
    return STEM_BOOKS.filter((b) => {
      const matchSubject = selectedSubject === 'all' || b.subject === selectedSubject;
      const matchQuery =
        !searchQuery ||
        b.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.subtitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.chapters.some((c) => c.title.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchSubject && matchQuery;
    });
  }, [selectedSubject, searchQuery]);

  const filteredAIDocs = useMemo(() => {
    return AI_GENERATED_DOCUMENTS.filter((d) => {
      const matchSubject = selectedSubject === 'all' || d.subject === selectedSubject;
      const matchQuery =
        !searchQuery ||
        d.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.abstract.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.category.toLowerCase().includes(searchQuery.toLowerCase());
      return matchSubject && matchQuery;
    });
  }, [selectedSubject, searchQuery]);

  const filteredSyllabusConcepts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const targetList =
      selectedSubject === 'all'
        ? Object.values(loadedSubjects)
        : loadedSubjects[selectedSubject]
        ? [loadedSubjects[selectedSubject]]
        : [];
    return targetList.map((subj) => ({
      subject: subj,
      chapters: subj.chapters
        .map((chapter) => {
          const concepts = chapter.topics.flatMap((topic) =>
            topic.subtopics.flatMap((subtopic) => subtopic.concepts)
          ).filter((concept) => {
            if (!q) return true;
            return (
              concept.title.toLowerCase().includes(q) ||
              concept.summary.toLowerCase().includes(q) ||
              chapter.title.toLowerCase().includes(q)
            );
          });
          return { chapter, concepts };
        })
        .filter((entry) => entry.concepts.length > 0),
    })).filter((entry) => entry.chapters.length > 0);
  }, [loadedSubjects, selectedSubject, searchQuery]);

  const totalCurriculumConcepts = useMemo(
    () => SUBJECT_SUMMARIES.reduce((acc, subj) => acc + subj.conceptCount, 0),
    []
  );

  const activeChapter = selectedBook ? selectedBook.chapters[selectedChapterIndex] : null;

  return (
    <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8 animate-in fade-in duration-200">
      {/* Top Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#191536] dark:bg-[#111114] text-white border-2 border-[#4737C9] dark:border-[#2C2C38] p-6 sm:p-8 lg:p-10 shadow-[0_3px_0_#4737C9] dark:shadow-[0_3px_0_#202028]">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-lg bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] text-xs font-black">
              <Library className="w-3.5 h-3.5" />
              <span>STEM Concept Library & Interactive Textbooks</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black font-display tracking-tight text-white">
              Master Foundational & Advanced Concepts
            </h1>
            <p className="text-sm sm:text-base text-[#E2E0F0] leading-relaxed font-medium tabular-nums">
              Read curated STEM & AP Calculus AB/BC textbooks, explore synthesis guides, and browse {totalCurriculumConcepts} structured curriculum concepts across all 7 disciplines.
            </p>
          </div>

          {/* Quick Stats Card */}
          <div className="bg-[#FFFFFF] dark:bg-[#18181F] p-5 rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex items-center gap-4 shrink-0 shadow-[0_3px_0_#C4B9EE] dark:shadow-[0_3px_0_#202028]">
            <div className="w-12 h-12 rounded-xl bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] flex items-center justify-center font-black">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs text-[#48436E] dark:text-[#B8B8C6] font-bold block">Available Resources</span>
              <span className="text-sm font-black text-[#191536] dark:text-[#FFFFFF] tabular-nums">
                {STEM_BOOKS.length} Textbooks • {AI_GENERATED_DOCUMENTS.length} Guides • {totalCurriculumConcepts} Concepts
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar & Search Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        {/* Tab switchers */}
        <div className="flex flex-wrap p-1 bg-[#ECE8FF] dark:bg-[#18181F] rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] gap-1">
          <button
            onClick={() => {
              setActiveTab('books');
              setSelectedBook(null);
              setSelectedAIDoc(null);
              setSelectedConcept(null);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition-colors flex items-center gap-2 border-2 cursor-pointer ${
              activeTab === 'books'
                ? 'bg-[#FFFFFF] dark:bg-[#111114] text-[#4737C9] dark:text-[#CCFF00] border-[#A99DF5] dark:border-[#2C2C38]'
                : 'border-transparent text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-[#FFFFFF]'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Curated Textbooks</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('ai-docs');
              setSelectedBook(null);
              setSelectedAIDoc(null);
              setSelectedConcept(null);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition-colors flex items-center gap-2 border-2 cursor-pointer ${
              activeTab === 'ai-docs'
                ? 'bg-[#FFFFFF] dark:bg-[#111114] text-[#4737C9] dark:text-[#CCFF00] border-[#A99DF5] dark:border-[#2C2C38]'
                : 'border-transparent text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-[#FFFFFF]'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>AI Concept Synthesis</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('syllabus');
              setSelectedBook(null);
              setSelectedAIDoc(null);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap tabular-nums transition-colors flex items-center gap-2 border-2 cursor-pointer ${
              activeTab === 'syllabus'
                ? 'bg-[#FFFFFF] dark:bg-[#111114] text-[#4737C9] dark:text-[#CCFF00] border-[#A99DF5] dark:border-[#2C2C38]'
                : 'border-transparent text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-[#FFFFFF]'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Curriculum Concepts ({totalCurriculumConcepts})</span>
          </button>
        </div>

        {/* Search Bar & Subject Filter Dropdown */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1 justify-end">
          {/* Subject Filter Dropdown */}
          <div className="relative">
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              aria-label="Filter concepts by subject category"
              className="px-3.5 py-2 text-xs sm:text-sm rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#FFFFFF] dark:bg-[#111114] text-[#191536] dark:text-[#FFFFFF] font-bold focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00] cursor-pointer"
            >
              <option value="all">All Disciplines (7 Subjects)</option>
              <option value="math">Mathematics &amp; AP Calculus</option>
              <option value="cs">Computer Science</option>
              <option value="physics">Physics</option>
              <option value="chemistry">Chemistry</option>
              <option value="biology">Biology</option>
              <option value="data_science">Data Science &amp; AI</option>
              <option value="english">English &amp; Rhetoric</option>
            </select>
          </div>

          {/* Search Bar */}
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5F5A88] dark:text-[#9494A3]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search concepts, AP Calculus, formulas..."
              className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#FFFFFF] dark:bg-[#111114] text-[#191536] dark:text-[#FFFFFF] placeholder-[#5F5A88] dark:placeholder-[#9494A3] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
            />
          </div>
        </div>
      </div>

      {/* Subject Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {[
          { id: 'all', label: 'All Disciplines', icon: Library },
          { id: 'math', label: 'Math & AP Calculus', icon: Calculator },
          { id: 'cs', label: 'Computer Science', icon: Binary },
          { id: 'physics', label: 'Physics', icon: Atom },
          { id: 'chemistry', label: 'Chemistry', icon: FlaskConical },
          { id: 'biology', label: 'Biology', icon: Microscope },
          { id: 'data_science', label: 'Data Science', icon: BarChart3 },
          { id: 'english', label: 'English & Rhetoric', icon: BookMarked },
        ].map((subject) => {
          const Icon = subject.icon;
          const isSelected = selectedSubject === subject.id;
          return (
            <button
              key={subject.id}
              onClick={() => setSelectedSubject(subject.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border-2 transition-colors flex items-center gap-1.5 cursor-pointer ${
                isSelected
                  ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-[#4737C9] dark:border-[#99BF00]'
                  : 'bg-[#FFFFFF] dark:bg-[#111114] text-[#48436E] dark:text-[#B8B8C6] border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{subject.label}</span>
            </button>
          );
        })}
      </div>

      {/* ===================== VIEW 1: TEXTBOOK READER VIEW ===================== */}
      {selectedBook ? (
        <div className="space-y-6 animate-in fade-in">
          {/* Back button & Breadcrumb */}
          <div className="flex items-center justify-between">
            <button
              onClick={() => setSelectedBook(null)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back to Textbook Library</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={() => toggleBookmark(selectedBook.id)}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-indigo-600 transition-colors"
                title="Bookmark textbook"
              >
                <Bookmark
                  className={`w-4 h-4 ${bookmarkedItems[selectedBook.id] ? 'fill-indigo-600 text-indigo-600' : ''}`}
                />
              </button>
              {onOpenCopilotWithContext && (
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<Bot className="w-4 h-4 text-indigo-600" />}
                  onClick={() =>
                    onOpenCopilotWithContext(
                      `Explain the key concept from chapter "${activeChapter?.title}" in "${selectedBook.title}" with intuitive analogies and rigorous derivation.`
                    )
                  }
                >
                  Ask Socratic Copilot
                </Button>
              )}
            </div>
          </div>

          {/* Reader Main Layout: Left TOC vs Right Chapter Content */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Table of Contents */}
            <Card variant="elevated" padding="md" className="lg:col-span-4 space-y-4">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  {selectedBook.subjectLabel}
                </span>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {selectedBook.title}
                </h2>
                <p className="text-xs text-slate-400 mt-1">{selectedBook.author}</p>
              </div>

              <div className="space-y-1">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block px-2 pb-1">
                  Chapters
                </span>
                {selectedBook.chapters.map((ch, idx) => (
                  <button
                    key={ch.id}
                    onClick={() => {
                      setSelectedChapterIndex(idx);
                      setQuizAnswer(null);
                      setQuizSubmitted(false);
                    }}
                    className={`w-full p-2.5 rounded-xl text-left transition-all flex items-start gap-2.5 cursor-pointer ${
                      selectedChapterIndex === idx
                        ? 'bg-indigo-50 dark:bg-[#1E193A] border border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200 font-bold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#18181F]'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-md bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-black flex items-center justify-center shrink-0">
                      {ch.chapterNumber}
                    </span>
                    <div className="flex-1 min-w-0">
                      <span className="text-xs line-clamp-1">{ch.title}</span>
                      <span className="text-[10px] text-slate-400 block">{ch.readingTimeMinutes} min read</span>
                    </div>
                  </button>
                ))}
              </div>
            </Card>

            {/* Right Column: Chapter Content Reader */}
            <div className="lg:col-span-8 space-y-6">
              {activeChapter ? (
                <Card variant="elevated" padding="lg" className="space-y-6">
                  {/* Chapter Header */}
                  <div className="border-b border-slate-100 dark:border-slate-800 pb-4 space-y-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="primary" size="sm">
                        Chapter {activeChapter.chapterNumber}
                      </Badge>
                      <span className="text-xs text-slate-400">
                        Estimated {activeChapter.readingTimeMinutes} mins
                      </span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 font-display">
                      {activeChapter.title}
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-[#18181F] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                      <span className="font-bold text-slate-900 dark:text-slate-100">Overview: </span>
                      {activeChapter.summary}
                    </p>
                  </div>

                  {/* Chapter Sections */}
                  <div className="space-y-6">
                    {activeChapter.sections.map((sec, idx) => (
                      <div key={idx} className="space-y-3">
                        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                          {sec.heading}
                        </h3>
                        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                          {sec.content}
                        </p>

                        {/* LaTeX Formula Highlight Box */}
                        {sec.formula && (
                          <div className="p-4 rounded-2xl bg-slate-900 text-emerald-400 font-mono text-xs sm:text-sm overflow-x-auto shadow-inner border border-slate-800">
                            <code>{sec.formula}</code>
                          </div>
                        )}

                        {/* Key points bullets */}
                        {sec.keyPoints && sec.keyPoints.length > 0 && (
                          <div className="p-3.5 rounded-2xl bg-[#ECE8FF] dark:bg-[#1E193A] border border-indigo-100 dark:border-[#5547B8] space-y-1.5">
                            <span className="text-xs font-bold text-indigo-900 dark:text-indigo-300 flex items-center gap-1.5">
                              <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                              <span>Key Invariants:</span>
                            </span>
                            <ul className="list-disc list-inside text-xs text-slate-700 dark:text-slate-300 space-y-1 pl-1">
                              {sec.keyPoints.map((pt, pIdx) => (
                                <li key={pIdx}>{pt}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Worked Example */}
                  {activeChapter.workedExample && (
                    <div className="p-5 rounded-2xl bg-[#FFF0C7] dark:bg-[#2F2107] border border-amber-200 dark:border-[#996B15] space-y-3">
                      <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-bold text-sm">
                        <Calculator className="w-4 h-4" />
                        <span>Worked Canonical Example:</span>
                      </div>
                      <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {activeChapter.workedExample.problem}
                      </p>
                      <div className="space-y-1.5 pl-2 border-l-2 border-amber-300 dark:border-amber-700">
                        {activeChapter.workedExample.solutionSteps.map((step, sIdx) => (
                          <p key={sIdx} className="text-xs text-slate-700 dark:text-slate-300">
                            {step}
                          </p>
                        ))}
                      </div>
                      <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                        {activeChapter.workedExample.finalAnswer}
                      </div>
                    </div>
                  )}

                  {/* Chapter Checkup Quiz */}
                  {activeChapter.quizCheck && (
                    <div className="p-5 rounded-2xl bg-[#ECE8FF] dark:bg-[#18181F] border border-indigo-200 dark:border-[#5547B8] space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300 font-bold text-sm">
                          <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                          <span>Concept Checkup Quiz (+5 XP)</span>
                        </div>
                        <Badge variant="primary" size="sm">
                          Instant Verification
                        </Badge>
                      </div>

                      <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {activeChapter.quizCheck.question}
                      </p>

                      <div className="space-y-2">
                        {activeChapter.quizCheck.options.map((opt, oIdx) => {
                          const isSelected = quizAnswer === oIdx;
                          const isCorrect = oIdx === activeChapter.quizCheck!.correctIndex;
                          return (
                            <button
                              key={oIdx}
                              onClick={() => {
                                setQuizAnswer(oIdx);
                                setQuizSubmitted(true);
                              }}
                              className={`w-full p-3 rounded-xl text-left text-xs font-medium transition-all flex items-center justify-between cursor-pointer border-2 ${
                                quizSubmitted
                                  ? isCorrect
                                    ? 'bg-emerald-50 dark:bg-[#0D2E23] border-emerald-500 text-emerald-900 dark:text-emerald-200 font-bold'
                                    : isSelected
                                    ? 'bg-rose-50 dark:bg-[#361116] border-rose-500 text-rose-900 dark:text-rose-200 font-bold'
                                    : 'bg-[#EAE5FC] dark:bg-[#18181F] border-[#C8BFEB] dark:border-[#2C2C38] text-[#5F5A88] dark:text-[#9494A3]'
                                  : isSelected
                                  ? 'bg-[#ECE8FF] dark:bg-[#1C1A2E] border-[#6C5CE7] dark:border-[#CCFF00] text-[#191536] dark:text-[#FFFFFF] font-bold'
                                  : 'bg-white dark:bg-[#111114] border-[#C8BFEB] dark:border-[#2C2C38] hover:bg-[#F3F0FF] dark:hover:bg-[#18181F]'
                              }`}
                            >
                              <span>{opt}</span>
                              {quizSubmitted && isCorrect && <Check className="w-4 h-4 text-emerald-600" />}
                            </button>
                          );
                        })}
                      </div>

                      {quizSubmitted && (
                        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          <span className="font-bold text-slate-900 dark:text-slate-100">Explanation: </span>
                          {activeChapter.quizCheck.explanation}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Chapter Footer Navigation */}
                  <div className="pt-4 border-t-2 border-[#C8BFEB] dark:border-[#2C2C38] flex items-center justify-between">
                    <button
                      disabled={selectedChapterIndex === 0}
                      onClick={() => {
                        setSelectedChapterIndex((prev) => Math.max(0, prev - 1));
                        setQuizAnswer(null);
                        setQuizSubmitted(false);
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-bold border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#FFFFFF] dark:bg-[#111114] text-[#191536] dark:text-[#FFFFFF] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] disabled:bg-[#EAE5FC] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#555566] disabled:border-[#C8BFEB] dark:disabled:border-[#2C2C38] disabled:cursor-not-allowed transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Previous Chapter</span>
                    </button>

                    {onNavigateToPractice && (
                      <Button
                        size="sm"
                        variant="xp"
                        leftIcon={<Play className="w-3.5 h-3.5 fill-current" />}
                        onClick={onNavigateToPractice}
                      >
                        Practice Questions
                      </Button>
                    )}

                    <button
                      disabled={selectedChapterIndex >= selectedBook.chapters.length - 1}
                      onClick={() => {
                        setSelectedChapterIndex((prev) =>
                          Math.min(selectedBook.chapters.length - 1, prev + 1)
                        );
                        setQuizAnswer(null);
                        setQuizSubmitted(false);
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-bold border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#FFFFFF] dark:bg-[#111114] text-[#191536] dark:text-[#FFFFFF] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] disabled:bg-[#EAE5FC] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#555566] disabled:border-[#C8BFEB] dark:disabled:border-[#2C2C38] disabled:cursor-not-allowed transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Next Chapter</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </Card>
              ) : null}
            </div>
          </div>
        </div>
      ) : selectedAIDoc ? (
        /* ===================== VIEW 2: AI DEEP-DIVE DOCUMENT VIEWER ===================== */
        <div className="space-y-6 animate-in fade-in">
          {/* Header */}
          <div className="flex items-center justify-between">
            <button
              onClick={() => setSelectedAIDoc(null)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back to AI Concept Guides</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={() => toggleBookmark(selectedAIDoc.id)}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-indigo-600 transition-colors"
                title="Bookmark document"
              >
                <Bookmark
                  className={`w-4 h-4 ${bookmarkedItems[selectedAIDoc.id] ? 'fill-indigo-600 text-indigo-600' : ''}`}
                />
              </button>
              {onOpenCopilotWithContext && (
                <Button
                  size="sm"
                  variant="primary"
                  leftIcon={<Bot className="w-4 h-4" />}
                  onClick={() =>
                    onOpenCopilotWithContext(
                      `Let's explore "${selectedAIDoc.title}". Can you walk me through the hardest edge case step-by-step?`
                    )
                  }
                >
                  Discuss with Copilot
                </Button>
              )}
            </div>
          </div>

          {/* Document Content Card */}
          <Card variant="elevated" padding="lg" className="space-y-6">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-4 space-y-2">
              <div className="flex items-center gap-2">
                <Badge variant="primary" size="sm">
                  <Sparkles className="w-3 h-3 mr-1" />
                  AI Synthesis Document
                </Badge>
                <span className="text-xs text-slate-400">{selectedAIDoc.category}</span>
                <span className="text-xs text-slate-400">• {selectedAIDoc.readTime}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 font-display">
                {selectedAIDoc.title}
              </h1>
              <div className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed bg-[#ECE8FF] dark:bg-[#1E193A] p-4 rounded-2xl border border-indigo-100 dark:border-[#5547B8]">
                <span className="font-bold text-indigo-900 dark:text-indigo-200">Abstract: </span>
                {selectedAIDoc.abstract}
              </div>
            </div>

            {/* Intuition Section */}
            <div className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-amber-500" />
                <span>Conceptual Intuition & Mental Model</span>
              </h2>
              <div className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-[#FFF0C7] dark:bg-[#2F2107] p-4 rounded-2xl border border-amber-100 dark:border-[#996B15]">
                {selectedAIDoc.intuition}
              </div>
            </div>

            {/* Rigor & Mathematical Formulas */}
            <div className="space-y-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Calculator className="w-4 h-4 text-indigo-600" />
                <span>Mathematical Formulations & Governing Equations</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {selectedAIDoc.rigorAndFormulas.map((item, fIdx) => (
                  <div
                    key={fIdx}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-[#18181F] border border-slate-200 dark:border-slate-700 space-y-2"
                  >
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
                      {item.title}
                    </span>
                    <div className="p-3 rounded-2xl bg-[#ECE8FF] dark:bg-slate-900 text-indigo-950 dark:text-emerald-300 border border-[#8C7DF2] dark:border-slate-700 font-semibold text-xs sm:text-sm overflow-x-auto">
                      {cleanLatexToNormalText(item.latexOrEquation)}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {item.explanation}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Step-by-Step Derivation */}
            <div className="space-y-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <ListOrdered className="w-4 h-4 text-indigo-600" />
                <span>Step-by-Step Derivation Roadmap</span>
              </h2>
              <div className="space-y-2">
                {selectedAIDoc.stepByStepDerivation.map((step, sIdx) => (
                  <div
                    key={sIdx}
                    className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-700 dark:text-slate-300 flex items-start gap-2.5"
                  >
                    <span className="w-5 h-5 rounded-md bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 text-xs font-bold flex items-center justify-center shrink-0">
                      {sIdx + 1}
                    </span>
                    <span className="flex-1">{step}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Common Pitfalls & Real World Applications */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-[#FFE0E2] dark:bg-[#361116] border border-rose-200 dark:border-[#8F2833] space-y-2">
                <span className="text-xs font-bold text-rose-800 dark:text-rose-300 block">
                  Common Traps & Conceptual Pitfalls:
                </span>
                <ul className="list-disc list-inside text-xs text-slate-700 dark:text-slate-300 space-y-1">
                  {selectedAIDoc.commonPitfalls.map((pitfall, pIdx) => (
                    <li key={pIdx}>{pitfall}</li>
                  ))}
                </ul>
              </div>

              <div className="p-4 rounded-2xl bg-[#DDF7ED] dark:bg-[#0D2E23] border border-emerald-200 dark:border-[#1E6F54] space-y-2">
                <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 block">
                  Real-World Engineering Application:
                </span>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {selectedAIDoc.realWorldApplication}
                </p>
              </div>
            </div>

            {/* Action Bar */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Recommended Practice: {selectedAIDoc.recommendedPractice}
              </span>
              {onNavigateToPractice && (
                <Button
                  size="sm"
                  variant="xp"
                  leftIcon={<Play className="w-4 h-4 fill-current" />}
                  onClick={onNavigateToPractice}
                >
                  Start Diagnostic Questions
                </Button>
              )}
            </div>
          </Card>
        </div>
      ) : activeTab === 'books' ? (
        /* ===================== LIST 1: TEXTBOOK CATALOG ===================== */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredBooks.map((book) => {
            const Icon = book.icon;
            return (
              <Card
                key={book.id}
                variant="elevated"
                padding="none"
                className="overflow-hidden group hover:border-[#8C7DF2] dark:hover:border-[#5547B8] transition-all flex flex-col justify-between"
              >
                <div>
                  {/* Card Banner */}
                  <div className="p-6 bg-[#191536] dark:bg-[#18181F] text-white space-y-3 relative border-b-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#6C5CE7] dark:bg-[#CCFF00] text-[10px] font-black uppercase tracking-wider text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00]">
                        {book.subjectLabel}
                      </span>
                      <span className="text-[10px] text-[#E2E0F0] font-bold">{book.edition}</span>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                      <h3 className="text-base font-black text-white font-display line-clamp-1">
                        {book.title}
                      </h3>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-5 space-y-3">
                    <p className="text-xs text-[#5F5A88] dark:text-[#9494A3] font-medium">{book.author}</p>
                    <p className="text-xs text-[#48436E] dark:text-[#B8B8C6] line-clamp-3 leading-relaxed">
                      {book.description}
                    </p>

                    <div className="pt-2 flex items-center justify-between text-[11px] text-[#5F5A88] dark:text-[#9494A3] border-t-2 border-[#C8BFEB] dark:border-[#2C2C38] tabular-nums">
                      <span>{book.chapters.length} Interactive Chapters</span>
                      <Badge variant="outline" size="sm">
                        {book.difficulty}
                      </Badge>
                    </div>
                  </div>
                </div>

                {/* Card CTA */}
                <div className="p-4 bg-[#F7F5FF] dark:bg-[#18181F] border-t-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                  <Button
                    variant="primary"
                    size="sm"
                    className="w-full"
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                    onClick={() => {
                      setSelectedBook(book);
                      setSelectedChapterIndex(0);
                    }}
                  >
                    Open Textbook Reader
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        /* ===================== LIST 2: AI CONCEPT SYNTHESIS GUIDES ===================== */
        activeTab === 'ai-docs' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAIDocs.map((doc) => (
            <Card
              key={doc.id}
              variant="elevated"
              padding="lg"
              className="group hover:border-[#8C7DF2] dark:hover:border-[#5547B8] transition-all flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Badge variant="primary" size="sm">
                    <Sparkles className="w-3 h-3 mr-1" />
                    AI Guide
                  </Badge>
                  <span className="text-[11px] text-slate-400 font-medium">{doc.readTime}</span>
                </div>

                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-display group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  {doc.title}
                </h3>

                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                  {doc.abstract}
                </p>

                <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-indigo-700 dark:text-emerald-400 truncate">
                  {cleanLatexToNormalText(doc.rigorAndFormulas[0]?.latexOrEquation || '')}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 font-medium">{doc.category}</span>
                <Button
                  size="sm"
                  variant="outline"
                  rightIcon={<ChevronRight className="w-4 h-4" />}
                  onClick={() => setSelectedAIDoc(doc)}
                >
                  Read Synthesis
                </Button>
              </div>
            </Card>
          ))}
        </div>
        ) : selectedConcept ? (
          /* ===================== VIEW 3A: LIVE CURRICULUM CONCEPT DETAIL ===================== */
          <div className="space-y-5 animate-in fade-in">
            <div className="flex items-center justify-between">
              <button
                onClick={() => {
                  setSelectedConcept(null);
                  setSyllabusQuizAnswer(null);
                }}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Back to Curriculum Concepts</span>
              </button>
              {onNavigateToPractice && (
                <Button
                  size="sm"
                  variant="xp"
                  leftIcon={<Play className="w-3.5 h-3.5 fill-current" />}
                  onClick={onNavigateToPractice}
                >
                  Practice This Subject
                </Button>
              )}
            </div>

            <Card variant="elevated" padding="lg" className="space-y-6">
              <div className="space-y-2 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="primary" size="sm">{selectedConcept.subjectId.toUpperCase()}</Badge>
                  <Badge variant="outline" size="sm">{selectedConcept.difficulty.replace('_', ' ')}</Badge>
                  <span className="text-xs text-slate-400">+{selectedConcept.xpReward} XP • {selectedConcept.estimatedMinutes} min</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 font-display">
                  {selectedConcept.title}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300">{selectedConcept.summary}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#18181F] border border-slate-200 dark:border-slate-700 space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Formal Definition</span>
                  <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    <FormattedMathText text={selectedConcept.formalDefinition} />
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-[#FFF0C7] dark:bg-[#2F2107] border border-amber-200 dark:border-[#996B15] space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">Intuition</span>
                  <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    <FormattedMathText text={selectedConcept.intuitiveExplanation} />
                  </div>
                </div>
              </div>

              {selectedConcept.keyFormulas.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Key Formulas</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {selectedConcept.keyFormulas.map((formula, idx) => (
                      <div key={idx} className="p-3.5 rounded-2xl bg-slate-900 text-emerald-300 space-y-1">
                        <div className="text-[11px] font-bold text-slate-300">{formula.label}</div>
                        <div className="font-mono text-xs sm:text-sm overflow-x-auto">
                          {cleanLatexToNormalText(formula.latex)}
                        </div>
                        <div className="text-[11px] text-slate-400">{cleanLatexToNormalText(formula.explanation)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedConcept.workedExamples.length > 0 && (
                <div className="p-4 rounded-2xl bg-[#DDF7ED] dark:bg-[#0D2E23] border border-emerald-200 dark:border-[#1E6F54] space-y-3">
                  <h3 className="text-sm font-bold text-emerald-800 dark:text-emerald-300">
                    Worked Example: {selectedConcept.workedExamples[0].title}
                  </h3>
                  <div className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
                    <FormattedMathText text={selectedConcept.workedExamples[0].problemStatement} />
                  </div>
                  <div className="space-y-1.5 pl-3 border-l-2 border-emerald-400">
                    {selectedConcept.workedExamples[0].stepByStepSolution.map((step, sIdx) => (
                      <div key={sIdx} className="text-xs text-slate-700 dark:text-slate-300">
                        <FormattedMathText text={step} />
                      </div>
                    ))}
                  </div>
                  <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    Answer: <FormattedMathText text={selectedConcept.workedExamples[0].finalAnswer} />
                  </div>
                </div>
              )}

              {selectedConcept.miniCheckQuestion && (
                <div className="p-4 rounded-2xl bg-[#ECE8FF] dark:bg-[#18181F] border border-indigo-200 dark:border-indigo-800 space-y-3">
                  <div className="text-xs font-bold text-indigo-700 dark:text-indigo-300">Quick Mastery Check</div>
                  <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <FormattedMathText text={selectedConcept.miniCheckQuestion.prompt} />
                  </div>
                  <div className="space-y-2">
                    {selectedConcept.miniCheckQuestion.options.map((opt, oIdx) => {
                      const answered = syllabusQuizAnswer !== null;
                      const isCorrect = oIdx === selectedConcept.miniCheckQuestion!.correctIndex;
                      const isPicked = syllabusQuizAnswer === oIdx;
                      return (
                        <button
                          key={oIdx}
                          onClick={() => setSyllabusQuizAnswer(oIdx)}
                          className={`w-full p-2.5 rounded-xl text-left text-xs border-2 cursor-pointer flex items-center justify-between ${
                            answered
                              ? isCorrect
                                ? 'bg-emerald-50 dark:bg-[#0D2E23] border-emerald-500 font-bold text-emerald-900 dark:text-emerald-200'
                                : isPicked
                                ? 'bg-rose-50 dark:bg-[#361116] border-rose-500 font-bold text-rose-900 dark:text-rose-200'
                                : 'bg-[#EAE5FC] dark:bg-[#18181F] border-[#C8BFEB] dark:border-[#2C2C38] text-[#5F5A88] dark:text-[#9494A3]'
                              : 'bg-white dark:bg-[#111114] border-[#C8BFEB] dark:border-[#2C2C38] hover:bg-[#F3F0FF] dark:hover:bg-[#18181F]'
                          }`}
                        >
                          <FormattedMathText text={opt} />
                          {answered && isCorrect && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                  {syllabusQuizAnswer !== null && (
                    <div className="text-xs text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                      <FormattedMathText text={selectedConcept.miniCheckQuestion.explanation} />
                    </div>
                  )}
                </div>
              )}
            </Card>
          </div>
        ) : (
          /* ===================== VIEW 3B: LIVE CURRICULUM SYLLABUS BROWSER ===================== */
          <div className="space-y-6">
            {isLoadingSyllabus && filteredSyllabusConcepts.length === 0 ? (
              <SubjectCurriculumSkeleton label="Loading subject syllabus concepts..." />
            ) : (
              filteredSyllabusConcepts.map(({ subject, chapters }) => (
              <div key={subject.id} className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-black text-slate-900 dark:text-slate-100 font-display">
                      {subject.name}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{subject.tagline}</p>
                  </div>
                  <Badge variant="primary" size="sm">
                    {chapters.length} Chapters
                  </Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {chapters.map(({ chapter, concepts }) => (
                    <Card key={chapter.id} variant="elevated" padding="md" className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                            Chapter {chapter.sequenceOrder}
                          </span>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {chapter.title}
                          </h3>
                        </div>
                        <Badge variant="outline" size="sm">{concepts.length} concepts</Badge>
                      </div>
                      <div className="space-y-1.5">
                        {concepts.map((concept) => (
                          <button
                            key={concept.id}
                            onClick={() => {
                              setSelectedConcept(concept);
                              setSyllabusQuizAnswer(null);
                            }}
                            className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#18181F] hover:bg-indigo-50 dark:hover:bg-[#1E193A] border border-[#C8BFEB] dark:border-slate-700 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                                {concept.title}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {cleanLatexToNormalText(concept.summary)}
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                          </button>
                        ))}
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
              ))
            )}
          </div>
        )
      )}
    </div>
  );
};
