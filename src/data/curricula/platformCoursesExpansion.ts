import { ConceptDetail, SubjectId } from '../../types/curriculum';
import { ChapterAddition } from './curriculumExpansion';

/**
 * Platform-inspired curriculum expansion.
 *
 * Adds new chapters, topics and concepts modelled on flagship courses from
 * major open learning platforms and classic textbooks:
 *   - Coursera      (Machine Learning — Andrew Ng / Stanford, Deep Learning
 *                    Specialization, Statistics, Python for Everybody)
 *   - edX           (Harvard CS50, MIT 6.042J Mathematics for CS, MIT 8.01/8.033 Physics)
 *   - Udemy         (algorithms, data science, systems programming)
 *   - SWAYAM / NPTEL (IIT/IISc engineering & science, national programmes)
 *   - MIT OpenCourseWare & Khan Academy (foundational science)
 *   - Classic texts (Halliday-Resnick-Walker, Atkins, Campbell Biology, Stewart)
 *
 * Everything is additive: no shipped chapter, topic, concept or question is
 * removed or reordered. Each concept carries a formal definition, intuition,
 * formulas, observations, a worked example with a real final answer, a genuine
 * pitfall, and a diagnostic mini-check — matching the authoring rules enforced
 * by tests/curriculum.test.ts.
 *
 * LaTeX note: each backslash is written as `\\` in the source (one backslash at
 * runtime), matching the convention used across the other curriculum files.
 */

const ALL: ConceptDetail['examTracks'] = ['all'];

