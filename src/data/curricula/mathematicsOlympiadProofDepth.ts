import { ChapterAddition } from './curriculumExpansion';

const TRACKS = ['jee_advanced', 'stem_olympiad', 'inmo_rmo', 'amc_aime', 'imo'] as const;

function olympiadConcept(
  id: string, title: string, summary: string, definition: string, intuition: string,
  formulas: string[], problem: string, steps: string[], answer: string,
  proofTitle: string, proofSteps: string[], conclusion: string,
  question: string, options: string[], correctIndex: number
) {
  return {
    id, title, summary, difficulty: 'hard' as const, estimatedMinutes: 28, xpReward: 55,
    examTracks: [...TRACKS],
    formalDefinition: definition,
    intuitiveExplanation: intuition,
    keyFormulas: formulas.map((latex, i) => ({ label: i === 0 ? 'Main relation' : 'Supporting relation', latex, explanation: 'Use only after checking the stated hypotheses.' })),
    keyObservations: [summary, 'In proof problems, state the invariant or quantified claim before manipulating expressions.'],
    derivationsOrProofs: [{
      id: 'proof-' + id, title: proofTitle, kind: 'proof' as const, prerequisites: [],
      steps: proofSteps, conclusion, validityConditions: ['All variables satisfy the domains stated in the problem.'],
      examTracks: [...TRACKS]
    }],
    workedExamples: [{
      id: 'we-' + id, title: 'Olympiad application: ' + title, problemStatement: problem,
      difficulty: 'hard' as const, stepByStepSolution: steps, finalAnswer: answer,
      keyTakeaway: 'A complete solution explains why every transformation preserves the claim.'
    }],
    commonPitfalls: [{
      id: 'pit-' + id, trapTitle: 'Skipping the decisive justification',
      flawedReasoning: 'A pattern in small examples is treated as a proof.',
      correctConcept: 'Prove the claim for arbitrary admissible values and justify each implication.'
    }],
    prerequisites: [], relatedConcepts: [],
    miniCheckQuestion: { prompt: question, options, correctIndex, explanation: 'Use the proof idea, not just numerical experimentation.' }
  };
}