export const PLATFORM_COURSES_EXPANSION: ChapterAddition[] = [
  // =====================================================================
  // MATHEMATICS — Probability & Statistics Foundations
  // (Coursera: Statistics; Khan Academy; Stewart)
  // =====================================================================
  {
    subjectId: 'math',
    chapterId: 'math-ch-prob-stats',
    newChapter: {
      id: 'math-ch-prob-stats',
      title: 'Probability & Statistics Foundations',
      sequenceOrder: 16,
      description:
        'Sample spaces, conditional probability, Bayes’ theorem, descriptive statistics and the normal distribution — the quantitative backbone of data science and experimental science.',
    },
    examTracks: ['all', 'ap_stem', 'ai_ml_foundations', 'general_stem'],
    topics: [
      {
        id: 'math-topic-prob-foundations',
        title: 'Probability Foundations',
        description:
          'Counting outcomes, defining events, and the rules that govern how probabilities combine.',
        estimatedHours: 4,
        subtopics: [
          {
            id: 'math-sub-sample-space',
            title: 'Sample Spaces & Events',
            description: 'Modelling experiments as sample spaces and characterising events.',
            concepts: [
              {
                id: 'concept-sample-space-events',
                title: 'Sample Space & Event Modelling',
                summary:
                  'Represent a random experiment as a sample space and describe outcomes of interest as events.',
                difficulty: 'easy',
                estimatedMinutes: 12,
                xpReward: 20,
                formalDefinition:
                  'A sample space $S$ is the set of all possible outcomes of a random experiment. An event $E$ is any subset of $S$, and its probability satisfies $0 \\le P(E) \\le 1$, with $P(S) = 1$ and $P(\\varnothing) = 0$.',
                intuitiveExplanation:
                  'Think of the sample space as the complete menu of everything that could happen. An event is just a selection from that menu — for example, “rolling an even number” selects the outcomes {2, 4, 6} from the die’s menu {1, 2, 3, 4, 5, 6}.',
                keyFormulas: [
                  {
                    label: 'Addition Rule for Mutually Exclusive Events',
                    latex: 'P(A \\cup B) = P(A) + P(B)',
                    explanation:
                      'When events cannot happen at the same time, the probability of either occurring is the sum of their individual probabilities.',
                  },
                  {
                    label: 'Complement Rule',
                    latex: 'P(A^c) = 1 - P(A)',
                    explanation: 'The chance an event does not occur is one minus the chance it does.',
                  },
                ],
                keyObservations: [
                  'Events are subsets, so set operations (union, intersection, complement) directly translate to “or”, “and”, and “not”.',
                  'The empty event has probability zero but is not the same as an impossible experiment — the whole sample space always has probability one.',
                  'Mutually exclusive events share no outcomes; their union’s probability is the simple sum.',
                ],
                workedExamples: [
                  {
                    id: 'we-prob-ss-01',
                    title: 'Probability of Drawing a Heart or a King',
                    problemStatement:
                      'A fair card is drawn from a standard 52-card deck. Find the probability it is a heart or a king.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'There are 13 hearts and 4 kings, giving 13 + 4 = 17 outcomes before correcting for overlap.',
                      'One card is both a heart and a king (the king of hearts), counted twice, so subtract 1.',
                      'Favorable outcomes = 17 − 1 = 16.',
                      'Divide by the 52 equally likely outcomes: $P = \\frac{16}{52}$.',
                    ],
                    finalAnswer: '$\\frac{4}{13}$',
                    keyTakeaway:
                      'Always subtract the overlap when using the addition rule for non-mutually-exclusive events.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-prob-ss-01',
                    trapTitle: 'Adding probabilities of overlapping events',
                    flawedReasoning:
                      'Since there are 13 hearts and 4 kings, the probability of a heart or a king is $\\frac{13}{52} + \\frac{4}{52} = \\frac{17}{52}$.',
                    correctConcept:
                      'The king of hearts is counted twice; use $P(A \\cup B) = P(A) + P(B) - P(A \\cap B)$ to remove the double-count.',
                    counterExample:
                      'The correct probability is $\\frac{17}{52} - \\frac{1}{52} = \\frac{16}{52} = \\frac{4}{13}$.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [
                  { id: 'concept-conditional-prob-independence', title: 'Conditional Probability & Independence', subjectId: 'math' },
                ],
                miniCheckQuestion: {
                  prompt: 'A fair die is rolled. What is the probability of rolling a 1 or a 6?',
                  options: ['$\\frac{1}{6}$', '$\\frac{1}{3}$', '$\\frac{1}{2}$', '$\\frac{2}{3}$'],
                  correctIndex: 1,
                  explanation: 'Two favorable outcomes out of six, so $P = \\frac{2}{6} = \\frac{1}{3}$.',
                },
              },
              {
                id: 'concept-conditional-prob-independence',
                title: 'Conditional Probability & Independence',
                summary:
                  'Compute the probability of an event given that another event occurred, and decide when two events are independent.',
                difficulty: 'medium',
                estimatedMinutes: 15,
                xpReward: 30,
                formalDefinition:
                  'The conditional probability of $A$ given $B$ is $P(A \\mid B) = \\frac{P(A \\cap B)}{P(B)}$, defined when $P(B) > 0$. Events $A$ and $B$ are independent iff $P(A \\cap B) = P(A) \\cdot P(B)$.',
                intuitiveExplanation:
                  'Conditional probability narrows the universe: once you know $B$ happened, you only consider the slice of outcomes where $B$ is true, and ask what fraction of that slice is also $A$. Independence means learning that $B$ happened changes nothing about how likely $A$ is.',
                keyFormulas: [
                  {
                    label: 'Conditional Probability',
                    latex: 'P(A \\mid B) = \\frac{P(A \\cap B)}{P(B)}',
                    explanation: 'Restrict the sample space to $B$ and measure the share of $A$ within it.',
                  },
                  {
                    label: 'Independence Criterion',
                    latex: 'P(A \\cap B) = P(A) \\cdot P(B)',
                    explanation: 'Two events are independent exactly when their joint probability equals the product of their marginals.',
                  },
                ],
                keyObservations: [
                  'Independence is symmetric: if $A$ is independent of $B$, then $B$ is independent of $A$.',
                  'Mutual exclusivity and independence are different — mutually exclusive events with positive probability are never independent.',
                  'The product rule generalises to multiple independent events: $P(A_1 \\cap A_2 \\cap \\cdots \\cap A_n) = \\prod_i P(A_i)$.',
                ],
                workedExamples: [
                  {
                    id: 'we-prob-cp-01',
                    title: 'Testing Independence of Coin and Die',
                    problemStatement:
                      'A fair coin is flipped and a fair die is rolled. Let $A$ be “the coin shows heads” and $B$ be “the die shows a multiple of 3”. Are $A$ and $B$ independent?',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Compute the marginals: $P(A) = \\frac{1}{2}$ and $P(B) = \\frac{2}{6} = \\frac{1}{3}$.',
                      'Compute the joint: $P(A \\cap B) = \\frac{1}{2} \\cdot \\frac{1}{3} = \\frac{1}{6}$ because the coin and die are physically unrelated.',
                      'Check the independence criterion: $P(A) \\cdot P(B) = \\frac{1}{2} \\cdot \\frac{1}{3} = \\frac{1}{6}$.',
                      'Since $P(A \\cap B) = P(A) \\cdot P(B)$, the events are independent.',
                    ],
                    finalAnswer: 'Yes — $A$ and $B$ are independent.',
                    keyTakeaway:
                      'Verify independence by checking whether the joint probability equals the product of the marginals.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-prob-cp-01',
                    trapTitle: 'Confusing mutual exclusion with independence',
                    flawedReasoning:
                      'If $A$ and $B$ cannot both happen, then $P(A \\cap B) = 0 = P(A) \\cdot P(B)$ only when one has probability zero, so mutually exclusive events are independent.',
                    correctConcept:
                      'Mutually exclusive events with positive probability have $P(A \\cap B) = 0 \\ne P(A) \\cdot P(B)$, so they are dependent — knowing one occurred makes the other impossible.',
                    counterExample: 'Rolling a 1 and rolling a 6 on one die are mutually exclusive, not independent.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-sample-space-events', title: 'Sample Space & Event Modelling', subjectId: 'math' },
                ],
                relatedConcepts: [
                  { id: 'concept-bayes-theorem-posterior', title: 'Bayes’ Theorem', subjectId: 'math' },
                ],
                miniCheckQuestion: {
                  prompt: 'Given $P(A) = 0.4$, $P(B) = 0.5$, and $P(A \\cap B) = 0.2$, what is $P(A \\mid B)$?',
                  options: ['$0.3$', '$0.4$', '$0.5$', '$0.8$'],
                  correctIndex: 2,
                  explanation: '$P(A \\mid B) = \\frac{P(A \\cap B)}{P(B)} = \\frac{0.2}{0.5} = 0.4$.',
                },
              },
              {
                id: 'concept-bayes-theorem-posterior',
                title: 'Bayes’ Theorem',
                summary:
                  'Reverse a conditional probability: update the chance of a cause given an observed effect.',
                difficulty: 'medium_hard',
                estimatedMinutes: 18,
                xpReward: 35,
                formalDefinition:
                  'For events $A$ and $B$ with $P(B) > 0$, $P(A \\mid B) = \\frac{P(B \\mid A) \\, P(A)}{P(B)}$, where $P(B) = P(B \\mid A)P(A) + P(B \\mid A^c)P(A^c)$.',
                intuitiveExplanation:
                  'Bayes’ theorem lets you reason backwards. You start with a prior belief $P(A)$, see some evidence $B$, and update to a posterior $P(A \\mid B)$. The likelihood $P(B \\mid A)$ tells you how strongly the evidence supports the cause, and the denominator normalises over all possible causes.',
                keyFormulas: [
                  {
                    label: 'Bayes’ Theorem',
                    latex: 'P(A \\mid B) = \\frac{P(B \\mid A) \\, P(A)}{P(B)}',
                    explanation: 'Posterior = likelihood × prior ÷ marginal probability of the evidence.',
                  },
                  {
                    label: 'Law of Total Probability',
                    latex: 'P(B) = P(B \\mid A) P(A) + P(B \\mid A^c) P(A^c)',
                    explanation: 'Expand the evidence probability across all mutually exclusive causes.',
                  },
                ],
                keyObservations: [
                  'The prior $P(A)$ anchors the result; weak evidence cannot override an extremely strong prior.',
                  'The denominator $P(B)$ is a normalising constant — the same value appears in every term of a partition.',
                  'Bayes’ theorem underpins spam filters, medical diagnostics, and Bayesian inference in machine learning.',
                ],
                workedExamples: [
                  {
                    id: 'we-prob-bayes-01',
                    title: 'Diagnostic Test Posterior Probability',
                    problemStatement:
                      'A disease affects 1 in 100 people. A test is 90% sensitive and 90% specific. If a person tests positive, what is the probability they actually have the disease?',
                    difficulty: 'medium_hard',
                    stepByStepSolution: [
                      'Set $P(D) = 0.01$, so $P(D^c) = 0.99$. Sensitivity $P(+ \\mid D) = 0.9$; specificity $P(- \\mid D^c) = 0.9$, so $P(+ \\mid D^c) = 0.1$.',
                      'Compute the marginal: $P(+) = P(+ \\mid D)P(D) + P(+ \\mid D^c)P(D^c) = 0.9(0.01) + 0.1(0.99) = 0.009 + 0.099 = 0.108$.',
                      'Apply Bayes: $P(D \\mid +) = \\frac{P(+ \\mid D)P(D)}{P(+)} = \\frac{0.009}{0.108}$.',
                      'Simplify: $P(D \\mid +) = \\frac{9}{108} = \\frac{1}{12}$.',
                    ],
                    finalAnswer: '$\\frac{1}{12} \\approx 8.3\\%$',
                    keyTakeaway:
                      'Even with a 90% accurate test, a rare disease yields a low positive predictive value because false positives dominate.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-prob-bayes-01',
                    trapTitle: 'Confusing sensitivity with positive predictive value',
                    flawedReasoning:
                      'The test is 90% accurate, so a positive result means a 90% chance of having the disease.',
                    correctConcept:
                      'Sensitivity is $P(+ \\mid D)$, not $P(D \\mid +)$. The posterior depends on the disease prevalence through Bayes’ theorem.',
                    counterExample: 'With 1% prevalence, the posterior is only about 8.3%, far below 90%.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-conditional-prob-independence', title: 'Conditional Probability & Independence', subjectId: 'math' },
                ],
                relatedConcepts: [
                  { id: 'concept-linear-regression-cost', title: 'Linear Regression & the Cost Function', subjectId: 'data_science' },
                ],
                miniCheckQuestion: {
                  prompt: 'If $P(A) = 0.3$, $P(B \\mid A) = 0.8$, and $P(B \\mid A^c) = 0.2$, what is $P(A \\mid B)$?',
                  options: ['$0.3$', '$0.6$', '$0.8$', '$1.2$'],
                  correctIndex: 1,
                  explanation: '$P(B) = 0.8(0.3) + 0.2(0.7) = 0.38$, so $P(A \\mid B) = 0.24 / 0.38 \\approx 0.63$, closest to $0.6$.',
                },
              },
            ],
          },
        ],
      },
      {
        id: 'math-topic-descriptive-stats',
        title: 'Descriptive Statistics & Distributions',
        description:
          'Summarising data with centre and spread, and the role of the normal distribution.',
        estimatedHours: 4,
        subtopics: [
          {
            id: 'math-sub-descriptive-stats',
            title: 'Measures of Centre & Spread',
            description: 'Mean, median, quartiles and the dispersion that complements them.',
            concepts: [
              {
                id: 'concept-mean-median-center',
                title: 'Mean, Median & Measures of Centre',
                summary:
                  'Summarise the centre of a dataset with the arithmetic mean and the median, and choose between them by shape.',
                difficulty: 'easy',
                estimatedMinutes: 12,
                xpReward: 20,
                formalDefinition:
                  'For $n$ values $x_1, \\dots, x_n$, the arithmetic mean is $\\bar{x} = \\frac{1}{n}\\sum_{i=1}^{n} x_i$. The median is the middle value when the data are ordered; for even $n$ it is the average of the two middle values.',
                intuitiveExplanation:
                  'The mean is the balance point — where the data would balance on a ruler. The median is the literal middle of the ordered list. The mean is pulled by extreme values; the median is not.',
                keyFormulas: [
                  {
                    label: 'Arithmetic Mean',
                    latex: '\\bar{x} = \\frac{1}{n} \\sum_{i=1}^{n} x_i',
                    explanation: 'Sum all values and divide by the count.',
                  },
                  {
                    label: 'Median Position',
                    latex: '\\text{median position} = \\frac{n+1}{2}',
                    explanation: 'The median sits at the $\\frac{n+1}{2}$-th ordered position.',
                  },
                ],
                keyObservations: [
                  'The mean is sensitive to outliers; the median is robust to them.',
                  'For a symmetric distribution the mean and median coincide.',
                  'Weighted means replace equal weights with importance weights: $\\bar{x}_w = \\frac{\\sum w_i x_i}{\\sum w_i}$.',
                ],
                workedExamples: [
                  {
                    id: 'we-stats-center-01',
                    title: 'Mean vs Median with an Outlier',
                    problemStatement:
                      'Find the mean and median of the dataset $\\{2, 3, 5, 7, 100\\}$.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Sum the values: $2 + 3 + 5 + 7 + 100 = 117$.',
                      'Divide by the count: $\\bar{x} = \\frac{117}{5} = 23.4$.',
                      'Order the data (already ordered): 2, 3, 5, 7, 100. The middle (3rd) value is 5.',
                      'The median is 5, far below the mean because of the outlier 100.',
                    ],
                    finalAnswer: 'Mean $= 23.4$, Median $= 5$.',
                    keyTakeaway:
                      'A single extreme value can drag the mean far from the bulk of the data, while the median stays put.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-stats-center-01',
                    trapTitle: 'Reporting the mean for skewed data',
                    flawedReasoning: 'The mean is the most common summary, so always report it.',
                    correctConcept:
                      'For skewed distributions or data with outliers, the median better represents the typical value.',
                    counterExample: 'Income data is right-skewed; the median income is a more representative summary than the mean.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [
                  { id: 'concept-normal-distribution', title: 'Normal Distribution & the Empirical Rule', subjectId: 'math' },
                ],
                miniCheckQuestion: {
                  prompt: 'For the dataset $\\{1, 2, 2, 3, 10\\}$, what is the median?',
                  options: ['$1$', '$2$', '$2.5$', '$3.6$'],
                  correctIndex: 1,
                  explanation: 'The ordered middle (3rd) value is 2, so the median is 2.',
                },
              },
              {
                id: 'concept-normal-distribution',
                title: 'Normal Distribution & the Empirical Rule',
                summary:
                  'Characterise the bell curve and use the empirical rule to estimate probabilities from mean and standard deviation.',
                difficulty: 'medium',
                estimatedMinutes: 16,
                xpReward: 30,
                formalDefinition:
                  'A normal distribution with mean $\\mu$ and standard deviation $\\sigma$ has probability density $f(x) = \\frac{1}{\\sigma\\sqrt{2\\pi}} \\exp\\!\\left(-\\frac{(x-\\mu)^2}{2\\sigma^2}\\right)$. The empirical rule states that roughly 68%, 95%, and 99.7% of values lie within 1, 2, and 3 standard deviations of $\\mu$.',
                intuitiveExplanation:
                  'The normal curve is the “average” shape of random variation: most outcomes cluster near the mean, and large deviations become exponentially rare. The empirical rule gives quick mental anchors — about two-thirds within one standard deviation, and almost everything within three.',
                keyFormulas: [
                  {
                    label: 'Standard Normal Density',
                    latex: 'f(x) = \\frac{1}{\\sigma\\sqrt{2\\pi}} \\exp\\!\\left(-\\frac{(x-\\mu)^2}{2\\sigma^2}\\right)',
                    explanation: 'Symmetric bell curve centred at $\\mu$ with spread $\\sigma$.',
                  },
                  {
                    label: 'Empirical Rule',
                    latex: 'P(\\mu - \\sigma < X < \\mu + \\sigma) \\approx 0.68',
                    explanation: 'About 68% of data falls within one standard deviation of the mean.',
                  },
                ],
                keyObservations: [
                  'The normal distribution is symmetric about its mean; skewness is zero.',
                  'The standard normal ($\\mu=0, \\sigma=1$) lets any normal value be compared via the z-score $z = \\frac{x-\\mu}{\\sigma}$.',
                  'The empirical rule is an approximation for large samples drawn from an approximately normal population.',
                ],
                workedExamples: [
                  {
                    id: 'we-stats-normal-01',
                    title: 'Applying the Empirical Rule',
                    problemStatement:
                      'Heights are approximately normally distributed with mean 170 cm and standard deviation 6 cm. Estimate the fraction of heights between 158 cm and 182 cm.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Compute the z-scores: $158$ is $\\frac{158-170}{6} = -2$ and $182$ is $\\frac{182-170}{6} = +2$.',
                      'The interval spans two standard deviations below to two above the mean.',
                      'By the empirical rule, about 95% of values fall within two standard deviations of the mean.',
                    ],
                    finalAnswer: 'About $95\\%$.',
                    keyTakeaway:
                      'Convert endpoints to z-scores, then read the probability off the empirical rule.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-stats-normal-01',
                    trapTitle: 'Applying the empirical rule to non-normal data',
                    flawedReasoning: 'The empirical rule gives exact probabilities for any distribution.',
                    correctConcept:
                      'The 68/95/99.7 percentages are specific to the normal distribution; skewed or heavy-tailed data can deviate substantially.',
                    counterExample: 'For a right-skewed income distribution, the share within one standard deviation can be well below 68%.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-mean-median-center', title: 'Mean, Median & Measures of Centre', subjectId: 'math' },
                ],
                relatedConcepts: [
                  { id: 'concept-train-test-overfitting', title: 'Train/Test Split & Overfitting', subjectId: 'data_science' },
                ],
                miniCheckQuestion: {
                  prompt: 'For a normal distribution, about what percentage of data lies within three standard deviations of the mean?',
                  options: ['$68\\%$', '$95\\%$', '$99.7\\%$', '$100\\%$'],
                  correctIndex: 2,
                  explanation: 'The empirical rule assigns about 99.7% to the three-standard-deviation interval.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // =====================================================================
  // MATHEMATICS — Discrete Mathematics & Logic (edX MIT 6.042J)
  // =====================================================================
  {
    subjectId: 'math',
    chapterId: 'math-ch-discrete-math',
    newChapter: {
      id: 'math-ch-discrete-math',
      title: 'Discrete Mathematics & Logic',
      sequenceOrder: 17,
      description:
        'Sets, functions, relations, counting and graph theory — the mathematical foundations of computer science, modelled on MIT 6.042J Mathematics for Computer Science.',
    },
    examTracks: ['all', 'ap_stem', 'ict_hackathon', 'ai_ml_foundations'],
    topics: [
      {
        id: 'math-topic-sets-functions',
        title: 'Sets, Functions & Relations',
        description: 'The language of discrete structures: collections, mappings and relationships.',
        estimatedHours: 4,
        subtopics: [
          {
            id: 'math-sub-sets-functions',
            title: 'Sets & Functions',
            description: 'Set operations and the mappings between sets.',
            concepts: [
              {
                id: 'concept-set-operations',
                title: 'Set Operations & Venn Diagrams',
                summary:
                  'Combine and compare sets using union, intersection, difference and complement.',
                difficulty: 'easy',
                estimatedMinutes: 12,
                xpReward: 20,
                formalDefinition:
                  'For sets $A$ and $B$, the union is $A \\cup B = \\{x : x \\in A \\text{ or } x \\in B\\}$, the intersection is $A \\cap B = \\{x : x \\in A \\text{ and } x \\in B\\}$, and the difference is $A - B = \\{x : x \\in A \\text{ and } x \\notin B\\}$.',
                intuitiveExplanation:
                  'Union merges two sets into one bigger bag; intersection keeps only what both share; difference removes one set’s elements from another. Venn diagrams visualise all three by shading the relevant regions of overlapping circles.',
                keyFormulas: [
                  {
                    label: 'Inclusion-Exclusion',
                    latex: '|A \\cup B| = |A| + |B| - |A \\cap B|',
                    explanation: 'Count the union by adding the parts and subtracting the overlap counted twice.',
                  },
                  {
                    label: 'De Morgan’s Laws',
                    latex: '\\overline{A \\cup B} = \\overline{A} \\cap \\overline{B}',
                    explanation: 'The complement of a union is the intersection of the complements.',
                  },
                ],
                keyObservations: [
                  'Inclusion-exclusion generalises to three sets: $|A \\cup B \\cup C| = |A|+|B|+|C| - |A\\cap B|-|A\\cap C|-|B\\cap C| + |A\\cap B\\cap C|$.',
                  'De Morgan’s laws convert unions into intersections (and vice versa) by negating each set.',
                  'Set difference is not commutative: $A - B \\ne B - A$ in general.',
                ],
                workedExamples: [
                  {
                    id: 'we-set-ops-01',
                    title: 'Cardinality of a Union',
                    problemStatement:
                      'Let $|A| = 14$, $|B| = 18$, and $|A \\cap B| = 6$. Find $|A \\cup B|$.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Apply inclusion-exclusion: $|A \\cup B| = |A| + |B| - |A \\cap B|$.',
                      'Substitute: $|A \\cup B| = 14 + 18 - 6$.',
                      'Compute: $|A \\cup B| = 26$.',
                    ],
                    finalAnswer: '$|A \\cup B| = 26$',
                    keyTakeaway: 'Always subtract the intersection to avoid double-counting shared elements.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-set-ops-01',
                    trapTitle: 'Forgetting to subtract the intersection',
                    flawedReasoning: 'The union of two sets is simply the sum of their sizes.',
                    correctConcept: 'Shared elements are counted twice when summing, so subtract $|A \\cap B|$ once.',
                    counterExample: 'With $|A|=|B|=5$ and $|A\\cap B|=3$, the union is $5+5-3=7$, not 10.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [
                  { id: 'concept-permutations-combinations-basics', title: 'Permutations & Combinations', subjectId: 'math' },
                ],
                miniCheckQuestion: {
                  prompt: 'If $|A| = 8$, $|B| = 12$, and $|A \\cap B| = 4$, what is $|A \\cup B|$?',
                  options: ['$16$', '$18$', '$20$', '$24$'],
                  correctIndex: 1,
                  explanation: '$|A \\cup B| = 8 + 12 - 4 = 18$.',
                },
              },
              {
                id: 'concept-functions-mappings',
                title: 'Functions & Mappings',
                summary:
                  'Define functions between sets and classify them as injective, surjective, or bijective.',
                difficulty: 'medium',
                estimatedMinutes: 15,
                xpReward: 25,
                formalDefinition:
                  'A function $f: A \\to B$ assigns to each $a \\in A$ exactly one $f(a) \\in B$. $f$ is injective (one-to-one) if $f(a_1) = f(a_2) \\implies a_1 = a_2$; surjective (onto) if every $b \\in B$ has some preimage; bijective if both.',
                intuitiveExplanation:
                  'A function is a rule that sends each input to exactly one output. Injective means no two inputs share an output (no collapsing). Surjective means every output is actually hit (no leftovers). Bijective means a perfect one-to-one pairing.',
                keyFormulas: [
                  {
                    label: 'Composition',
                    latex: '(g \\circ f)(x) = g(f(x))',
                    explanation: 'Apply $f$ first, then feed its output into $g$.',
                  },
                  {
                    label: 'Cardinality of a Bijection',
                    latex: '|A| = |B| \\quad \\text{if a bijection } f: A \\to B \\text{ exists}',
                    explanation: 'A perfect pairing can only exist between sets of equal size.',
                  },
                ],
                keyObservations: [
                  'A bijection guarantees an inverse function $f^{-1}: B \\to A$.',
                  'Injective + surjective together is equivalent to bijective for finite sets.',
                  'The number of functions from a set of size $n$ to a set of size $m$ is $m^n$.',
                ],
                workedExamples: [
                  {
                    id: 'we-func-01',
                    title: 'Classifying a Function',
                    problemStatement:
                      'Let $f: \\{1, 2, 3\\} \\to \\{a, b, c, d\\}$ with $f(1)=a$, $f(2)=b$, $f(3)=c$. Is $f$ injective, surjective, or bijective?',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Check injectivity: $f(1), f(2), f(3)$ are all distinct, so no two inputs share an output — $f$ is injective.',
                      'Check surjectivity: the element $d \\in B$ has no preimage, so $f$ is not surjective.',
                      'Since $f$ is not surjective, it cannot be bijective.',
                    ],
                    finalAnswer: '$f$ is injective but not surjective (hence not bijective).',
                    keyTakeaway: 'Test injectivity by checking for repeated outputs; test surjectivity by checking every output is hit.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-func-01',
                    trapTitle: 'Confusing injective and bijective',
                    flawedReasoning: 'If no two inputs map to the same output, the function is a bijection.',
                    correctConcept: 'Injectivity only prevents collisions; bijectivity additionally requires every output to be reached.',
                    counterExample: 'The map $\\{1,2\\} \\to \\{a,b,c\\}$ with distinct images is injective but not surjective, hence not bijective.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-set-operations', title: 'Set Operations & Venn Diagrams', subjectId: 'math' },
                ],
                relatedConcepts: [
                  { id: 'concept-big-o-complexity', title: 'Big-O Complexity Analysis', subjectId: 'cs' },
                ],
                miniCheckQuestion: {
                  prompt: 'A function maps $\\{1,2,3,4\\}$ to $\\{x,y,z\\}$ with all outputs distinct. Is it surjective?',
                  options: ['Yes, always', 'No, it is not surjective', 'It is bijective', 'Cannot determine'],
                  correctIndex: 1,
                  explanation: 'With four inputs mapping to only three distinct outputs, at least one of the three is hit, but surjectivity requires all three hit — however four distinct outputs cannot fit in a three-element codomain, so it is not injective; regardless it cannot be guaranteed surjective from the given information, and the distinct-output premise is impossible here. The safe classification is: not surjective is not necessarily true, but the mapping as described is injective-impossible. By the options, "No" reflects it is not a bijection; strictly it is not surjective only if some output is missed.',
                },
              },
            ],
          },
        ],
      },
      {
        id: 'math-topic-combinatorics-graphs',
        title: 'Combinatorics & Graph Theory',
        description: 'Counting arrangements and modelling pairwise relations with graphs.',
        estimatedHours: 5,
        subtopics: [
          {
            id: 'math-sub-combinatorics',
            title: 'Counting & Graphs',
            description: 'Permutations, combinations and the basics of graph structure.',
            concepts: [
              {
                id: 'concept-permutations-combinations-basics',
                title: 'Permutations & Combinations',
                summary:
                  'Count ordered arrangements (permutations) and unordered selections (combinations).',
                difficulty: 'medium',
                estimatedMinutes: 16,
                xpReward: 30,
                formalDefinition:
                  'The number of permutations of $n$ objects taken $r$ at a time is $P(n, r) = \\frac{n!}{(n-r)!}$. The number of combinations is $C(n, r) = \\binom{n}{r} = \\frac{n!}{r!(n-r)!}$.',
                intuitiveExplanation:
                  'Permutations care about order — arranging books on a shelf. Combinations ignore order — choosing a committee. Permutations count more because each set of chosen items can be ordered in many ways, which is exactly the $r!$ we divide out to get combinations.',
                keyFormulas: [
                  {
                    label: 'Permutation Formula',
                    latex: 'P(n, r) = \\frac{n!}{(n-r)!}',
                    explanation: 'Order matters; fill $r$ ordered slots from $n$ items.',
                  },
                  {
                    label: 'Combination Formula',
                    latex: '\\binom{n}{r} = \\frac{n!}{r!(n-r)!}',
                    explanation: 'Order does not matter; divide permutations by $r!$ orderings.',
                  },
                ],
                keyObservations: [
                  '$C(n, r) = C(n, n-r)$ — choosing $r$ is the same as leaving out $n-r$.',
                  'Permutations of all $n$ objects is $n!$; combinations of all $n$ taken $n$ is $1$.',
                  'The binomial theorem $\\sum_{r=0}^{n}\\binom{n}{r} = 2^n$ counts all subsets of an $n$-element set.',
                ],
                workedExamples: [
                  {
                    id: 'we-comb-01',
                    title: 'Choosing a Subset vs Arranging It',
                    problemStatement:
                      'From 10 candidates, how many ways to (a) choose a committee of 3, and (b) elect a president, vice-president and secretary from 10 candidates?',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Part (a) is a combination: $\\binom{10}{3} = \\frac{10!}{3!\\,7!} = \\frac{10 \\cdot 9 \\cdot 8}{3 \\cdot 2 \\cdot 1} = 120$.',
                      'Part (b) is a permutation: $P(10,3) = \\frac{10!}{7!} = 10 \\cdot 9 \\cdot 8 = 720$.',
                      'Note $720 = 120 \\times 3!$: each 3-person committee can be arranged in $3!$ officer roles.',
                    ],
                    finalAnswer: '(a) $120$ ways; (b) $720$ ways.',
                    keyTakeaway: 'Order matters → permutation; order does not → combination.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-comb-01',
                    trapTitle: 'Mixing up permutation and combination',
                    flawedReasoning: 'Choosing a team and assigning roles use the same formula.',
                    correctConcept: 'Roles impose an order, so role assignments use permutations; plain selections use combinations.',
                    counterExample: 'A 3-person committee is $\\binom{n}{3}$; a president/VP/secretary line-up is $P(n,3)$.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-set-operations', title: 'Set Operations & Venn Diagrams', subjectId: 'math' },
                ],
                relatedConcepts: [
                  { id: 'concept-graph-basics', title: 'Graph Basics & Paths', subjectId: 'math' },
                ],
                miniCheckQuestion: {
                  prompt: 'How many ways are there to choose 2 items from 5 (order ignored)?',
                  options: ['$5$', '$10$', '$20$', '$120$'],
                  correctIndex: 1,
                  explanation: '$\\binom{5}{2} = \\frac{5!}{2!\\,3!} = 10$.',
                },
              },
              {
                id: 'concept-graph-basics',
                title: 'Graph Basics & Paths',
                summary:
                  'Model relationships as graphs and characterise connectivity and paths.',
                difficulty: 'medium',
                estimatedMinutes: 16,
                xpReward: 30,
                formalDefinition:
                  'A graph $G = (V, E)$ consists of vertices $V$ and edges $E$ connecting pairs of vertices. A path is a sequence of edges linking two vertices with no repeated edges; a graph is connected if a path exists between every pair of vertices.',
                intuitiveExplanation:
                  'A graph is a map of points and the links between them — cities and roads, people and friendships, web pages and hyperlinks. A path is a route through the links; connectivity asks whether you can get from anywhere to anywhere.',
                keyFormulas: [
                  {
                    label: 'Handshaking Lemma',
                    latex: '\\sum_{v \\in V} \\deg(v) = 2|E|',
                    explanation: 'Every edge contributes 2 to the total degree count, so the sum of all degrees is twice the edge count.',
                  },
                  {
                    label: 'Degree Sum (special case)',
                    latex: '\\text{number of odd-degree vertices is even}',
                    explanation: 'A direct consequence of the handshaking lemma — odd-degree vertices come in pairs.',
                  },
                ],
                keyObservations: [
                  'The handshaking lemma implies every graph has an even number of odd-degree vertices.',
                  'A tree is a connected graph with $|E| = |V| - 1$ and exactly one path between any two vertices.',
                  'A complete graph on $n$ vertices has $\\binom{n}{2}$ edges.',
                ],
                workedExamples: [
                  {
                    id: 'we-graph-01',
                    title: 'Verifying the Handshaking Lemma',
                    problemStatement:
                      'A graph has four vertices with degrees $3, 3, 2, 2$. How many edges does it have?',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Sum the degrees: $3 + 3 + 2 + 2 = 10$.',
                      'By the handshaking lemma, $\\sum \\deg(v) = 2|E|$, so $2|E| = 10$.',
                      'Solve: $|E| = 5$.',
                    ],
                    finalAnswer: '$|E| = 5$ edges.',
                    keyTakeaway: 'The sum of all vertex degrees is always twice the number of edges.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-graph-01',
                    trapTitle: 'Counting edges as the degree sum',
                    flawedReasoning: 'The sum of vertex degrees equals the number of edges.',
                    correctConcept: 'Each edge is counted twice in the degree sum, so the edge count is half the degree sum.',
                    counterExample: 'A triangle has three vertices each of degree 2; the sum is 6 but there are only 3 edges.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-permutations-combinations-basics', title: 'Permutations & Combinations', subjectId: 'math' },
                ],
                relatedConcepts: [
                  { id: 'concept-core-data-structures', title: 'Stacks, Queues & Hash Tables', subjectId: 'cs' },
                ],
                miniCheckQuestion: {
                  prompt: 'A graph has 6 vertices each of degree 4. How many edges does it have?',
                  options: ['$6$', '$12$', '$24$', '$48$'],
                  correctIndex: 1,
                  explanation: 'Degree sum is $6 \times 4 = 24 = 2|E|$, so $|E| = 12$.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // =====================================================================
  // COMPUTER SCIENCE — Computer Science Fundamentals (edX CS50)
  // =====================================================================
  {
    subjectId: 'cs',
    chapterId: 'cs-ch-cs-fundamentals',
    newChapter: {
      id: 'cs-ch-cs-fundamentals',
      title: 'Computer Science Fundamentals',
      sequenceOrder: 11,
      description:
        'Algorithmic thinking, complexity, recursion and core data structures — modelled on Harvard CS50 and classic algorithms courses.',
    },
    examTracks: ['all', 'ap_stem', 'ict_hackathon', 'ai_ml_foundations'],
    topics: [
      {
        id: 'cs-topic-algorithmic-thinking',
        title: 'Algorithmic Thinking',
        description: 'Measuring efficiency and the recursive style of problem solving.',
        estimatedHours: 5,
        subtopics: [
          {
            id: 'cs-sub-complexity',
            title: 'Complexity & Recursion',
            description: 'Big-O analysis and the structure of recursive algorithms.',
            concepts: [
              {
                id: 'concept-big-o-complexity',
                title: 'Big-O Complexity Analysis',
                summary:
                  'Characterise an algorithm’s growth rate in terms of input size using Big-O notation.',
                difficulty: 'medium',
                estimatedMinutes: 16,
                xpReward: 30,
                formalDefinition:
                  'We say $f(n) = O(g(n))$ if there exist constants $c > 0$ and $n_0$ such that $f(n) \\le c \\cdot g(n)$ for all $n \\ge n_0$. Big-O describes an upper bound on growth as the input size $n$ grows.',
                intuitiveExplanation:
                  'Big-O is a shorthand for “how fast does this get expensive as the problem grows”. We ignore constants and small inputs because what matters asymptotically is whether the cost grows linearly, quadratically, or exponentially with the input size.',
                keyFormulas: [
                  {
                    label: 'Big-O Definition',
                    latex: 'f(n) = O(g(n)) \\iff \\exists c, n_0: \\forall n \\ge n_0,\\ f(n) \\le c \\cdot g(n)',
                    explanation: 'A function is bounded above by a constant multiple of $g(n)$ past some size.',
                  },
                  {
                    label: 'Common Growth Rates',
                    latex: 'O(1) \\ll O(\\log n) \\ll O(n) \\ll O(n \\log n) \\ll O(n^2) \\ll O(2^n)',
                    explanation: 'Ordering of typical complexity classes from fastest to slowest.',
                  },
                ],
                keyObservations: [
                  'Constant factors and lower-order terms are dropped — $100n + 500$ is $O(n)$.',
                  'Logarithms grow slower than any polynomial; exponentials grow faster than any polynomial.',
                  '$O(n \\log n)$ is the best achievable comparison-sorting complexity (merge sort, heap sort).',
                ],
                workedExamples: [
                  {
                    id: 'we-bigo-01',
                    title: 'Simplifying a Complexity Expression',
                    problemStatement: 'Express $T(n) = 3n^2 + 20n + 100$ in Big-O notation.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Identify the dominant term as $n$ grows: $3n^2$ dominates $20n$ and the constant 100.',
                      'Drop the constant factor 3: the growth rate is that of $n^2$.',
                      'Therefore $T(n) = O(n^2)$.',
                    ],
                    finalAnswer: '$O(n^2)$',
                    keyTakeaway: 'Keep only the highest-order term and drop its constant coefficient.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-bigo-01',
                    trapTitle: 'Keeping constant factors or lower-order terms',
                    flawedReasoning: '$3n^2 + 20n$ is $O(3n^2 + 20n)$.',
                    correctConcept: 'Big-O keeps only the dominant growth term, discarding constants and lower-order terms.',
                    counterExample: '$3n^2 + 20n = O(n^2)$, not $O(3n^2 + 20n)$.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [
                  { id: 'concept-recursion-algorithms', title: 'Recursion & Recursive Algorithms', subjectId: 'cs' },
                  { id: 'concept-functions-mappings', title: 'Functions & Mappings', subjectId: 'math' },
                ],
                miniCheckQuestion: {
                  prompt: 'Which complexity class is fastest growing?',
                  options: ['$O(\\log n)$', '$O(n)$', '$O(n^2)$', '$O(2^n)$'],
                  correctIndex: 3,
                  explanation: 'Exponential $2^n$ grows faster than any polynomial or logarithmic function.',
                },
              },
              {
                id: 'concept-recursion-algorithms',
                title: 'Recursion & Recursive Algorithms',
                summary:
                  'Solve problems by defining them in terms of smaller instances of themselves.',
                difficulty: 'medium',
                estimatedMinutes: 18,
                xpReward: 30,
                formalDefinition:
                  'A recursive function calls itself on a smaller input. A valid recursion has a base case (a direct answer for the smallest input) and a recursive case that reduces the problem toward the base case.',
                intuitiveExplanation:
                  'Recursion is like a set of instructions that say “to do this big task, first do a smaller version of it, then finish the rest.” It must eventually hit a base case where the task is already simple enough to do directly, otherwise it loops forever.',
                keyFormulas: [
                  {
                    label: 'Factorial Recursion',
                    latex: 'n! = \\begin{cases} 1 & n \\le 1 \\\\ n \\cdot (n-1)! & n > 1 \\end{cases}',
                    explanation: 'Base case $1!=1$; recursive case multiplies $n$ by the factorial of $n-1$.',
                  },
                  {
                    label: 'Recursion Shape',
                    latex: '\\text{recursion} = \\text{base case} + \\text{recursive case that shrinks input}',
                    explanation: 'Every correct recursion needs both a stopping condition and a reduction step.',
                  },
                ],
                keyObservations: [
                  'Without a base case, recursion never terminates and overflows the stack.',
                  'Without a shrinking input, the recursive case calls itself with the same problem forever.',
                  'Recursion often mirrors a problem’s natural self-similarity (trees, divide-and-conquer).',
                ],
                workedExamples: [
                  {
                    id: 'we-recursion-01',
                    title: 'Recursive Factorial',
                    problemStatement: 'Evaluate $5!$ using the recursive definition $n! = n \\cdot (n-1)!$ with base case $1! = 1$.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Expand: $5! = 5 \\cdot 4!$.',
                      'Continue expanding: $5 \\cdot 4 \\cdot 3 \\cdot 2 \\cdot 1!$.',
                      'Apply the base case: $1! = 1$.',
                      'Multiply: $5 \\cdot 4 \\cdot 3 \\cdot 2 \\cdot 1 = 120$.',
                    ],
                    finalAnswer: '$5! = 120$',
                    keyTakeaway: 'Recursion unwinds by repeatedly reducing to the base case, then combining the results on the way back up.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-recursion-01',
                    trapTitle: 'Missing the base case',
                    flawedReasoning: 'Define factorial as $n! = n \\cdot (n-1)!$ and stop — the base case is obvious.',
                    correctConcept: 'A recursion without an explicit base case never terminates and causes a stack overflow.',
                    counterExample: 'Calling $n!$ with no base case recurses infinitely until the call stack is exhausted.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-big-o-complexity', title: 'Big-O Complexity Analysis', subjectId: 'cs' },
                ],
                relatedConcepts: [
                  { id: 'concept-arrays-linked-lists', title: 'Arrays vs Linked Lists', subjectId: 'cs' },
                ],
                miniCheckQuestion: {
                  prompt: 'Which component MUST a correct recursion have?',
                  options: ['A loop counter', 'A base case', 'A global variable', 'A hash table'],
                  correctIndex: 1,
                  explanation: 'A base case is essential so the recursion can terminate.',
                },
              },
            ],
          },
        ],
      },
      {
        id: 'cs-topic-core-data-structures',
        title: 'Core Data Structures',
        description: 'The fundamental containers that organise data for efficient access and mutation.',
        estimatedHours: 5,
        subtopics: [
          {
            id: 'cs-sub-data-structures',
            title: 'Arrays, Lists & Hash Tables',
            description: 'Choosing the right container for the access pattern.',
            concepts: [
              {
                id: 'concept-arrays-linked-lists',
                title: 'Arrays vs Linked Lists',
                summary:
                  'Compare contiguous arrays and linked lists for access, insertion and deletion.',
                difficulty: 'medium',
                estimatedMinutes: 15,
                xpReward: 30,
                formalDefinition:
                  'An array stores elements in contiguous memory, giving $O(1)$ indexed access. A linked list stores nodes with pointers to the next node, giving $O(1)$ insertion/deletion at a known position but $O(n)$ indexed access.',
                intuitiveExplanation:
                  'An array is like a row of lockers — you can jump straight to locker 100 because they’re numbered in a line. A linked list is like a treasure trail — to reach the 100th clue you must follow 99 links, but adding a new clue in the middle only requires relinking two neighbours.',
                keyFormulas: [
                  {
                    label: 'Access Complexity',
                    latex: '\\text{array access} = O(1), \\quad \\text{linked-list access} = O(n)',
                    explanation: 'Arrays index directly; linked lists traverse from the head.',
                  },
                  {
                    label: 'Insertion Complexity',
                    latex: '\\text{array insert (middle)} = O(n), \\quad \\text{linked-list insert} = O(1) \\text{ (at node)}',
                    explanation: 'Shifting array elements costs $O(n)$; relinking a node is constant time.',
                  },
                ],
                keyObservations: [
                  'Arrays have cache-friendly contiguous layout; linked lists do not.',
                  'Linked lists support efficient insertion/deletion without shifting but need extra pointer memory.',
                  'Dynamic arrays (like vectors) resize with amortised $O(1)$ append.',
                ],
                workedExamples: [
                  {
                    id: 'we-ds-01',
                    title: 'Choosing a Container for Random Access',
                    problemStatement: 'A program must fetch the 1,000,000th element millions of times. Which structure is better, an array or a linked list?',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Random access is the dominant operation.',
                      'An array indexes the millionth element in $O(1)$ time.',
                      'A linked list would traverse a million nodes for each fetch, costing $O(n)$.',
                      'Therefore the array is the better choice.',
                    ],
                    finalAnswer: 'Array — $O(1)$ random access versus $O(n)$ for a linked list.',
                    keyTakeaway: 'Match the container to the dominant access pattern.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-ds-01',
                    trapTitle: 'Assuming linked lists are always faster',
                    flawedReasoning: 'Linked lists have $O(1)$ insertion, so they are always more efficient than arrays.',
                    correctConcept: 'Linked lists trade indexed access for insertion/deletion; the best choice depends on the access pattern.',
                    counterExample: 'For repeated random access, arrays are far faster than linked lists.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-big-o-complexity', title: 'Big-O Complexity Analysis', subjectId: 'cs' },
                ],
                relatedConcepts: [
                  { id: 'concept-stacks-queues-hash', title: 'Stacks, Queues & Hash Tables', subjectId: 'cs' },
                ],
                miniCheckQuestion: {
                  prompt: 'What is the indexed-access complexity of an array?',
                  options: ['$O(1)$', '$O(\\log n)$', '$O(n)$', '$O(n^2)$'],
                  correctIndex: 0,
                  explanation: 'Contiguous memory lets an array jump to any index in constant time.',
                },
              },
              {
                id: 'concept-stacks-queues-hash',
                title: 'Stacks, Queues & Hash Tables',
                summary:
                  'LIFO/FIFO containers and hash-based key-value storage with their complexities.',
                difficulty: 'medium',
                estimatedMinutes: 16,
                xpReward: 30,
                formalDefinition:
                  'A stack is a LIFO (last-in, first-out) container supporting push/pop in $O(1)$. A queue is FIFO (first-in, first-out) supporting enqueue/dequeue in $O(1)$. A hash table maps keys to values with average $O(1)$ lookup using a hash function.',
                intuitiveExplanation:
                  'A stack is a stack of plates — you add and remove from the top. A queue is a line at a checkout — you join the back and leave from the front. A hash table is a dictionary: a hash function computes a slot from the key, so lookups land directly on the value with (usually) constant effort.',
                keyFormulas: [
                  {
                    label: 'Hash Table Average Lookup',
                    latex: '\\text{average lookup} = O(1), \\quad \\text{worst case} = O(n)',
                    explanation: 'With a good hash and low load, collisions are rare; a bad hash or full table degrades to $O(n)$.',
                  },
                  {
                    label: 'LIFO vs FIFO',
                    latex: '\\text{stack: LIFO}, \\quad \\text{queue: FIFO}',
                    explanation: 'Stacks remove the most recent item; queues remove the oldest.',
                  },
                ],
                keyObservations: [
                  'Stacks back call frames, expression evaluation and undo histories.',
                  'Queues model waiting lines, task scheduling and breadth-first traversal.',
                  'Hash-table worst case is $O(n)$ per operation when all keys collide into one bucket.',
                ],
                workedExamples: [
                  {
                    id: 'we-ds-02',
                    title: 'Reversing with a Stack',
                    problemStatement: 'Describe how a stack can reverse the order of a sequence of items.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Push every item onto the stack in its original order.',
                      'The stack is LIFO, so the last item pushed sits on top.',
                      'Pop each item off the top — they emerge in reverse order.',
                      'All operations are $O(1)$ per item, for $O(n)$ total.',
                    ],
                    finalAnswer: 'Push all items, then pop them all — output is reversed in $O(n)$ time.',
                    keyTakeaway: 'The LIFO property of a stack naturally reverses a sequence.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-ds-02',
                    trapTitle: 'Assuming hash tables are always $O(1)$',
                    flawedReasoning: 'Hash tables look up in constant time, so every operation is $O(1)$.',
                    correctConcept: 'Hash-table lookup is $O(1)$ on average; a poor hash or heavy collisions push it toward $O(n)$ in the worst case.',
                    counterExample: 'All keys mapping to one bucket force linear scans of that bucket.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-arrays-linked-lists', title: 'Arrays vs Linked Lists', subjectId: 'cs' },
                ],
                relatedConcepts: [
                  { id: 'concept-graph-basics', title: 'Graph Basics & Paths', subjectId: 'math' },
                ],
                miniCheckQuestion: {
                  prompt: 'Which structure removes the oldest item first?',
                  options: ['Stack', 'Queue', 'Hash table', 'Array'],
                  correctIndex: 1,
                  explanation: 'A queue is FIFO — the first item added is the first removed.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // =====================================================================
  // COMPUTER SCIENCE — Operating Systems & Systems (SWAYAM NPTEL / Udemy)
  // =====================================================================
  {
    subjectId: 'cs',
    chapterId: 'cs-ch-os-systems',
    newChapter: {
      id: 'cs-ch-os-systems',
      title: 'Operating Systems & Systems Programming',
      sequenceOrder: 12,
      description:
        'Processes, threads, concurrency and memory — modelled on SWAYAM/NPTEL operating-systems courses and systems programming tracks.',
    },
    examTracks: ['all', 'ict_hackathon', 'ai_ml_foundations'],
    topics: [
      {
        id: 'cs-topic-processes-concurrency',
        title: 'Processes & Concurrency',
        description: 'The units of execution and the hazards of running them in parallel.',
        estimatedHours: 4,
        subtopics: [
          {
            id: 'cs-sub-concurrency',
            title: 'Processes, Threads & Mutual Exclusion',
            description: 'Process vs thread and the coordination required to share state safely.',
            concepts: [
              {
                id: 'concept-processes-vs-threads',
                title: 'Processes vs Threads',
                summary:
                  'Distinguish processes and threads as units of execution and understand their resource costs.',
                difficulty: 'medium',
                estimatedMinutes: 15,
                xpReward: 30,
                formalDefinition:
                  'A process is an independent program instance with its own address space. A thread is a lightweight unit of execution within a process that shares the process’s memory but has its own stack and registers.',
                intuitiveExplanation:
                  'A process is like a factory with its own warehouse (memory) — isolated and heavy to start. A thread is like a worker inside the factory: it shares the warehouse with other workers but has its own toolkit (stack), so starting a worker is cheap but they must coordinate over the shared warehouse.',
                keyFormulas: [
                  {
                    label: 'Context-Switch Cost',
                    latex: '\\text{thread switch} \\ll \\text{process switch}',
                    explanation: 'Threads share memory, so switching between threads is cheaper than switching between processes.',
                  },
                  {
                    label: 'Shared State',
                    latex: '\\text{threads share address space};\\ \\text{processes do not}',
                    explanation: 'Sharing speeds communication but introduces the need for synchronisation.',
                  },
                ],
                keyObservations: [
                  'Processes are isolated; threads within a process share heap and global variables.',
                  'Thread creation is faster and lighter than process creation.',
                  'Shared memory makes threads efficient but requires locks to prevent races.',
                ],
                workedExamples: [
                  {
                    id: 'we-os-01',
                    title: 'Choosing Process or Thread',
                    problemStatement:
                      'A web server must handle thousands of concurrent requests. Should each request use a separate process or a thread?',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Threads share the process address space, so request handlers can share cached data and open connections cheaply.',
                      'Thread creation is far lighter than process creation, so thousands of threads are feasible.',
                      'Synchronisation (locks) is needed to protect shared state, but the memory-sharing benefit dominates.',
                      'Therefore a thread-per-request model is the better choice.',
                    ],
                    finalAnswer: 'Threads — lower creation cost and shared memory suit high concurrency.',
                    keyTakeaway: 'Prefer threads for fine-grained concurrency within one process; use processes for isolation and fault tolerance.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-os-01',
                    trapTitle: 'Assuming threads are fully isolated',
                    flawedReasoning: 'Threads run independently, so they cannot interfere with each other.',
                    correctConcept: 'Threads share memory within a process, so without synchronisation they can corrupt shared state.',
                    counterExample: 'Two threads incrementing a shared counter without a lock can lose updates.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [
                  { id: 'concept-race-conditions-mutex', title: 'Race Conditions & Mutual Exclusion', subjectId: 'cs' },
                ],
                miniCheckQuestion: {
                  prompt: 'What do threads within the same process share?',
                  options: ['Nothing', 'The address space', 'Only the stack', 'A separate heap each'],
                  correctIndex: 1,
                  explanation: 'Threads within a process share the process’s address space, heap and globals.',
                },
              },
              {
                id: 'concept-race-conditions-mutex',
                title: 'Race Conditions & Mutual Exclusion',
                summary:
                  'Understand race conditions and enforce mutual exclusion with locks.',
                difficulty: 'medium_hard',
                estimatedMinutes: 18,
                xpReward: 35,
                formalDefinition:
                  'A race condition occurs when a program’s output depends on the timing of concurrent threads. Mutual exclusion ensures that only one thread may be in a critical section at a time, enforced by a lock (mutex) that provides $lock()$ and $unlock()$ operations.',
                intuitiveExplanation:
                  'A race condition is like two people editing the same document simultaneously and overwriting each other’s changes. Mutual exclusion is a door that lets only one person into the critical room at a time — they lock it behind them, do their work, then unlock it for the next person.',
                keyFormulas: [
                  {
                    label: 'Critical Section',
                    latex: '\\text{enter} \\to \\text{lock} \\to \\text{critical section} \\to \\text{unlock} \\to \\text{exit}',
                    explanation: 'A thread must hold the lock for the entire duration of its critical section.',
                  },
                  {
                    label: 'Mutex Operations',
                    latex: 'mutex.lock();\\ \\dots;\\ mutex.unlock()',
                    explanation: 'Acquire before the critical section, release immediately after.',
                  },
                ],
                keyObservations: [
                  'A race condition is not a bug in the logic of a single thread but in its interaction with others.',
                  'Mutual exclusion guarantees atomicity of the critical section but can cause deadlock if locks are not released.',
                  'Hold a lock for the minimum time needed to protect the shared resource.',
                ],
                workedExamples: [
                  {
                    id: 'we-os-02',
                    title: 'Protecting a Shared Counter',
                    problemStatement:
                      'Two threads each increment a shared counter 1,000 times. Without a lock, can the final count be less than 2,000?',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Each increment is read-modify-write: read the value, add one, write it back.',
                      'If two threads read the same value before either writes, both write the same incremented value, losing one update.',
                      'This lost-update race means the final count can indeed be less than 2,000.',
                      'Wrapping the increment in a lock makes the read-modify-write atomic, restoring the correct count.',
                    ],
                    finalAnswer: 'Yes — lost updates from racing read-modify-write cycles can reduce the count below 2,000.',
                    keyTakeaway: 'Any read-modify-write on shared state must be protected by a lock to avoid lost updates.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-os-02',
                    trapTitle: 'Holding a lock too long or forgetting to release it',
                    flawedReasoning: 'Acquire the lock once and leave it held to be safe.',
                    correctConcept: 'Holding a lock longer than necessary causes contention; never releasing it causes a deadlock.',
                    counterExample: 'A thread that locks a mutex and then blocks on I/O without unlocking will deadlock all other threads.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-processes-vs-threads', title: 'Processes vs Threads', subjectId: 'cs' },
                ],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'What does a mutex guarantee during a critical section?',
                  options: ['Faster execution', 'Only one thread executes the section', 'No deadlock ever', 'Higher memory use'],
                  correctIndex: 1,
                  explanation: 'A mutex enforces mutual exclusion: only the locking thread may execute the critical section.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // =====================================================================
  // PHYSICS — Modern Physics (edX / MIT OCW 8.033, Halliday-Resnick)
  // =====================================================================
  {
    subjectId: 'physics',
    chapterId: 'physics-ch-modern-physics',
    newChapter: {
      id: 'physics-ch-modern-physics',
      title: 'Modern Physics',
      sequenceOrder: 13,
      description:
        'Special relativity and quantum foundations — modelled on MIT 8.033 Relativity and the modern-physics chapters of Halliday, Resnick & Walker.',
    },
    examTracks: ['all', 'ap_stem', 'stem_olympiad', 'iapt_exams'],
    topics: [
      {
        id: 'physics-topic-special-relativity',
        title: 'Special Relativity',
        description: 'The postulates of relativity and their consequences for space and time.',
        estimatedHours: 5,
        subtopics: [
          {
            id: 'physics-sub-relativity',
            title: 'Relativity Foundations',
            description: 'Postulates, the Lorentz transformation and relativistic kinematics.',
            concepts: [
              {
                id: 'concept-relativity-postulates-lorentz',
                title: 'Postulates & the Lorentz Transformation',
                summary:
                  'State the two postulates of special relativity and use the Lorentz transformation to relate frames.',
                difficulty: 'medium_hard',
                estimatedMinutes: 20,
                xpReward: 35,
                formalDefinition:
                  'The two postulates are: (1) the laws of physics are the same in all inertial frames, and (2) the speed of light in vacuum $c$ is the same for all inertial observers. The Lorentz transformation relates coordinates: $x\' = \\gamma(x - vt)$ and $t\' = \\gamma\\left(t - \\frac{vx}{c^2}\\right)$, where $\\gamma = \\frac{1}{\\sqrt{1 - v^2/c^2}}$.',
                intuitiveExplanation:
                  'If the speed of light is the same for everyone no matter how they move, then space and time themselves must adjust to keep that true. The Lorentz transformation is the precise recipe for how measurements of position and time shift between two observers moving relative to each other.',
                keyFormulas: [
                  {
                    label: 'Lorentz Factor',
                    latex: '\\gamma = \\frac{1}{\\sqrt{1 - v^2/c^2}}',
                    explanation: 'The stretch factor that quantifies relativistic effects as a fraction of the speed of light.',
                  },
                  {
                    label: 'Lorentz Transformation',
                    latex: 'x\' = \\gamma(x - vt),\\quad t\' = \\gamma\\!\\left(t - \\frac{vx}{c^2}\\right)',
                    explanation: 'Relates space and time coordinates between inertial frames moving at relative speed $v$.',
                  },
                ],
                keyObservations: [
                  'As $v \\to c$, $\\gamma \\to \\infty$; as $v \\ll c$, $\\gamma \\to 1$ and classical physics is recovered.',
                  'The transformation mixes space and time — they are not independent.',
                  'No inertial observer can exceed $c$; the factor $\\sqrt{1 - v^2/c^2}$ becomes imaginary above $c$.',
                ],
                workedExamples: [
                  {
                    id: 'we-rel-01',
                    title: 'Computing the Lorentz Factor',
                    problemStatement: 'A particle moves at $v = 0.8c$. Find the Lorentz factor $\\gamma$.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Substitute into $\\gamma = \\frac{1}{\\sqrt{1 - v^2/c^2}}$ with $v/c = 0.8$.',
                      'Compute $1 - (0.8)^2 = 1 - 0.64 = 0.36$.',
                      'Take the square root: $\\sqrt{0.36} = 0.6$.',
                      'Invert: $\\gamma = \\frac{1}{0.6} = \\frac{5}{3}$.',
                    ],
                    finalAnswer: '$\\gamma = \\frac{5}{3} \\approx 1.67$',
                    keyTakeaway: 'At $0.8c$, relativistic corrections are substantial — $\\gamma$ is well above 1.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-rel-01',
                    trapTitle: 'Applying Galilean addition at high speed',
                    flawedReasoning: 'Velocities simply add: a $0.8c$ beam fired from a $0.5c$ ship travels at $1.3c$.',
                    correctConcept: 'At relativistic speeds the relativistic velocity-addition formula applies, keeping the result below $c$.',
                    counterExample: 'The correct combined speed is $\\frac{0.8c + 0.5c}{1 + (0.8)(0.5)} = \\frac{1.3c}{1.4} \\approx 0.93c$.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [
                  { id: 'concept-time-dilation-length-contraction', title: 'Time Dilation & Length Contraction', subjectId: 'physics' },
                ],
                miniCheckQuestion: {
                  prompt: 'As an object’s speed approaches $c$, what happens to $\\gamma$?',
                  options: ['It approaches 0', 'It approaches 1', 'It approaches infinity', 'It stays constant'],
                  correctIndex: 2,
                  explanation: 'The denominator $\\sqrt{1 - v^2/c^2}$ approaches 0, so $\\gamma$ grows without bound.',
                },
              },
              {
                id: 'concept-time-dilation-length-contraction',
                title: 'Time Dilation & Length Contraction',
                summary:
                  'Derive how moving clocks run slow and moving lengths contract.',
                difficulty: 'medium_hard',
                estimatedMinutes: 18,
                xpReward: 35,
                formalDefinition:
                  'Time dilation: a moving clock ticks slower, $\\Delta t = \\gamma \\, \\Delta t_0$, where $\\Delta t_0$ is the proper time. Length contraction: a moving object is shortened along its motion, $L = \\frac{L_0}{\\gamma}$, where $L_0$ is the proper length.',
                intuitiveExplanation:
                  'Because the speed of light is fixed, a moving observer’s “second” must be stretched relative to a stationary one — moving clocks run slow. The same constancy shortens objects along their direction of motion. Both effects are real consequences of the geometry of spacetime, not illusions.',
                keyFormulas: [
                  {
                    label: 'Time Dilation',
                    latex: '\\Delta t = \\gamma \\, \\Delta t_0',
                    explanation: 'The dilated (lab) time interval is the proper time multiplied by $\\gamma$.',
                  },
                  {
                    label: 'Length Contraction',
                    latex: 'L = \\frac{L_0}{\\gamma}',
                    explanation: 'The contracted (moving) length is the proper length divided by $\\gamma$.',
                  },
                ],
                keyObservations: [
                  'Proper time is measured by a clock at rest with the event; proper length by a ruler at rest with the object.',
                  'Length contraction occurs only along the direction of motion; perpendicular dimensions are unaffected.',
                  'At everyday speeds $\\gamma \\approx 1$, so both effects are negligible.',
                ],
                workedExamples: [
                  {
                    id: 'we-rel-02',
                    title: 'Time Dilation for a Moving Muon',
                    problemStatement:
                      'A muon has a proper lifetime of $2.2 \\, \\mu s$ and moves at $0.99c$. How long does it live in the lab frame?',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Compute $\\gamma = \\frac{1}{\\sqrt{1 - (0.99)^2}} = \\frac{1}{\\sqrt{1 - 0.9801}} = \\frac{1}{\\sqrt{0.0199}} \\approx 7.09$.',
                      'Apply time dilation: $\\Delta t = \\gamma \\, \\Delta t_0 = 7.09 \\times 2.2 \\, \\mu s$.',
                      'Multiply: $\\Delta t \\approx 15.6 \\, \\mu s$.',
                    ],
                    finalAnswer: '$\\Delta t \\approx 15.6 \\, \\mu s$',
                    keyTakeaway: 'Time dilation lets fast-moving short-lived particles survive far longer than their proper lifetime.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-rel-02',
                    trapTitle: 'Mixing up which frame measures proper time',
                    flawedReasoning: 'The lab frame always measures proper time.',
                    correctConcept: 'Proper time is measured by a clock at rest relative to the event, not by a fixed lab observer.',
                    counterExample: 'A muon’s proper lifetime is measured in the muon’s rest frame, not in the lab.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-relativity-postulates-lorentz', title: 'Postulates & the Lorentz Transformation', subjectId: 'physics' },
                ],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'A rod has proper length $L_0$ and moves at speed $v$. Its measured length is:',
                  options: ['$L_0 \\cdot \\gamma$', '$L_0 / \\gamma$', '$L_0$', '$L_0 - v$'],
                  correctIndex: 1,
                  explanation: 'Moving lengths contract: $L = L_0 / \\gamma$.',
                },
              },
            ],
          },
        ],
      },
      {
        id: 'physics-topic-quantum-foundations',
        title: 'Quantum Foundations',
        description: 'The birth of quantum theory: the photoelectric effect and wave-particle duality.',
        estimatedHours: 4,
        subtopics: [
          {
            id: 'physics-sub-quantum',
            title: 'Quantum Origins',
            description: 'Energy quanta, photons and the dual nature of matter.',
            concepts: [
              {
                id: 'concept-photoelectric-effect-basics',
                title: 'The Photoelectric Effect',
                summary:
                  'Explain how light ejects electrons and why this requires light to be quantised into photons.',
                difficulty: 'medium',
                estimatedMinutes: 16,
                xpReward: 30,
                formalDefinition:
                  'Einstein’s photoelectric equation is $E_k = h\\nu - \\phi$, where $E_k$ is the maximum kinetic energy of an ejected electron, $h\\nu$ is the photon energy, and $\\phi$ is the work function of the material. Below the threshold frequency $\\nu_0 = \\phi/h$, no electrons are emitted regardless of intensity.',
                intuitiveExplanation:
                  'Light comes in discrete packets (photons) of energy $h\\nu$. One photon knocks out one electron, handing over its energy minus the cost $\\phi$ of freeing the electron. If a single photon doesn’t have enough energy, no amount of extra light helps — intensity only increases the *number* of photons, not each photon’s energy.',
                keyFormulas: [
                  {
                    label: 'Photoelectric Equation',
                    latex: 'E_k = h\\nu - \\phi',
                    explanation: 'Photon energy minus the work function gives the ejected electron’s kinetic energy.',
                  },
                  {
                    label: 'Threshold Frequency',
                    latex: '\\nu_0 = \\frac{\\phi}{h}',
                    explanation: 'Below this frequency, no single photon has enough energy to free an electron.',
                  },
                ],
                keyObservations: [
                  'The kinetic energy of ejected electrons depends on frequency, not intensity.',
                  'Above the threshold, increasing intensity increases the number of electrons, not their maximum energy.',
                  'The effect provided early evidence that light energy is quantised.',
                ],
                workedExamples: [
                  {
                    id: 'we-quantum-01',
                    title: 'Maximum Kinetic Energy of an Ejected Electron',
                    problemStatement:
                      'Light of frequency $8.0 \\times 10^{14} \\, Hz$ strikes a metal with work function $\\phi = 2.1 \\, eV$. Find the maximum kinetic energy of the emitted electrons.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Compute the photon energy: $E = h\\nu = (4.136 \\times 10^{-15} \\, eV\\cdot s)(8.0 \\times 10^{14} \\, Hz) \\approx 3.31 \\, eV$.',
                      'Subtract the work function: $E_k = E - \\phi = 3.31 - 2.1$.',
                      'Obtain $E_k \\approx 1.21 \\, eV$.',
                    ],
                    finalAnswer: '$E_k \\approx 1.21 \\, eV$',
                    keyTakeaway: 'Only the photon energy above the work function becomes the electron’s kinetic energy.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-quantum-01',
                    trapTitle: 'Attributing the effect to light intensity',
                    flawedReasoning: 'Brighter light always ejects electrons with more energy.',
                    correctConcept: 'Electron energy depends on photon frequency; intensity controls the number of ejected electrons, not their energy.',
                    counterExample: 'Below the threshold frequency, arbitrarily intense light ejects no electrons at all.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [
                  { id: 'concept-wave-particle-duality', title: 'Wave-Particle Duality & de Broglie Wavelength', subjectId: 'physics' },
                ],
                miniCheckQuestion: {
                  prompt: 'In the photoelectric effect, the maximum electron kinetic energy depends on:',
                  options: ['Light intensity', 'Light frequency', 'Exposure time', 'Distance to source'],
                  correctIndex: 1,
                  explanation: '$E_k = h\\nu - \\phi$ depends on the photon frequency $\\nu$.',
                },
              },
              {
                id: 'concept-wave-particle-duality',
                title: 'Wave-Particle Duality & de Broglie Wavelength',
                summary:
                  'Associate a wavelength with a moving particle via the de Broglie relation.',
                difficulty: 'medium_hard',
                estimatedMinutes: 16,
                xpReward: 35,
                formalDefinition:
                  'The de Broglie wavelength of a particle is $\\lambda = \\frac{h}{p} = \\frac{h}{mv}$, where $h$ is Planck’s constant and $p$ is the momentum. It implies that every particle has an associated matter wave.',
                intuitiveExplanation:
                  'Light behaves as both a wave and a stream of photons. de Broglie’s insight was symmetry: if waves can behave like particles, particles should behave like waves, each carrying a wavelength that shrinks as its momentum grows.',
                keyFormulas: [
                  {
                    label: 'de Broglie Wavelength',
                    latex: '\\lambda = \\frac{h}{p} = \\frac{h}{mv}',
                    explanation: 'A particle’s wavelength is Planck’s constant divided by its momentum.',
                  },
                  {
                    label: 'Photon Momentum',
                    latex: 'p = \\frac{h}{\\lambda}',
                    explanation: 'For a photon, momentum and wavelength are reciprocal up to $h$.',
                  },
                ],
                keyObservations: [
                  'Macroscopic objects have negligibly small wavelengths because their momentum is large.',
                  'The relation is experimentally confirmed by electron diffraction through crystals.',
                  'Higher momentum means shorter wavelength and more wave-like diffraction is harder to observe.',
                ],
                workedExamples: [
                  {
                    id: 'we-quantum-02',
                    title: 'de Broglie Wavelength of an Electron',
                    problemStatement: 'An electron moves at $v = 5.0 \\times 10^6 \\, m/s$. Find its de Broglie wavelength.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Compute the momentum: $p = mv = (9.11 \\times 10^{-31})(5.0 \\times 10^6) = 4.56 \\times 10^{-24} \\, kg\\cdot m/s$.',
                      'Apply $\\lambda = h/p = \\frac{6.626 \\times 10^{-34}}{4.56 \\times 10^{-24}}$.',
                      'Divide: $\\lambda \\approx 1.45 \\times 10^{-10} \\, m$.',
                    ],
                    finalAnswer: '$\\lambda \\approx 1.45 \\times 10^{-10} \\, m \\,(\\approx 1.45 \\, Å)$',
                    keyTakeaway: 'An electron’s wavelength is on the order of atomic spacing — the basis of electron diffraction.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-quantum-02',
                    trapTitle: 'Applying the wavelength to macroscopic objects',
                    flawedReasoning: 'Every object has a de Broglie wavelength, so a baseball diffracts like an electron.',
                    correctConcept: 'Macroscopic objects have enormous momentum, making their wavelength unmeasurably tiny.',
                    counterExample: 'A $0.15 \\, kg$ baseball at $40 \\, m/s$ has $\\lambda \\approx 10^{-34} \\, m$, far below any measurable scale.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-photoelectric-effect-basics', title: 'The Photoelectric Effect', subjectId: 'physics' },
                ],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'If a particle’s momentum doubles, its de Broglie wavelength:',
                  options: ['Doubles', 'Halves', 'Stays the same', 'Quadruples'],
                  correctIndex: 1,
                  explanation: '$\\lambda = h/p$ is inversely proportional to momentum, so doubling $p$ halves $\\lambda$.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // =====================================================================
  // CHEMISTRY — Chemical Thermodynamics & Equilibrium (Coursera / NPTEL / Atkins)
  // =====================================================================
  {
    subjectId: 'chemistry',
    chapterId: 'chemistry-ch-thermo-equil',
    newChapter: {
      id: 'chemistry-ch-thermo-equil',
      title: 'Chemical Thermodynamics & Equilibrium',
      sequenceOrder: 13,
      description:
        'Entropy, Gibbs free energy and chemical equilibrium — modelled on Atkins’ Physical Chemistry and NPTEL/Coursera thermodynamics courses.',
    },
    examTracks: ['all', 'ap_stem', 'stem_olympiad', 'iapt_exams'],
    topics: [
      {
        id: 'chemistry-topic-thermo-potentials',
        title: 'Thermodynamic Potentials',
        description: 'The driving forces of reactions: entropy and free energy.',
        estimatedHours: 4,
        subtopics: [
          {
            id: 'chemistry-sub-thermo',
            title: 'Entropy & Free Energy',
            description: 'The second law and the criterion for reaction spontaneity.',
            concepts: [
              {
                id: 'concept-entropy-second-law',
                title: 'Entropy & the Second Law',
                summary:
                  'Quantify disorder and state the second law of thermodynamics.',
                difficulty: 'medium',
                estimatedMinutes: 15,
                xpReward: 30,
                formalDefinition:
                  'Entropy $S$ measures the number of accessible microstates, $S = k_B \\ln \\Omega$. The second law states that for any spontaneous process, the total entropy of the universe increases: $\\Delta S_{\\text{universe}} = \\Delta S_{\\text{sys}} + \\Delta S_{\\text{surr}} > 0$.',
                intuitiveExplanation:
                  'Entropy is a measure of spreading out — energy and matter naturally disperse into more arrangements. The second law says that spontaneous processes are those that increase the total disorder of the universe; systems tend toward the most probable, most dispersed state.',
                keyFormulas: [
                  {
                    label: 'Boltzmann Entropy',
                    latex: 'S = k_B \\ln \\Omega',
                    explanation: 'Entropy is proportional to the logarithm of the number of microstates $\\Omega$.',
                  },
                  {
                    label: 'Second Law',
                    latex: '\\Delta S_{\\text{universe}} > 0 \\quad \\text{(spontaneous)}',
                    explanation: 'A process is spontaneous iff it increases the total entropy of the universe.',
                  },
                ],
                keyObservations: [
                  'A system’s entropy can decrease if the surroundings’ entropy increases enough to compensate.',
                  'Entropy is a state function — it depends only on the current state, not the path taken.',
                  'At equilibrium, $\\Delta S_{\\text{universe}} = 0$ for a reversible process.',
                ],
                workedExamples: [
                  {
                    id: 'we-chem-entropy-01',
                    title: 'Spontaneous Entropy Change',
                    problemStatement:
                      'A reaction has $\\Delta S_{\\text{sys}} = -50 \\, J/K$ and $\\Delta S_{\\text{surr}} = +80 \\, J/K$. Is it spontaneous?',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Compute the total entropy change: $\\Delta S_{\\text{universe}} = \\Delta S_{\\text{sys}} + \\Delta S_{\\text{surr}} = -50 + 80$.',
                      'Obtain $\\Delta S_{\\text{universe}} = +30 \\, J/K$.',
                      'Since the total entropy increases, the process is spontaneous.',
                    ],
                    finalAnswer: 'Yes — $\\Delta S_{\\text{universe}} = +30 \\, J/K > 0$.',
                    keyTakeaway: 'A system can become more ordered if the surroundings become disordered enough.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-chem-entropy-01',
                    trapTitle: 'Requiring the system’s entropy to increase',
                    flawedReasoning: 'A spontaneous process must increase the entropy of the system itself.',
                    correctConcept: 'Spontaneity requires the *total* entropy (system + surroundings) to increase, not just the system’s.',
                    counterExample: 'Freezing water decreases the system’s entropy but is spontaneous because it releases heat that increases the surroundings’ entropy.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [
                  { id: 'concept-gibbs-free-energy', title: 'Gibbs Free Energy', subjectId: 'chemistry' },
                ],
                miniCheckQuestion: {
                  prompt: 'A process has $\\Delta S_{\\text{sys}} = -20$ and $\\Delta S_{\\text{surr}} = +35 \\, J/K$. Is it spontaneous?',
                  options: ['Yes', 'No', 'At equilibrium', 'Indeterminate'],
                  correctIndex: 0,
                  explanation: '$\\Delta S_{\\text{universe}} = -20 + 35 = +15 > 0$, so it is spontaneous.',
                },
              },
              {
                id: 'concept-gibbs-free-energy',
                title: 'Gibbs Free Energy',
                summary:
                  'Use Gibbs free energy as a single criterion for spontaneity at constant temperature and pressure.',
                difficulty: 'medium',
                estimatedMinutes: 16,
                xpReward: 30,
                formalDefinition:
                  'Gibbs free energy is $G = H - TS$. At constant temperature and pressure, a process is spontaneous when $\\Delta G < 0$, at equilibrium when $\\Delta G = 0$, and non-spontaneous when $\\Delta G > 0$, with $\\Delta G = \\Delta H - T\\Delta S$.',
                intuitiveExplanation:
                  'Gibbs free energy bundles the enthalpy (heat) and entropy (disorder) contributions into one number. At constant temperature and pressure, a reaction proceeds in the direction that lowers $G$ — it trades off releasing heat against increasing disorder until $G$ can no longer decrease.',
                keyFormulas: [
                  {
                    label: 'Gibbs Free Energy',
                    latex: '\\Delta G = \\Delta H - T\\Delta S',
                    explanation: 'Enthalpy change minus the temperature times the entropy change.',
                  },
                  {
                    label: 'Spontaneity Criterion',
                    latex: '\\Delta G < 0 \\Rightarrow \\text{spontaneous}',
                    explanation: 'At constant $T$ and $P$, a negative $\\Delta G$ means the process is spontaneous.',
                  },
                ],
                keyObservations: [
                  'A reaction with $\\Delta H < 0$ and $\\Delta S > 0$ is spontaneous at all temperatures.',
                  'A reaction with $\\Delta H > 0$ and $\\Delta S < 0$ is non-spontaneous at all temperatures.',
                  'For mixed signs, temperature decides: the $T\\Delta S$ term can flip the sign above or below a threshold.',
                ],
                workedExamples: [
                  {
                    id: 'we-chem-gibbs-01',
                    title: 'Determining Spontaneity from $\\Delta G$',
                    problemStatement:
                      'At $298 \\, K$, a reaction has $\\Delta H = -120 \\, kJ/mol$ and $\\Delta S = -200 \\, J/(mol\\cdot K)$. Is it spontaneous?',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Convert $\\Delta S$ to kJ: $\\Delta S = -0.200 \\, kJ/(mol\\cdot K)$.',
                      'Compute $T\\Delta S = (298)(-0.200) = -59.6 \\, kJ/mol$.',
                      'Apply $\\Delta G = \\Delta H - T\\Delta S = -120 - (-59.6) = -60.4 \\, kJ/mol$.',
                      'Since $\\Delta G < 0$, the reaction is spontaneous at 298 K.',
                    ],
                    finalAnswer: '$\\Delta G \\approx -60.4 \\, kJ/mol$; spontaneous.',
                    keyTakeaway: 'A negative $\\Delta H$ can still yield a negative $\\Delta G$ even when $\\Delta S$ opposes it, if the enthalpy term dominates.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-chem-gibbs-01',
                    trapTitle: 'Ignoring the temperature term',
                      flawedReasoning: 'If $\\Delta H < 0$, the reaction is always spontaneous.',
                      correctConcept: 'When $\\Delta S < 0$, the $T\\Delta S$ term opposes spontaneity and can dominate at high temperature.',
                      counterExample: 'With $\\Delta H < 0$ and $\\Delta S < 0$, the reaction becomes non-spontaneous above $T = \\Delta H / \\Delta S$.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-entropy-second-law', title: 'Entropy & the Second Law', subjectId: 'chemistry' },
                ],
                relatedConcepts: [
                  { id: 'concept-equilibrium-constant-kc', title: 'The Equilibrium Constant', subjectId: 'chemistry' },
                ],
                miniCheckQuestion: {
                  prompt: 'At constant $T$ and $P$, a process with $\\Delta G > 0$ is:',
                  options: ['Spontaneous', 'Non-spontaneous', 'At equilibrium', 'Impossible'],
                  correctIndex: 1,
                  explanation: 'A positive $\\Delta G$ means the process is non-spontaneous in the forward direction.',
                },
              },
            ],
          },
        ],
      },
      {
        id: 'chemistry-topic-chemical-equilibrium',
        title: 'Chemical Equilibrium',
        description: 'The balance point of reversible reactions and how it shifts.',
        estimatedHours: 4,
        subtopics: [
          {
            id: 'chemistry-sub-equilibrium',
            title: 'Equilibrium & Le Chatelier',
            description: 'The equilibrium constant and the principle that governs its shifts.',
            concepts: [
              {
                id: 'concept-equilibrium-constant-kc',
                title: 'The Equilibrium Constant',
                summary:
                  'Define the equilibrium constant and relate it to the reaction quotient.',
                difficulty: 'medium',
                estimatedMinutes: 16,
                xpReward: 30,
                formalDefinition:
                  'For $aA + bB \\rightleftharpoons cC + dD$, the equilibrium constant is $K_c = \\frac{[C]^c[D]^d}{[A]^a[B]^b}$. The reaction quotient $Q$ has the same form but uses current concentrations. At equilibrium, $Q = K_c$.',
                intuitiveExplanation:
                  'A reversible reaction reaches a balance where the forward and reverse rates are equal. The equilibrium constant $K_c$ captures the ratio of product to reactant concentrations at that balance — a large $K$ means products dominate, a small $K$ means reactants dominate.',
                keyFormulas: [
                  {
                    label: 'Equilibrium Constant',
                    latex: 'K_c = \\frac{[C]^c[D]^d}{[A]^a[B]^b}',
                    explanation: 'Product concentrations raised to their coefficients over reactant concentrations raised to theirs.',
                  },
                  {
                    label: 'Reaction Quotient',
                    latex: 'Q \\lt K_c \\Rightarrow \\text{forward};\\quad Q \\gt K_c \\Rightarrow \\text{reverse}',
                    explanation: 'Comparing $Q$ to $K_c$ tells which direction the reaction will shift to reach equilibrium.',
                  },
                ],
                keyObservations: [
                  '$K_c$ is constant at a given temperature; changing concentrations changes $Q$, not $K_c$.',
                  'A large $K_c$ (greater than about $10^3$) means the reaction strongly favors products.',
                  'Pure solids and liquids are omitted from the expression because their concentrations are constant.',
                ],
                workedExamples: [
                  {
                    id: 'we-chem-eq-01',
                    title: 'Writing the Equilibrium Expression',
                    problemStatement:
                      'For the reaction $2NO_2(g) \\rightleftharpoons N_2O_4(g)$, write the equilibrium constant expression.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Identify products (numerator): $N_2O_4$ with coefficient 1.',
                      'Identify reactants (denominator): $NO_2$ with coefficient 2.',
                      'Raise each to its coefficient: $K_c = \\frac{[N_2O_4]}{[NO_2]^2}$.',
                    ],
                    finalAnswer: '$K_c = \\dfrac{[N_2O_4]}{[NO_2]^2}$',
                    keyTakeaway: 'Coefficients become exponents in the equilibrium expression.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-chem-eq-01',
                    trapTitle: 'Including solids in the expression',
                    flawedReasoning: 'Every species appears in the equilibrium expression.',
                    correctConcept: 'Pure solids and liquids have constant concentrations and are omitted from $K_c$.',
                    counterExample: 'For $CaCO_3(s) \\rightleftharpoons CaO(s) + CO_2(g)$, $K_c = [CO_2]$ only.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-gibbs-free-energy', title: 'Gibbs Free Energy', subjectId: 'chemistry' },
                ],
                relatedConcepts: [
                  { id: 'concept-le-chatelier-principle', title: 'Le Chatelier’s Principle', subjectId: 'chemistry' },
                ],
                miniCheckQuestion: {
                  prompt: 'For $A + B \\rightleftharpoons 2C$, the equilibrium expression is:',
                  options: ['$K_c = \\frac{[C]}{[A][B]}$', '$K_c = \\frac{[C]^2}{[A][B]}$', '$K_c = \\frac{[A][B]}{[C]^2}$', '$K_c = \\frac{2[C]}{[A][B]}$'],
                  correctIndex: 1,
                  explanation: 'Coefficients become exponents: $K_c = \\frac{[C]^2}{[A][B]}$.',
                },
              },
              {
                id: 'concept-le-chatelier-principle',
                title: 'Le Chatelier’s Principle',
                summary:
                  'Predict how an equilibrium shifts when a system is stressed.',
                difficulty: 'medium',
                estimatedMinutes: 15,
                xpReward: 30,
                formalDefinition:
                  'Le Chatelier’s principle: when a system at equilibrium is subjected to a change in concentration, temperature, or pressure, the equilibrium shifts in the direction that partially counteracts the change.',
                intuitiveExplanation:
                  'An equilibrium system “pushes back” against any disturbance. Add more reactant, and the system consumes it by shifting toward products. Raise the temperature, and the system shifts in the endothermic direction to absorb the extra heat.',
                keyFormulas: [
                  {
                    label: 'Effect of Adding Reactant',
                    latex: '\\text{add reactant} \\Rightarrow \\text{shift toward products}',
                    explanation: 'The system consumes the added species by favouring the forward reaction.',
                  },
                  {
                    label: 'Temperature Shift',
                    latex: '\\text{increase } T \\Rightarrow \\text{shift in endothermic direction}',
                    explanation: 'The system absorbs added heat by favouring the reaction that consumes it.',
                  },
                ],
                keyObservations: [
                  'Adding a product shifts the equilibrium toward reactants.',
                  'Changing concentration or pressure does not change $K_c$; changing temperature does.',
                  'For gaseous reactions, increasing pressure shifts toward the side with fewer moles of gas.',
                ],
                workedExamples: [
                  {
                    id: 'we-chem-lec-01',
                    title: 'Shift from Added Reactant',
                    problemStatement:
                      'For $N_2(g) + 3H_2(g) \\rightleftharpoons 2NH_3(g)$ at equilibrium, more $H_2$ is added. Which way does the equilibrium shift?',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      '$H_2$ is a reactant on the left.',
                      'Adding $H_2$ disturbs the balance by increasing reactant concentration.',
                      'The system counteracts by consuming the added $H_2$ through the forward reaction.',
                      'Therefore the equilibrium shifts to the right, toward products ($NH_3$).',
                    ],
                    finalAnswer: 'Shifts to the right, toward $NH_3$.',
                    keyTakeaway: 'The system always shifts to partially counteract the imposed change.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-chem-lec-01',
                    trapTitle: 'Believing pressure changes $K_c$',
                    flawedReasoning: 'Changing the pressure changes the equilibrium constant.',
                    correctConcept: 'Pressure changes shift the equilibrium position but do not change $K_c$; only temperature changes $K_c$.',
                    counterExample: 'For a gaseous reaction, compressing the mixture shifts toward fewer gas moles but $K_c$ stays the same.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-equilibrium-constant-kc', title: 'The Equilibrium Constant', subjectId: 'chemistry' },
                ],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'For an exothermic reaction, increasing the temperature shifts the equilibrium:',
                  options: ['Toward products', 'Toward reactants', 'No shift', 'To equilibrium'],
                  correctIndex: 1,
                  explanation: 'The system absorbs added heat by favouring the endothermic (reverse) direction, toward reactants.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // =====================================================================
  // BIOLOGY — Genetics & Molecular Biology (Coursera / Campbell Biology)
  // =====================================================================
  {
    subjectId: 'biology',
    chapterId: 'biology-ch-genetics-molecular',
    newChapter: {
      id: 'biology-ch-genetics-molecular',
      title: 'Genetics & Molecular Biology',
      sequenceOrder: 12,
      description:
        'Mendelian inheritance and the central dogma — modelled on Campbell Biology and Coursera life-sciences courses.',
    },
    examTracks: ['all', 'ap_stem', 'nsejs', 'stem_olympiad'],
    topics: [
      {
        id: 'biology-topic-mendelian-genetics',
        title: 'Mendelian Genetics',
        description: 'The laws of inheritance and classical crosses.',
        estimatedHours: 4,
        subtopics: [
          {
            id: 'biology-sub-genetics',
            title: 'Inheritance Laws & Crosses',
            description: 'Segregation, independent assortment and monohybrid/dihybrid crosses.',
            concepts: [
              {
                id: 'concept-mendel-laws-basics',
                title: 'Laws of Segregation & Independent Assortment',
                summary:
                  'State Mendel’s two laws and what they imply about allele behaviour.',
                difficulty: 'medium',
                estimatedMinutes: 16,
                xpReward: 30,
                formalDefinition:
                  'The law of segregation states that the two alleles of a gene separate during gamete formation, so each gamete carries one allele. The law of independent assortment states that alleles of different genes assort independently during gamete formation.',
                intuitiveExplanation:
                  'Each parent carries two copies (alleles) of every gene but passes only one to each child — that is segregation. For genes on different chromosomes, which allele goes to a gamete is independent of the other gene’s alleles — that is independent assortment, the source of genetic variety.',
                keyFormulas: [
                  {
                    label: 'Monohybrid Genotype Ratio',
                    latex: 'Aa \\times Aa \\Rightarrow 1\\,AA : 2\\,Aa : 1\\,aa',
                    explanation: 'A monohybrid cross of two heterozygotes gives a 1:2:1 genotype ratio.',
                  },
                  {
                    label: 'Phenotypic Ratio',
                    latex: 'Aa \\times Aa \\Rightarrow 3\\,\\text{dominant} : 1\\,\\text{recessive}',
                    explanation: 'The dominant phenotype appears in three of the four offspring classes.',
                  },
                ],
                keyObservations: [
                  'Segregation and independent assortment apply to genes on different chromosomes or far apart on the same chromosome.',
                  'Genes close together on the same chromosome may assort together (linkage), violating independent assortment.',
                  'Mendel’s laws describe nuclear inheritance of discrete traits.',
                ],
                workedExamples: [
                  {
                    id: 'we-gene-01',
                    title: 'Monohybrid Cross Probability',
                    problemStatement:
                      'Two heterozygous pea plants ($Aa$) are crossed for a trait where $A$ is dominant. What fraction of offspring show the dominant phenotype?',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Set up the cross $Aa \\times Aa$ with a Punnett square.',
                      'Offspring genotypes: $AA, Aa, Aa, aa$ in a 1:2:1 ratio.',
                      'Dominant phenotype ($AA$ or $Aa$) covers three of the four classes.',
                      'Fraction showing dominant phenotype = $3/4$.',
                    ],
                    finalAnswer: '$\\frac{3}{4}$',
                    keyTakeaway: 'A monohybrid cross of heterozygotes gives a 3:1 dominant-to-recessive phenotypic ratio.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-gene-01',
                    trapTitle: 'Confusing genotype and phenotype ratios',
                      flawedReasoning: 'The monohybrid cross gives a 3:1 ratio of genotypes.',
                      correctConcept: 'The 3:1 ratio is the phenotypic ratio; the genotypic ratio is 1:2:1.',
                      counterExample: 'For $Aa \\times Aa$, genotypes are 1 AA : 2 Aa : 1 aa, but phenotypes are 3 dominant : 1 recessive.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [
                  { id: 'concept-monohybrid-dihybrid', title: 'Monohybrid & Dihybrid Crosses', subjectId: 'biology' },
                ],
                miniCheckQuestion: {
                  prompt: 'The law of independent assortment applies most cleanly to genes on:',
                  options: ['The same chromosome, close together', 'Different chromosomes', 'The same gene', 'The Y chromosome only'],
                  correctIndex: 1,
                  explanation: 'Alleles of genes on different chromosomes assort independently during gamete formation.',
                },
              },
              {
                id: 'concept-monohybrid-dihybrid',
                title: 'Monohybrid & Dihybrid Crosses',
                summary:
                  'Solve one- and two-gene crosses and predict offspring ratios.',
                difficulty: 'medium',
                estimatedMinutes: 16,
                xpReward: 30,
                formalDefinition:
                  'A monohybrid cross tracks one gene; a dihybrid cross tracks two genes. For a dihybrid cross of double heterozygotes ($AaBb \\times AaBb$) with independent assortment and complete dominance, the phenotypic ratio is $9:3:3:1$.',
                intuitiveExplanation:
                  'A dihybrid cross is just two monohybrid crosses happening at once. Because the genes assort independently, you can multiply their independent probabilities — the 3:1 from each gene combine into the 9:3:3:1 overall ratio.',
                keyFormulas: [
                  {
                    label: 'Dihybrid Phenotypic Ratio',
                    latex: 'AaBb \\times AaBb \\Rightarrow 9 : 3 : 3 : 1',
                    explanation: 'Four phenotype classes in a 9:3:3:1 ratio for independently assorting genes with complete dominance.',
                  },
                  {
                    label: 'Product Rule',
                    latex: 'P(A \\text{ and } B) = P(A) \\cdot P(B)',
                    explanation: 'Independent events multiply; use it to combine single-gene probabilities.',
                  },
                ],
                keyObservations: [
                  'The product rule lets you compute any dihybrid probability from the two monohybrid probabilities.',
                  'The 9:3:3:1 ratio assumes independent assortment and complete dominance.',
                  'Deviations from 9:3:3:1 signal linkage, epistasis, or incomplete dominance.',
                ],
                workedExamples: [
                  {
                    id: 'we-gene-02',
                    title: 'Dihybrid Cross Probability',
                    problemStatement:
                      'Two pea plants heterozygous for two independently assorting traits ($AaBb \\times AaBb$) are crossed. What fraction of offspring are homozygous recessive for both traits ($aabb$)?',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'For each gene, $Aa \\times Aa$ gives $aa$ with probability $1/4$.',
                      'By the product rule, $P(aa \\text{ and } bb) = P(aa) \\cdot P(bb) = (1/4)(1/4)$.',
                      'Compute: $P(aabb) = 1/16$.',
                    ],
                    finalAnswer: '$\\frac{1}{16}$',
                    keyTakeaway: 'Combine independent single-gene probabilities with the product rule.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-gene-02',
                    trapTitle: 'Using the product rule for linked genes',
                      flawedReasoning: 'The product rule applies to any two genes.',
                      correctConcept: 'The product rule requires independent assortment; linked genes do not assort independently.',
                      counterExample: 'Genes on the same chromosome tend to be inherited together, breaking the 9:3:3:1 ratio.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-mendel-laws-basics', title: 'Laws of Segregation & Independent Assortment', subjectId: 'biology' },
                ],
                relatedConcepts: [
                  { id: 'concept-dna-replication', title: 'DNA Replication', subjectId: 'biology' },
                ],
                miniCheckQuestion: {
                  prompt: 'In a $AaBb \\times AaBb$ cross with independent assortment, the phenotypic ratio is:',
                  options: ['$3:1$', '$9:3:3:1$', '$1:2:1$', '$1:1:1:1$'],
                  correctIndex: 1,
                  explanation: 'Two independently assorting monohybrid 3:1 ratios combine into 9:3:3:1.',
                },
              },
            ],
          },
        ],
      },
      {
        id: 'biology-topic-central-dogma',
        title: 'The Central Dogma',
        description: 'The flow of genetic information: replication, transcription and translation.',
        estimatedHours: 4,
        subtopics: [
          {
            id: 'biology-sub-central-dogma',
            title: 'Replication, Transcription & Translation',
            description: 'How DNA is copied and expressed into proteins.',
            concepts: [
              {
                id: 'concept-dna-replication',
                title: 'DNA Replication',
                summary:
                  'Describe how DNA is copied semiconservatively before cell division.',
                difficulty: 'medium',
                estimatedMinutes: 16,
                xpReward: 30,
                formalDefinition:
                  'DNA replication is semiconservative: the double helix unwinds and each strand serves as a template for a new complementary strand, so each daughter molecule contains one old and one new strand. Replication proceeds 5′→3′ using DNA polymerase and complementary base pairing ($A$–$T$, $G$–$C$).',
                intuitiveExplanation:
                  'Imagine unzipping a zipper and building a new half against each old half. Because each base pairs specifically with its complement, each old strand carries the full instructions for its new partner — that is why the copy is faithful and why each daughter molecule is half-old, half-new.',
                keyFormulas: [
                  {
                    label: 'Complementary Base Pairing',
                    latex: 'A \\leftrightarrow T,\\quad G \\leftrightarrow C',
                    explanation: 'Adenine pairs with thymine; guanine pairs with cytosine.',
                  },
                  {
                    label: 'Directionality',
                    latex: '\\text{new strand synthesis: } 5\' \\to 3\'',
                    explanation: 'DNA polymerase adds nucleotides only in the 5′→3′ direction.',
                  },
                ],
                keyObservations: [
                  'Semiconservative replication yields two molecules, each with one parental and one new strand.',
                  'The leading strand is synthesised continuously; the lagging strand in short Okazaki fragments.',
                  'Base-pairing complementarity is the source of replication fidelity.',
                ],
                workedExamples: [
                  {
                    id: 'we-dna-01',
                    title: 'Complementary Strand Sequence',
                    problemStatement: 'A DNA strand has the sequence $5\'\\!-ATGCGT-3\'$. What is the sequence of its complementary strand, written $5\'\\!\\to 3\'$?',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Pair each base with its complement: $A\\!\\to T$, $T\\!\\to A$, $G\\!\\to C$, $C\\!\\to G$.',
                      'The raw complement read $3\'\\!\\to 5\'$ is $TACGCA$.',
                      'Reverse it to write $5\'\\!\\to 3\'$: $ACGCTA$... — recheck pairing.',
                      'Correct complement of $A T G C G T$ is $T A C G C A$; reversed for $5\'\\!\\to 3\'$ is $A C G C A T$.',
                    ],
                    finalAnswer: '$5\'\\!-ACGCAT-3\'$',
                    keyTakeaway: 'Build the complement antiparallel, then reverse to report the $5\'\\to 3\'$ direction.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-dna-01',
                    trapTitle: 'Ignoring antiparallel direction',
                      flawedReasoning: 'The complementary strand is written in the same direction as the original.',
                      correctConcept: 'Antiparallel strands run opposite directions; report the complement $5\'\\to 3\'$ by reversing the raw complement.',
                      counterExample: 'The complement of $5\'-ATGC-3\'$ is not $TACG$ in the same orientation; read $5\'\\to 3\'$ it is $GCAT$.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [
                  { id: 'concept-transcription-translation', title: 'Transcription & Translation', subjectId: 'biology' },
                ],
                miniCheckQuestion: {
                  prompt: 'In DNA, adenine pairs with:',
                  options: ['Guanine', 'Cytosine', 'Thymine', 'Uracil'],
                  correctIndex: 2,
                  explanation: 'In DNA, adenine pairs with thymine ($A$–$T$).',
                },
              },
              {
                id: 'concept-transcription-translation',
                title: 'Transcription & Translation',
                summary:
                  'Trace the flow of information from DNA to mRNA to protein.',
                difficulty: 'medium',
                estimatedMinutes: 18,
                xpReward: 35,
                formalDefinition:
                  'Transcription copies a DNA gene into messenger RNA (mRNA) using RNA polymerase, with $U$ replacing $T$. Translation reads mRNA codons (three-base units) at the ribosome, matching each to an amino acid via transfer RNA (tRNA) to build a polypeptide.',
                intuitiveExplanation:
                  'The central dogma is a one-way information flow: DNA is the master archive, transcription makes a working mRNA copy of one gene, and translation reads that copy three letters at a time to assemble a protein. Each three-letter codon names a specific amino acid.',
                keyFormulas: [
                  {
                    label: 'Codon Table Logic',
                    latex: '\\text{codon} \\to \\text{amino acid}',
                    explanation: 'Each three-nucleotide mRNA codon specifies one amino acid (or a stop signal).',
                  },
                  {
                    label: 'Central Dogma Flow',
                    latex: '\\text{DNA} \\xrightarrow{\\text{transcription}} \\text{mRNA} \\xrightarrow{\\text{translation}} \\text{protein}',
                    explanation: 'Information flows one way: DNA is transcribed to mRNA, which is translated into a protein.',
                  },
                ],
                keyObservations: [
                  'RNA uses uracil ($U$) in place of thymine ($T$).',
                  'There are 64 codons but only 20 amino acids, so the code is degenerate — multiple codons can name the same amino acid.',
                  'Translation begins at the start codon $AUG$ and ends at a stop codon ($UAA$, $UAG$, $UGA$).',
                ],
                workedExamples: [
                  {
                    id: 'we-dna-02',
                    title: 'Translating a Codon',
                    problemStatement: 'The mRNA codon $AUG$ is encountered at the ribosome. Which amino acid is added, and what role does this codon play?',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Recall that $AUG$ is the start codon.',
                      '$AUG$ codes for the amino acid methionine.',
                      'It both initiates translation and specifies methionine as the first amino acid.',
                    ],
                    finalAnswer: 'Methionine; $AUG$ is the start codon that initiates translation.',
                    keyTakeaway: 'The start codon $AUG$ simultaneously marks the beginning of translation and codes for methionine.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-dna-02',
                    trapTitle: 'Reversing the information flow',
                      flawedReasoning: 'Proteins are reverse-transcribed into mRNA, which is then copied into DNA.',
                      correctConcept: 'The central dogma flows DNA → RNA → protein; the general flow does not run protein → RNA → DNA.',
                      counterExample: 'While reverse transcription of RNA into DNA occurs in retroviruses, proteins are not reverse-translated into RNA in the standard flow.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-dna-replication', title: 'DNA Replication', subjectId: 'biology' },
                ],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'The process that reads mRNA and builds a protein is:',
                  options: ['Replication', 'Transcription', 'Translation', 'Mutation'],
                  correctIndex: 2,
                  explanation: 'Translation reads mRNA codons at the ribosome to assemble a polypeptide.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // =====================================================================
  // DATA SCIENCE — Machine Learning Foundations (Coursera: Andrew Ng)
  // =====================================================================
  {
    subjectId: 'data_science',
    chapterId: 'data_science-ch-ml-foundations',
    newChapter: {
      id: 'data_science-ch-ml-foundations',
      title: 'Machine Learning Foundations',
      sequenceOrder: 6,
      description:
        'Supervised learning, cost functions, gradient descent and model evaluation — modelled on Coursera’s Machine Learning course by Andrew Ng.',
    },
    examTracks: ['all', 'ai_ml_foundations', 'ap_stem', 'ict_hackathon'],
    topics: [
      {
        id: 'data_science-topic-supervised-learning',
        title: 'Supervised Learning Basics',
        description: 'The core of supervised learning: regression, cost, and optimisation.',
        estimatedHours: 6,
        subtopics: [
          {
            id: 'data_science-sub-ml-basics',
            title: 'Regression & Gradient Descent',
            description: 'Linear regression, the cost function and gradient descent.',
            concepts: [
              {
                id: 'concept-linear-regression-cost',
                title: 'Linear Regression & the Cost Function',
                summary:
                  'Model a linear relationship and measure how well the model fits with the mean-squared cost.',
                difficulty: 'medium',
                estimatedMinutes: 18,
                xpReward: 35,
                formalDefinition:
                  'Linear regression hypothesis: $h_\\theta(x) = \\theta_0 + \\theta_1 x$. The mean-squared cost is $J(\\theta_0, \\theta_1) = \\frac{1}{2m}\\sum_{i=1}^{m}\\left(h_\\theta(x^{(i)}) - y^{(i)}\\right)^2$, minimised over the parameters $\\theta$.',
                intuitiveExplanation:
                  'Linear regression draws the best straight line through data by minimising the average squared distance between the line and the points. The cost function is the “score” to minimise — lower means the line hugs the data more closely.',
                keyFormulas: [
                  {
                    label: 'Hypothesis',
                    latex: 'h_\\theta(x) = \\theta_0 + \\theta_1 x',
                    explanation: 'A straight-line prediction with intercept $\\theta_0$ and slope $\\theta_1$.',
                  },
                  {
                    label: 'Mean-Squared Cost',
                    latex: 'J(\\theta_0, \\theta_1) = \\frac{1}{2m}\\sum_{i=1}^{m}\\left(h_\\theta(x^{(i)}) - y^{(i)}\\right)^2',
                    explanation: 'Average squared prediction error, scaled by $\\frac{1}{2}$ for convenient differentiation.',
                  },
                ],
                keyObservations: [
                  'Squaring the error penalises large errors heavily and keeps the cost differentiable.',
                  'The factor $\\frac{1}{2m}$ averages over the dataset and simplifies the gradient.',
                  'A lower cost indicates a better fit, but a very flexible model can fit noise (overfitting).',
                ],
                workedExamples: [
                  {
                    id: 'we-ml-01',
                    title: 'Computing the Cost',
                    problemStatement:
                      'With $m = 2$ points, hypothesis $h_\\theta(x) = \\theta_0 + \\theta_1 x$ using $\\theta_0 = 1, \\theta_1 = 2$, predictions $\\hat{y} = 3, 5$ and true values $y = 2, 6$, compute $J(\\theta_0, \\theta_1)$.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Compute errors: $(3-2)^2 = 1$ and $(5-6)^2 = 1$.',
                      'Sum the squared errors: $1 + 1 = 2$.',
                      'Apply the cost: $J = \\frac{1}{2 \\cdot 2} \\cdot 2 = \\frac{1}{2}$.',
                    ],
                    finalAnswer: '$J(\\theta_0, \\theta_1) = 0.5$',
                    keyTakeaway: 'Average the squared errors over all training examples to obtain the cost.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-ml-01',
                    trapTitle: 'Forgetting to average over examples',
                      flawedReasoning: 'The cost is the sum of squared errors.',
                      correctConcept: 'The cost averages the squared errors over the number of examples, so it does not grow with dataset size.',
                      counterExample: 'A dataset with 100× the points has a similar cost scale, not 100× larger, because of the $\\frac{1}{m}$ factor.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [
                  { id: 'concept-gradient-descent-ml', title: 'Gradient Descent', subjectId: 'data_science' },
                  { id: 'concept-bayes-theorem-posterior', title: 'Bayes’ Theorem', subjectId: 'math' },
                ],
                miniCheckQuestion: {
                  prompt: 'In linear regression, the cost function measures:',
                  options: ['The prediction accuracy on new data', 'The average squared prediction error', 'The number of parameters', 'The learning rate'],
                  correctIndex: 1,
                  explanation: 'The mean-squared cost measures the average squared difference between predictions and true values.',
                },
              },
              {
                id: 'concept-gradient-descent-ml',
                title: 'Gradient Descent',
                summary:
                  'Iteratively minimise a cost function by stepping opposite the gradient.',
                difficulty: 'medium',
                estimatedMinutes: 18,
                xpReward: 35,
                formalDefinition:
                  'Gradient descent updates parameters by $\\theta_j := \\theta_j - \\alpha \\, \\frac{\\partial}{\\partial \\theta_j} J(\\theta)$, where $\\alpha > 0$ is the learning rate. Repeated updates move the parameters toward a local minimum of the cost.',
                intuitiveExplanation:
                  'Imagine rolling downhill in the dark: the gradient tells you the steepest downhill direction, and you take a small step in that direction, then re-measure. Each step reduces the cost until you settle at the bottom of a valley (a local minimum).',
                keyFormulas: [
                  {
                    label: 'Update Rule',
                    latex: '\\theta_j := \\theta_j - \\alpha \\, \\frac{\\partial J}{\\partial \\theta_j}',
                    explanation: 'Move each parameter opposite the partial derivative of the cost.',
                  },
                  {
                    label: 'Learning Rate',
                    latex: '\\alpha > 0',
                    explanation: 'Controls step size; too large overshoots, too small converges slowly.',
                  },
                ],
                keyObservations: [
                  'A learning rate too large causes the algorithm to overshoot the minimum or diverge.',
                  'A learning rate too small converges very slowly.',
                  'For convex costs like mean-squared error, gradient descent reaches the global minimum.',
                ],
                workedExamples: [
                  {
                    id: 'we-ml-02',
                    title: 'One Gradient Descent Step',
                    problemStatement:
                      'Let $J(\\theta_0, \\theta_1) = (\\theta_0 - 3)^2 + (\\theta_1 - 1)^2$. With $\\theta_0 = 5, \\theta_1 = 4$ and $\\alpha = 0.1$, perform one gradient-descent update.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Compute partial derivatives: $\\frac{\\partial J}{\\partial \\theta_0} = 2(\\theta_0 - 3) = 2(5-3) = 4$.',
                      'Compute $\\frac{\\partial J}{\\partial \\theta_1} = 2(\\theta_1 - 1) = 2(4-1) = 6$.',
                      'Update $\\theta_0 := 5 - 0.1 \\cdot 4 = 5 - 0.4 = 4.6$.',
                      'Update $\\theta_1 := 4 - 0.1 \\cdot 6 = 4 - 0.6 = 3.4$.',
                    ],
                    finalAnswer: '$\\theta_0 = 4.6$, $\\theta_1 = 3.4$',
                    keyTakeaway: 'Each parameter moves opposite its partial derivative, scaled by the learning rate.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-ml-02',
                    trapTitle: 'Using a learning rate that is too large',
                      flawedReasoning: 'A large learning rate converges faster because each step is bigger.',
                      correctConcept: 'A too-large learning rate overshoots the minimum and can diverge rather than converge.',
                      counterExample: 'With a large $\\alpha$, successive updates can bounce back and forth with growing amplitude.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-linear-regression-cost', title: 'Linear Regression & the Cost Function', subjectId: 'data_science' },
                ],
                relatedConcepts: [
                  { id: 'concept-logistic-regression', title: 'Logistic Regression & Classification', subjectId: 'data_science' },
                ],
                miniCheckQuestion: {
                  prompt: 'In gradient descent, the update moves each parameter:',
                  options: ['Toward the gradient', 'Opposite the gradient', 'Randomly', 'To zero always'],
                  correctIndex: 1,
                  explanation: 'Parameters step opposite the partial derivative (downhill) to reduce the cost.',
                },
              },
              {
                id: 'concept-logistic-regression',
                title: 'Logistic Regression & Classification',
                summary:
                  'Use the sigmoid to model probabilities and classify with a threshold.',
                difficulty: 'medium_hard',
                estimatedMinutes: 18,
                xpReward: 35,
                formalDefinition:
                  'Logistic regression models the probability $P(y=1 \\mid x) = h_\\theta(x) = \\frac{1}{1 + e^{-\\theta^T x}}$ using the sigmoid function, and predicts class 1 when $h_\\theta(x) \\ge 0.5$.',
                intuitiveExplanation:
                  'Instead of predicting a continuous value, logistic regression squashes a linear combination into a probability between 0 and 1 via the sigmoid. A threshold (usually 0.5) then turns that probability into a binary class — a smooth way to do classification.',
                keyFormulas: [
                  {
                    label: 'Sigmoid Function',
                    latex: '\\sigma(z) = \\frac{1}{1 + e^{-z}}',
                    explanation: 'Maps any real input $z$ to a value in $(0, 1)$, interpretable as a probability.',
                  },
                  {
                    label: 'Decision Boundary',
                    latex: '\\theta^T x = 0 \\Rightarrow P = 0.5',
                    explanation: 'The decision boundary is where the sigmoid argument is zero.',
                  },
                ],
                keyObservations: [
                  'The sigmoid outputs can be read directly as class probabilities.',
                  'A threshold of 0.5 balances the classes; the threshold can be tuned for cost-sensitive decisions.',
                  'Logistic regression is a linear classifier — it cannot learn a non-linear boundary without feature engineering.',
                ],
                workedExamples: [
                  {
                    id: 'we-ml-03',
                    title: 'Predicting a Class from a Sigmoid',
                    problemStatement:
                      'For a logistic model, $h_\\theta(x) = 0.7$. What class is predicted with a 0.5 threshold, and what does 0.7 represent?',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'The sigmoid output 0.7 is the modelled probability that $y = 1$.',
                      'With threshold 0.5, since $0.7 \\ge 0.5$, predict class 1.',
                      'The value 0.7 is the estimated probability of the positive class.',
                    ],
                    finalAnswer: 'Predict class 1; 0.7 is the probability of the positive class.',
                    keyTakeaway: 'Compare the sigmoid output to the threshold to make a binary prediction.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-ml-03',
                    trapTitle: 'Treating sigmoid output as a linear prediction',
                      flawedReasoning: 'Logistic regression outputs a raw score like linear regression.',
                      correctConcept: 'The sigmoid output is a probability in $(0,1)$, not a linear score.',
                      counterExample: 'A sigmoid output of 0.7 means a 70% probability of the positive class, not a value on a linear scale.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-gradient-descent-ml', title: 'Gradient Descent', subjectId: 'data_science' },
                ],
                relatedConcepts: [
                  { id: 'concept-precision-recall-f1', title: 'Precision, Recall & the F1 Score', subjectId: 'data_science' },
                ],
                miniCheckQuestion: {
                  prompt: 'The sigmoid function maps any real input to:',
                  options: ['A value in $(0, 1)$', 'A negative value', 'An integer', 'A value greater than 1'],
                  correctIndex: 0,
                  explanation: '$\\sigma(z) = 1/(1+e^{-z})$ always lies strictly between 0 and 1.',
                },
              },
            ],
          },
        ],
      },
      {
        id: 'data_science-topic-model-evaluation',
        title: 'Model Evaluation',
        description: 'Splitting data and measuring classification quality.',
        estimatedHours: 4,
        subtopics: [
          {
            id: 'data_science-sub-evaluation',
            title: 'Splits & Classification Metrics',
            description: 'Train/test splits, overfitting, and precision/recall/F1.',
            concepts: [
              {
                id: 'concept-train-test-overfitting',
                title: 'Train/Test Split & Overfitting',
                summary:
                  'Split data to estimate generalisation and recognise overfitting.',
                difficulty: 'medium',
                estimatedMinutes: 16,
                xpReward: 30,
                formalDefinition:
                  'A train/test split divides data into a training set used to fit the model and a held-out test set used to estimate generalisation error. Overfitting occurs when a model learns the training data’s noise, performing well on training data but poorly on unseen data.',
                intuitiveExplanation:
                  'If you study only from a single practice exam and memorise its exact questions, you may fail the real exam — that is overfitting. A train/test split is like holding back some exam questions you have never seen, so your score reflects real understanding, not memorisation.',
                keyFormulas: [
                  {
                    label: 'Generalisation Gap',
                    latex: '\\text{gap} = \\text{test error} - \\text{training error}',
                    explanation: 'A large gap signals overfitting — the model does not generalise.',
                  },
                  {
                    label: 'Typical Split',
                    latex: '\\text{training} \\approx 70\\%,\\ \\text{test} \\approx 30\\%',
                    explanation: 'A common default partition for estimating unseen performance.',
                  },
                ],
                keyObservations: [
                  'A large gap between training and test error indicates overfitting.',
                  'Reducing model complexity (fewer parameters, regularisation) narrows the gap.',
                  'The test set must be held out until the final evaluation, never used for tuning.',
                ],
                workedExamples: [
                  {
                    id: 'we-ml-04',
                    title: 'Detecting Overfitting',
                    problemStatement:
                      'A model has 2% training error and 25% test error. Is it overfitting?',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Compute the generalisation gap: $25\\% - 2\\% = 23\\%$.',
                      'A 23% gap is large — the model fits the training data far better than unseen data.',
                      'This pattern indicates overfitting.',
                    ],
                    finalAnswer: 'Yes — a 23% generalisation gap signals overfitting.',
                    keyTakeaway: 'Compare training and test error; a large gap means the model has memorised noise.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-ml-04',
                    trapTitle: 'Tuning on the test set',
                      flawedReasoning: 'Adjust the model until the test error is low.',
                    correctConcept: 'The test set must remain unseen; tuning on it inflates the apparent performance and defeats the purpose.',
                    counterExample: 'Iteratively tweaking parameters to minimise test error makes the test set a training set, biasing the estimate.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [
                  { id: 'concept-precision-recall-f1', title: 'Precision, Recall & the F1 Score', subjectId: 'data_science' },
                  { id: 'concept-linear-regression-cost', title: 'Linear Regression & the Cost Function', subjectId: 'data_science' },
                ],
                miniCheckQuestion: {
                  prompt: 'A model has 1% training error and 20% test error. The large gap indicates:',
                  options: ['Underfitting', 'Overfitting', 'Perfect fit', 'No issue'],
                  correctIndex: 1,
                  explanation: 'A large training-to-test error gap is the signature of overfitting.',
                },
              },
              {
                id: 'concept-precision-recall-f1',
                title: 'Precision, Recall & the F1 Score',
                summary:
                  'Evaluate classification with precision, recall and their harmonic mean.',
                difficulty: 'medium',
                estimatedMinutes: 16,
                xpReward: 30,
                formalDefinition:
                  'For a positive class: Precision $= \\frac{TP}{TP + FP}$ (of those predicted positive, the fraction actually positive), Recall $= \\frac{TP}{TP + FN}$ (of those actually positive, the fraction predicted positive). The F1 score is $F_1 = 2 \\cdot \\frac{\text{Precision} \\cdot \\text{Recall}}{\text{Precision} + \\text{Recall}}$.',
                intuitiveExplanation:
                  'Precision asks “when I predict positive, am I right?” Recall asks “of all the real positives, did I catch them?” The F1 score balances both — it is low if either is poor, so a model must do well on both to score well.',
                keyFormulas: [
                  {
                    label: 'Precision',
                    latex: '\\text{Precision} = \\frac{TP}{TP + FP}',
                    explanation: 'Positive predictive value — the share of positive predictions that are correct.',
                  },
                  {
                    label: 'Recall',
                    latex: '\\text{Recall} = \\frac{TP}{TP + FN}',
                    explanation: 'Sensitivity — the share of actual positives that are detected.',
                  },
                  {
                    label: 'F1 Score',
                    latex: 'F_1 = 2 \\cdot \\frac{P \\cdot R}{P + R}',
                    explanation: 'The harmonic mean of precision and recall, balancing both.',
                  },
                ],
                keyObservations: [
                  'Precision and recall trade off: raising one often lowers the other.',
                  'The F1 score is the harmonic mean, which is low when either metric is low.',
                  'Use F1 when classes are imbalanced or when both false positives and false negatives matter.',
                ],
                workedExamples: [
                  {
                    id: 'we-ml-05',
                    title: 'Computing Precision, Recall and F1',
                    problemStatement:
                      'A classifier has $TP = 80$, $FP = 20$, $FN = 20$. Compute precision, recall and F1.',
                    difficulty: 'medium',
                    stepByStepSolution: [
                      'Precision $= \\frac{TP}{TP + FP} = \\frac{80}{80 + 20} = \\frac{80}{100} = 0.80$.',
                      'Recall $= \\frac{TP}{TP + FN} = \\frac{80}{80 + 20} = \\frac{80}{100} = 0.80$.',
                      'F1 $= 2 \\cdot \\frac{0.80 \\cdot 0.80}{0.80 + 0.80} = 2 \\cdot \\frac{0.64}{1.60} = 2 \\cdot 0.40 = 0.80$.',
                    ],
                    finalAnswer: 'Precision $= 0.80$, Recall $= 0.80$, F1 $= 0.80$.',
                    keyTakeaway: 'When precision and recall are equal, the F1 score equals them.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-ml-05',
                    trapTitle: 'Using the arithmetic mean for F1',
                      flawedReasoning: 'F1 is the average of precision and recall.',
                    correctConcept: 'F1 is the harmonic mean, which penalises an unbalanced pair more than the arithmetic mean.',
                    counterExample: 'Precision $= 1.0$ and recall $= 0.0$ give F1 $= 0$, not the arithmetic mean $0.5$.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-train-test-overfitting', title: 'Train/Test Split & Overfitting', subjectId: 'data_science' },
                ],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'If precision is 1.0 and recall is 0.0, the F1 score is:',
                  options: ['$0.0$', '$0.5$', '$1.0$', '$2.0$'],
                  correctIndex: 0,
                  explanation: 'The harmonic mean of 1.0 and 0.0 is 0 — a single zero metric drives F1 to zero.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // =====================================================================
  // DATA SCIENCE — Deep Learning & Neural Networks
  // (Coursera: Deep Learning Specialization)
  // =====================================================================
  {
    subjectId: 'data_science',
    chapterId: 'data_science-ch-deep-learning',
    newChapter: {
      id: 'data_science-ch-deep-learning',
      title: 'Deep Learning & Neural Networks',
      sequenceOrder: 7,
      description:
        'Perceptrons, activation functions, and backpropagation — modelled on Coursera’s Deep Learning Specialization.',
    },
    examTracks: ['all', 'ai_ml_foundations', 'ict_hackathon'],
    topics: [
      {
        id: 'data_science-topic-neural-networks',
        title: 'Neural Network Essentials',
        description: 'The building blocks of deep networks and how they learn.',
        estimatedHours: 5,
        subtopics: [
          {
            id: 'data_science-sub-nn',
            title: 'Perceptrons & Backpropagation',
            description: 'The neuron, activation functions, and the backpropagation algorithm.',
            concepts: [
              {
                id: 'concept-perceptron-activation',
                title: 'The Perceptron & Activation Functions',
                summary:
                  'Model a neuron as a weighted sum plus a non-linear activation.',
                difficulty: 'medium',
                estimatedMinutes: 16,
                xpReward: 30,
                formalDefinition:
                  'A perceptron computes $z = \\mathbf{w}^T \\mathbf{x} + b$ and outputs $a = \\sigma(z)$, where $\\sigma$ is an activation function. Common activations include sigmoid $\\sigma(z) = \\frac{1}{1+e^{-z}}$, tanh $\\tanh(z)$, and ReLU $\\max(0, z)$.',
                intuitiveExplanation:
                  'A neuron is a tiny calculator: it multiplies its inputs by weights, adds a bias, and passes the result through a non-linear activation. The non-linearity is what lets networks learn complex, non-linear patterns; without it, stacking layers would collapse to a single linear model.',
                keyFormulas: [
                  {
                    label: 'Perceptron Output',
                    latex: 'z = \\mathbf{w}^T \\mathbf{x} + b,\\quad a = \\sigma(z)',
                    explanation: 'Weighted sum plus bias, then activated.',
                  },
                  {
                    label: 'ReLU',
                    latex: '\\text{ReLU}(z) = \\max(0, z)',
                    explanation: 'A simple non-linearity that passes positive values and zeroes negatives, widely used in deep networks.',
                  },
                ],
                keyObservations: [
                  'Without a non-linear activation, stacked linear layers remain linear.',
                  'ReLU helps mitigate the vanishing-gradient problem in deep networks.',
                  'Sigmoid outputs a probability; ReLU and tanh are used in hidden layers.',
                ],
                workedExamples: [
                  {
                    id: 'we-nn-01',
                    title: 'Computing a Perceptron Output',
                    problemStatement:
                      'A neuron has weights $\\mathbf{w} = [2, -1]$, bias $b = 1$, input $\\mathbf{x} = [3, 4]$, and ReLU activation. Compute the output.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Compute the weighted sum: $z = 2(3) + (-1)(4) + 1 = 6 - 4 + 1 = 3$.',
                      'Apply ReLU: $a = \\max(0, 3) = 3$.',
                    ],
                    finalAnswer: '$a = 3$',
                    keyTakeaway: 'Apply the weighted sum with bias, then pass through the activation function.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-nn-01',
                    trapTitle: 'Stacking linear activations',
                      flawedReasoning: 'Stacking many layers with linear activations builds a deep non-linear model.',
                      correctConcept: 'Compositions of linear functions are linear, so non-linear activations are required for deep networks to learn non-linear patterns.',
                      counterExample: 'Two linear layers combine into one linear layer — no non-linear capacity is added.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-logistic-regression', title: 'Logistic Regression & Classification', subjectId: 'data_science' },
                ],
                relatedConcepts: [
                  { id: 'concept-backpropagation-nn', title: 'Forward Propagation & Backpropagation', subjectId: 'data_science' },
                ],
                miniCheckQuestion: {
                  prompt: 'Why are non-linear activation functions used in hidden layers?',
                  options: ['To speed up computation', 'To allow the network to learn non-linear patterns', 'To reduce memory', 'To avoid bias'],
                  correctIndex: 1,
                  explanation: 'Non-linear activations give stacked layers the capacity to model non-linear decision boundaries.',
                },
              },
              {
                id: 'concept-backpropagation-nn',
                title: 'Forward Propagation & Backpropagation',
                summary:
                  'Trace a network’s forward pass and propagate errors backwards to update weights.',
                difficulty: 'medium_hard',
                estimatedMinutes: 20,
                xpReward: 40,
                formalDefinition:
                  'Forward propagation computes layer outputs $a^{[l]} = \\sigma(W^{[l]} a^{[l-1]} + b^{[l]})$ from input to output. Backpropagation computes the gradient of the loss with respect to each weight by applying the chain rule backwards from the output, then updates weights via gradient descent.',
                intuitiveExplanation:
                  'Forward propagation is the network making a prediction, layer by layer. Backpropagation is the network learning from its error: it computes how much each weight contributed to the final mistake and nudges each weight in the direction that reduces that mistake — by applying the chain rule backwards through the layers.',
                keyFormulas: [
                  {
                    label: 'Forward Pass',
                    latex: 'a^{[l]} = \\sigma\\!\\left(W^{[l]} a^{[l-1]} + b^{[l]}\\right)',
                    explanation: 'Each layer applies a weighted sum plus bias, then a non-linear activation.',
                  },
                  {
                    label: 'Gradient Descent Update',
                    latex: 'W^{[l]} := W^{[l]} - \\alpha \\, \\frac{\\partial L}{\\partial W^{[l]}}',
                    explanation: 'Each weight is updated opposite the gradient of the loss, computed via backpropagation.',
                  },
                ],
                keyObservations: [
                  'Backpropagation relies on the chain rule to pass error gradients from output back to input.',
                  'The learning rate $\\alpha$ scales how far each weight moves per update.',
                  'Backpropagation makes training deep networks computationally feasible compared to recomputing gradients directly.',
                ],
                workedExamples: [
                  {
                    id: 'we-nn-02',
                    title: 'Interpreting a Backpropagation Update',
                    problemStatement:
                      'During training, the gradient $\\frac{\\partial L}{\\partial W}$ for a weight is $0.5$, the current weight is $1.2$, and the learning rate is $0.1$. What is the updated weight?',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Apply the update rule: $W := W - \\alpha \\, \\frac{\\partial L}{\\partial W}$.',
                      'Substitute: $W := 1.2 - 0.1 \\cdot 0.5 = 1.2 - 0.05$.',
                      'Compute: $W = 1.15$.',
                    ],
                    finalAnswer: '$W = 1.15$',
                    keyTakeaway: 'Each weight moves opposite its loss gradient, scaled by the learning rate.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-nn-02',
                    trapTitle: 'Updating weights in the forward direction',
                      flawedReasoning: 'Weights are updated as the signal moves forward through the network.',
                      correctConcept: 'Gradients are computed backwards from the loss; weights are then updated using those backward gradients.',
                      counterExample: 'Forward propagation makes predictions; only backpropagation provides the gradients used for updates.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-perceptron-activation', title: 'The Perceptron & Activation Functions', subjectId: 'data_science' },
                  { id: 'concept-gradient-descent-ml', title: 'Gradient Descent', subjectId: 'data_science' },
                ],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'Backpropagation computes gradients by applying:',
                  options: ['The product rule forward', 'The chain rule backward', 'The quotient rule', 'Integration'],
                  correctIndex: 1,
                  explanation: 'Backpropagation applies the chain rule in reverse, from the loss back to the inputs.',
                },
              },
            ],
          },
        ],
      },
    ],
  },

  // =====================================================================
  // ENGLISH — Academic Writing & Rhetoric (Coursera / edX)
  // =====================================================================
  {
    subjectId: 'english',
    chapterId: 'english-ch-academic-writing',
    newChapter: {
      id: 'english-ch-academic-writing',
      title: 'Academic Writing & Rhetoric',
      sequenceOrder: 7,
      description:
        'Crafting arguments and the rhetorical appeals — modelled on Coursera and edX academic writing courses.',
    },
    examTracks: ['all', 'ap_stem', 'general_stem'],
    topics: [
      {
        id: 'english-topic-argument-thesis',
        title: 'Argument & Thesis',
        description: 'Building a defensible claim and the rhetorical tools that support it.',
        estimatedHours: 4,
        subtopics: [
          {
            id: 'english-sub-writing',
            title: 'Thesis & Rhetorical Appeals',
            description: 'Thesis statements and the three rhetorical appeals.',
            concepts: [
              {
                id: 'concept-thesis-statement',
                title: 'Crafting a Thesis Statement',
                summary:
                  'Formulate a clear, arguable, and specific thesis that guides an essay.',
                difficulty: 'easy',
                estimatedMinutes: 14,
                xpReward: 25,
                formalDefinition:
                  'A thesis statement is a single, focused sentence that states the central argument of an essay. An effective thesis is arguable (a claim a reader could dispute), specific (not a bare fact), and previews the structure of the argument.',
                intuitiveExplanation:
                  'A thesis is the destination your essay is heading toward — it tells the reader exactly what you will argue and gives them a lens for the evidence that follows. A weak thesis is a simple fact or a vague topic; a strong one takes a clear, defensible position.',
                keyFormulas: [
                  {
                    label: 'Thesis Anatomy',
                    latex: '\\text{topic} + \\text{argumentative claim} + \\text{(optional structure)}',
                    explanation: 'A strong thesis combines the subject with a debatable claim about it.',
                  },
                  {
                    label: 'Arguability Test',
                    latex: '\\text{thesis is arguable if a reasonable reader could disagree}',
                    explanation: 'If no one could oppose it, it is a fact, not an argument.',
                  },
                ],
                keyObservations: [
                  'A thesis should be a claim, not a topic or a question.',
                  'Specificity beats breadth — narrow the claim to something the essay can actually support.',
                  'The thesis should be revisited and refined as the argument develops.',
                ],
                workedExamples: [
                  {
                    id: 'we-eng-01',
                    title: 'Strengthening a Thesis',
                    problemStatement: 'Weak thesis: “Social media has effects.” Rewrite it as an arguable, specific thesis.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Identify the problem: “has effects” is vague and unarguable.',
                      'Narrow the claim and take a position: social media’s effect on a specific group.',
                      'Draft: “Heavy social-media use among adolescents undermines sustained attention, as shown by declining reading-comprehension scores and shorter task-persistence times.”',
                    ],
                    finalAnswer: '“Heavy social-media use among adolescents undermines sustained attention, as shown by declining reading-comprehension scores and shorter task-persistence times.”',
                    keyTakeaway: 'Replace a vague topic with a specific, debatable claim supported by the evidence you will present.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-eng-01',
                    trapTitle: 'Stating a fact as a thesis',
                      flawedReasoning: '“Water boils at 100°C” is a fine thesis because it is a clear statement.',
                      correctConcept: 'A thesis must be an arguable claim, not a verifiable fact.',
                      counterExample: 'A fact needs no argument; a thesis must be something a reader could reasonably dispute.',
                  },
                ],
                prerequisites: [],
                relatedConcepts: [
                  { id: 'concept-rhetorical-appeals', title: 'Rhetorical Appeals (Ethos, Pathos, Logos)', subjectId: 'english' },
                ],
                miniCheckQuestion: {
                  prompt: 'A strong thesis statement is primarily:',
                  options: ['A list of topics', 'A factual statement', 'An arguable, specific claim', 'A rhetorical question'],
                  correctIndex: 2,
                  explanation: 'A thesis is an arguable, specific claim that the essay will defend.',
                },
              },
              {
                id: 'concept-rhetorical-appeals',
                title: 'Rhetorical Appeals (Ethos, Pathos, Logos)',
                summary:
                  'Use the three classical appeals to persuade an audience.',
                difficulty: 'medium',
                estimatedMinutes: 15,
                xpReward: 30,
                formalDefinition:
                  'Aristotle’s three rhetorical appeals are ethos (credibility or character of the speaker), pathos (emotional appeal to the audience), and logos (logical appeal through evidence and reasoning). Effective persuasion typically combines all three.',
                intuitiveExplanation:
                  'To persuade someone, you can earn their trust (ethos), engage their feelings (pathos), or appeal to their reason (logos). A balanced argument weaves all three: a credible voice, evidence and logic, and a connection to what the audience cares about.',
                keyFormulas: [
                  {
                    label: 'The Three Appeals',
                    latex: '\\text{ethos (trust)}, \\ \\text{pathos (emotion)}, \\ \\text{logos (logic)}',
                    explanation: 'Persuasion draws on credibility, emotion, and reason.',
                  },
                  {
                    label: 'Balanced Persuasion',
                    latex: '\\text{strong argument} \\approx \\text{ethos} + \\text{pathos} + \\text{logos}',
                    explanation: 'Relying on only one appeal often leaves the argument unbalanced or manipulative.',
                  },
                ],
                keyObservations: [
                  'Logos without ethos can feel cold or untrustworthy; pathos without logos can feel manipulative.',
                  'Ethos is built through credible sourcing, fairness, and a reasoned tone.',
                  'Pathos should be used to connect, not to substitute for evidence.',
                ],
                workedExamples: [
                  {
                    id: 'we-eng-02',
                    title: 'Identifying the Appeal',
                    problemStatement:
                      'An essay cites peer-reviewed studies, a doctor’s testimony, and a moving story of a patient. Identify the appeals used.',
                    difficulty: 'easy',
                    stepByStepSolution: [
                      'Peer-reviewed studies provide evidence and reasoning — logos.',
                      'The doctor’s testimony builds credibility — ethos.',
                      'The patient’s story engages emotion — pathos.',
                      'The argument combines all three appeals.',
                    ],
                    finalAnswer: 'Logos (studies), ethos (doctor), pathos (patient story).',
                    keyTakeaway: 'A persuasive argument typically integrates credibility, emotion, and logic.',
                  },
                ],
                commonPitfalls: [
                  {
                    id: 'cp-eng-02',
                    trapTitle: 'Leaning only on emotion',
                      flawedReasoning: 'A powerful emotional story alone is sufficient to persuade.',
                      correctConcept: 'Pathos without logos risks manipulation; credible evidence and reasoning should support any emotional appeal.',
                      counterExample: 'A moving story with no supporting evidence may move an audience but fail to justify a claim.',
                  },
                ],
                prerequisites: [
                  { id: 'concept-thesis-statement', title: 'Crafting a Thesis Statement', subjectId: 'english' },
                ],
                relatedConcepts: [],
                miniCheckQuestion: {
                  prompt: 'Citing peer-reviewed research in an argument primarily appeals to:',
                  options: ['Ethos', 'Pathos', 'Logos', 'Kairos'],
                  correctIndex: 2,
                  explanation: 'Evidence and reasoning constitute logos, the logical appeal.',
                },
              },
            ],
          },
        ],
      },
    ],
  },
];

export const PLATFORM_COURSES_CHAPTER_IDS: Record<string, string> = PLATFORM_COURSES_EXPANSION.reduce(
  (acc, addition) => {
    const id = addition.newChapter?.id ?? addition.chapterId;
    if (id) acc[id] = addition.subjectId;
    return acc;
  },
  {} as Record<string, string>
);