const concepts = [
  olympiadConcept(
    'math-olymp-euclidean-algorithm-invariants','Euclidean algorithm, gcd invariance and Bézout identity',
    'Compute gcds efficiently and prove integer linear-combination representations.',
    'For integers a,b not both zero, repeated division with remainder preserves the gcd: gcd(a,b)=gcd(b,a mod b). Bézout’s identity states that gcd(a,b)=ax+by for some integers x,y.',
    'Replacing a pair by a smaller remainder pair keeps exactly the same common divisors, while back-substitution builds the gcd as a linear combination.',
    ['a=bq+r ⇒ gcd(a,b)=gcd(b,r)','gcd(a,b)=ax+by'],
    'Find gcd(252,105) and express it as an integer linear combination.',
    ['252=2·105+42.','105=2·42+21.','42=2·21+0, so the gcd is 21.','Back-substitute: 21=105−2·42=105−2(252−2·105)=5·105−2·252.'],
    'gcd=21=5·105−2·252',
    'Proof that the Euclidean algorithm preserves the gcd',
    ['If d divides both a and b, then d divides a−qb=r.','If d divides b and r=a−qb, then d divides a=r+qb.','Thus (a,b) and (b,r) have exactly the same common divisors.','Iterating until the remainder is zero proves the last nonzero remainder is the gcd.'],
    'At every division step the gcd is unchanged; the final nonzero remainder is the gcd.',
    'If a=bq+r, which identity is always true?',
    ['gcd(a,b)=gcd(b,r)','gcd(a,b)=a+b','gcd(a,b)=gcd(a,q)','gcd(a,b)=r'],0
  ),
  olympiadConcept(
    'math-olymp-modular-order','Modular arithmetic, orders and Fermat’s little theorem',
    'Use congruences and multiplicative orders to control powers and divisibility.',
    'For gcd(a,m)=1, the multiplicative order of a modulo m is the least positive k with aᵏ≡1 (mod m). Fermat’s little theorem gives a^(p−1)≡1 (mod p) for prime p not dividing a.',
    'Powers modulo m repeat because there are finitely many residue classes; coprimality ensures multiplication by a is reversible.',
    ['a≡b (mod m) ⇒ aⁿ≡bⁿ (mod m)','a^(p−1)≡1 (mod p), p∤a'],
    'Find the remainder of 3¹⁰⁰ when divided by 7.',
    ['Since 3³=27≡−1 (mod 7), 3⁶≡1 (mod 7).','Write 100=6·16+4.','Thus 3¹⁰⁰≡3⁴=81≡4 (mod 7).'],
    '4',
    'Proof that the order divides every exponent giving residue 1',
    ['Let d be the least positive integer with aᵈ≡1 (mod m).','If aⁿ≡1, write n=qd+r with 0≤r<d.','Then 1≡aⁿ≡(aᵈ)^q aʳ≡aʳ.','Minimality of d forces r=0, hence d divides n.'],
    'The multiplicative order divides every positive exponent n for which aⁿ≡1 (mod m).',
    'If the order of a modulo m is d and aⁿ≡1 (mod m), what follows?',
    ['d divides n','n divides d','d=n²','No relation'],0
  ),
  olympiadConcept(
    'math-olymp-polynomial-roots','Polynomial roots, factor theorem and Vieta transformations',
    'Convert root information into coefficient identities and symmetric expressions.',
    'If P(r)=0, then (x−r) divides P(x). For a monic polynomial, the elementary symmetric sums of its roots determine its coefficients through Vieta’s formulas.',
    'A polynomial can be reconstructed from its roots by multiplying linear factors; expanding reveals the coefficient-root relationships.',
    ['P(r)=0 ⇔ (x−r)|P(x)','x²−sx+p=0 has root sum s and product p'],
    'A monic cubic has roots a,b,c. Express a²+b²+c² using its coefficients.',
    ['Let s=a+b+c and p=ab+bc+ca.','Use s²=a²+b²+c²+2p.','Therefore a²+b²+c²=s²−2p.'],
    'If x³−sx²+px−q has roots a,b,c, then a²+b²+c²=s²−2p.',
    'Derivation of Vieta’s root-sum and pair-sum identities',
    ['Expand (x−a)(x−b)(x−c).','The x² coefficient is −(a+b+c).','The x coefficient is ab+bc+ca.','Compare with x³−sx²+px−q to identify s and p.'],
    'The coefficient comparison gives a+b+c=s and ab+bc+ca=p, hence the square-sum identity.',
    'For roots with sum s and pairwise-product sum p, what is the sum of their squares?',
    ['s²−2p','s²+2p','p²−2s','s−p'],0
  ),
  olympiadConcept(
    'math-olymp-amgm-cauchy','AM–GM, Cauchy–Schwarz and equality analysis',
    'Prove sharp inequalities and identify equality cases rather than relying on pattern matching.',
    'For nonnegative reals xᵢ, their arithmetic mean is at least their geometric mean. Cauchy–Schwarz states (Σaᵢ²)(Σbᵢ²)≥(Σaᵢbᵢ)².',
    'Inequalities compare global aggregates; equality conditions identify when the bound is sharp.',
    ['(a₁+…+aₙ)/n ≥ (a₁…aₙ)^(1/n)','(Σaᵢ²)(Σbᵢ²) ≥ (Σaᵢbᵢ)²'],
    'For positive x,y,z with xyz=1, prove x+y+z≥3.',
    ['Apply AM–GM to x,y,z.','(x+y+z)/3≥(xyz)^(1/3).','Use xyz=1 to obtain x+y+z≥3.','Equality holds exactly when x=y=z=1.'],
    'x+y+z≥3, with equality iff x=y=z=1.',
    'Proof of the three-variable AM–GM inequality',
    ['For positive x,y,z, apply the two-variable AM–GM inequality to x and y: (x+y)/2≥√(xy).','Apply AM–GM to √(xy), √(xy), and z: (2√(xy)+z)/3≥(xy·z)^(1/3).','Since x+y≥2√(xy), it follows that (x+y+z)/3≥(xyz)^(1/3).'],
    'The arithmetic mean of three positive numbers is at least their geometric mean; equality requires all three equal.',
    'When does x+y+z≥3 hold with equality under xyz=1?',
    ['x=y=z=1','x=y only','Any positive triple','Never'],0
  ),
  olympiadConcept(
    'math-olymp-pigeonhole-extremal','Pigeonhole principle and extremal counting',
    'Turn existence claims into a capacity contradiction and sharpen them with ceiling bounds.',
    'If N objects are distributed among k boxes, some box contains at least ceil(N/k) objects.',
    'If every box contained fewer than ceil(N/k), the total capacity would be less than N, impossible.',
    ['max box occupancy ≥ ⌈N/k⌉'],
    'Show that among 25 integers, two have a difference divisible by 24.',
    ['Classify each integer by its remainder modulo 24.','There are 24 remainder classes and 25 integers.','By the pigeonhole principle, two integers share a remainder.','Their difference is divisible by 24.'],
    'Two of the integers differ by a multiple of 24.',
    'Proof of the general occupancy bound',
    ['Assume every one of k boxes contains at most ceil(N/k)−1 objects.','Then the total is at most k(ceil(N/k)−1), which is strictly less than N.','This contradicts the presence of N objects.'],
    'At least one box contains ceil(N/k) or more objects.',
    'When 31 objects are placed in 6 boxes, what minimum occupancy is guaranteed in some box?',
    ['6','5','4','31'],0
  ),
  olympiadConcept(
    'math-olymp-inclusion-exclusion','Inclusion–exclusion and double counting',
    'Count the same finite set in two ways and correct overlaps systematically.',
    'For finite sets A and B, |A∪B|=|A|+|B|−|A∩B|. Double counting evaluates one set of incidences by summing first over one index and then over the other.',
    'An incidence can be counted by the object it belongs to or by the category it belongs to; equality of the totals yields identities.',
    ['|A∪B|=|A|+|B|−|A∩B|','Σᵥ deg(v)=2|E|'],
    'A simple graph has 12 edges. Find the sum of its vertex degrees.',
    ['Count incidences (vertex, edge) by edges.','Each edge has exactly two endpoints, contributing two incidences.','There are 12 edges, so there are 24 incidences.'],
    'The degree sum is 24.',
    'Double-counting proof of the handshaking lemma',
    ['Form the set of incidences consisting of a vertex together with an edge touching it.','For a fixed vertex v, there are deg(v) incidences. Summing over vertices gives Σdeg(v).','For a fixed edge, there are exactly two endpoint incidences. Summing over edges gives 2|E|.','Both count the same finite set, so the two totals are equal.'],
    'For every finite undirected graph, Σᵥdeg(v)=2|E|.',
    'Why does the degree sum count each edge twice?',
    ['Every edge has two endpoints','Every edge has two directions','Every vertex has degree two','Each edge is a cycle'],0
  ),
  olympiadConcept(
    'math-olymp-invariants-parity','Parity, invariants and impossibility proofs',
    'Use preserved parity or residue classes to show that certain transformations cannot reach a target state.',
    'An invariant is a function of a state unchanged by every legal move. A parity invariant is an invariant considered modulo 2.',
    'If the initial and target states have different invariant values, no legal sequence can connect them.',
    ['I(T(s))=I(s) for every legal move T','even±even=even; odd±odd=even'],
    'A move changes two entries of an integer list by adding 1 to one and subtracting 1 from the other. Show that the sum of all entries is invariant.',
    ['Let the current sum be S.','The move changes the selected entries by +1 and −1.','The new sum is S+1−1=S.','Thus every move preserves the total sum.'],
    'The total sum is invariant.',
    'Proof that an invariant blocks reachability',
    ['Assume every legal move preserves I.','By induction on the number of moves, every state reachable from the initial state has the same I-value.','If the target has a different I-value, it cannot be reachable.'],
    'A target state with a different invariant value is unreachable.',
    'If every legal move preserves parity of a quantity, can a state with opposite parity be reached?',
    ['No','Always','Only after an even number of moves','Only if the quantity is positive'],0
  ),
  olympiadConcept(
    'math-olymp-functional-equations','Functional equations: substitutions, symmetry and injectivity',
    'Solve functional equations by choosing substitutions that expose symmetry, fixed points and injectivity.',
    'A functional equation constrains an unknown function through relations among its values. Injectivity means f(a)=f(b) implies a=b; surjectivity means every codomain value is attained.',
    'Substitute strategically chosen inputs such as 0, 1, x, −x, and expressions involving f(x), then compare the resulting equations.',
    ['f injective ⇔ f(a)=f(b) ⇒ a=b'],
    'Suppose f:R→R satisfies f(x+y)=f(x)+f(y) and is continuous at 0. Determine f(x).',
    ['Set y=0: f(x)=f(x)+f(0), so f(0)=0.','Additivity gives f(n)=n f(1) for integers n.','For rational r=m/n, n f(r)=f(nr)=f(m)=m f(1), so f(r)=r f(1).','For real x, choose rationals rₙ→x. Continuity at 0 and additivity imply continuity everywhere; hence f(x)=lim f(rₙ)=x f(1).'],
    'f(x)=cx for all real x, where c=f(1).',
    'Proof that additive continuity at zero implies linearity',
    ['From additivity, f(x+h)−f(x)=f(h).','As h→0, continuity at 0 gives f(h)→f(0)=0.','Thus f is continuous at every x.','Approximate any real x by rationals and use f(r)=r f(1) to conclude f(x)=x f(1).'],
    'Every additive function continuous at zero is linear over the real numbers.',
    'Which condition is enough, together with additivity, to force f(x)=cx on R?',
    ['Continuity at 0','Boundedness at one point only','f(1)=0 only','Oddness only'],0
  )
];

export const MATHEMATICS_OLYMPIAD_PROOF_DEPTH: ChapterAddition[] = [{
  subjectId: 'math',
  chapterId: 'math-ch-olympiad-proof-depth',
  examTracks: [...TRACKS],
  newChapter: {
    id: 'math-ch-olympiad-proof-depth',
    title: 'Mathematics Olympiad: Proof, Number Theory & Inequalities',
    sequenceOrder: 40,
    description: 'Proof-first advanced lessons in number theory, modular arithmetic, polynomial identities, inequalities, combinatorics, graph theory, invariants and functional equations.'
  },
  topics: concepts.map((item, index) => ({
    id: 'math-topic-olympiad-proof-' + (index + 1),
    title: item.title,
    description: item.summary,
    estimatedHours: 3,
    subtopics: [{
      id: 'math-sub-olympiad-proof-' + (index + 1),
      title: 'Theory, proof and challenge applications',
      description: item.summary,
      concepts: [item]
    }]
  }))
}];
