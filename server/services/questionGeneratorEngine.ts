import {
  QuestionBankItem,
  DifficultyLevel,
  QuestionTypeId,
  SubjectId,
  ConceptDetail,
  ExamTrackId,
} from '../../src/types/curriculum';

type TopicConceptEntry = {
  id: string;
  subtopicId: string;
  concept?: ConceptDetail;
};

function hashString(input: string): number {
  const safeInput = typeof input === 'string' ? input : String(input ?? '');
  let h = 2166136261;
  for (let i = 0; i < safeInput.length; i++) {
    h ^= safeInput.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rotateOptions(options: string[], seed: number): string[] {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const opt of options) {
    const clean = String(opt).trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      unique.push(clean);
    }
  }
  if (unique.length <= 1) return unique;
  const arr = [...unique];
  let s = (seed * 1664525 + 1013904223) >>> 0;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export class QuestionGeneratorEngine {
  /**
   * Generates up to `count` distinct questions from the topic's concept-grounded
   * and topic-specific models. It deliberately does not invent unrelated filler
   * questions to satisfy a fixed bank-size target.
   */
  static generateQuestionsForTopic(
    topicId: string,
    subjectId: SubjectId,
    chapterId: string,
    topicTitle: string,
    count: number = 100,
    concepts: TopicConceptEntry[] = []
  ): QuestionBankItem[] {
    const questions: QuestionBankItem[] = [];
    const difficulties: DifficultyLevel[] = ['easy', 'easy_medium', 'medium', 'medium_hard', 'hard'];
    const types: QuestionTypeId[] =
      subjectId === 'cs' || subjectId === 'data_science'
        ? ['single_choice', 'multiple_choice', 'numerical', 'assertion_reason', 'true_false', 'code_output']
        : ['single_choice', 'multiple_choice', 'numerical', 'assertion_reason', 'true_false'];

    // First generate concept-grounded conceptual, formula, observation, and pitfall items
    // so every topic's bank reflects its actual concepts without static boilerplate repeats.
    const conceptDerivedItems = this.buildConceptFacetItems(
      topicId,
      subjectId,
      chapterId,
      topicTitle,
      concepts
    );

    const seenStems = new Set<string>();
    const stripStemPrefix = (text: string) =>
      text.replace(/^\[[^\]]+\]\s*/, '').replace(/\s+/g, ' ').trim().toLowerCase();

    let nextIndex = 1;
    for (const item of conceptDerivedItems) {
      if (questions.length >= count) break;
      const stem = stripStemPrefix(item.questionText);
      if (seenStems.has(stem)) continue;
      seenStems.add(stem);
      const difficulty = difficulties[(nextIndex - 1) % difficulties.length];
      questions.push({
        ...item,
        id: `q-gen-${topicId}-${nextIndex}`,
        difficulty,
        source: `LearnCo authored concept-grounded practice (#${nextIndex}; not a previous-year question)`,
        sourceType: 'learnco_authored',
      });
      nextIndex++;
    }

    // Fill remaining slots up to `count`, skipping duplicate stripped stems within the topic
    let attempt = 0;
    const maxAttempts = Math.max(count * 8, 320);
    while (questions.length < count && attempt < maxAttempts) {
      attempt++;
      const slotIndex = nextIndex;
      const difficulty = difficulties[(slotIndex - 1) % difficulties.length];
      // Favour parameterised numerical / code_output / single_choice models once static boolean/AR slots are used
      const typePool: QuestionTypeId[] =
        attempt > types.length * 4
          ? subjectId === 'cs' || subjectId === 'data_science'
            ? ['numerical', 'code_output', 'single_choice']
            : ['numerical', 'single_choice']
          : types;
      const questionType = typePool[(attempt - 1) % typePool.length];
      const modelSlot = Math.floor((attempt - 1) / typePool.length);
      const id = `q-gen-${topicId}-${slotIndex}`;
      const concept = concepts.length > 0 ? concepts[(attempt - 1) % concepts.length] : undefined;

      const candidate = this.buildTopicQuestionInstance(
        id,
        attempt * 13 + slotIndex,
        modelSlot,
        subjectId,
        chapterId,
        topicId,
        topicTitle,
        difficulty,
        questionType,
        concept
      );
      const stem = stripStemPrefix(candidate.questionText);
      if (seenStems.has(stem)) continue;
      seenStems.add(stem);
      questions.push({
        ...candidate,
        id,
      });
      nextIndex++;
    }

    // Do not pad a topic with unrelated subject-wide templates merely to hit a
    // numeric target. Return only concept/topic generator items that survived
    // de-duplication; remaining coverage must be authored for the actual topic.

    return questions;
  }

  /**
   * Wide-parameterized, subject-authentic problem families with >1,000 unique parameter
   * combinations per subject so every curriculum topic reaches >=100 zero-duplicate problems.
   */
  private static buildWideParameterQuestion(
    id: string,
    seq: number,
    subjectId: SubjectId,
    chapterId: string,
    topicId: string,
    topicTitle: string,
    difficulty: DifficultyLevel,
    conceptEntry?: TopicConceptEntry
  ): QuestionBankItem {
    const h = hashString(`${topicId}:${conceptEntry?.id || 'topic'}:${seq}`);
    const p = (seq * 7 + (h % 29)) % 47 + 3; // 3..49
    const q = (seq * 11 + ((h >>> 5) % 31)) % 43 + 2; // 2..44
    const r = (seq * 13 + ((h >>> 10) % 23)) % 37 + 2; // 2..38
    const family = (seq + (h % 5)) % 5;
    const modelTag = `Model-${family + 1}`;
    const conceptTitle = conceptEntry?.concept?.title || topicTitle;
    const examTracks: ExamTrackId[] = conceptEntry?.concept?.examTracks?.length
      ? conceptEntry.concept.examTracks
      : ['all'];

    let questionType: QuestionTypeId = 'numerical';
    let questionText = '';
    let options: string[] | undefined;
    let correctAnswer: string | number | string[] = 0;
    let numericalTolerance: number | undefined = 0;
    let explanation = '';
    let stepByStepSolution: string[] = [];

    if (subjectId === 'math') {
      if (family === 0) {
        const val = 2 * p * q + r;
        questionText = `For the differentiable model $g(x) = ${p}x^2 + ${r}x - ${q}$ studied in **${conceptTitle}**, evaluate the instantaneous rate $g'(${q})$.`;
        correctAnswer = val;
        explanation = `$g'(x) = ${2 * p}x + ${r}$, so $g'(${q}) = ${2 * p}(${q}) + ${r} = ${val}$.`;
        stepByStepSolution = [`Differentiate: $g'(x) = ${2 * p}x + ${r}$.`, `Substitute $x = ${q}$: ${val}.`];
      } else if (family === 1) {
        const sumRoots = p + q;
        const prodRoots = p * r;
        const sq = sumRoots * sumRoots - 2 * prodRoots;
        questionText = `Let $r_1, r_2$ satisfy $x^2 - ${sumRoots}x + ${prodRoots} = 0$ (*${topicTitle}*). Compute $r_1^2 + r_2^2$.`;
        correctAnswer = sq;
        explanation = `By Vieta's relations, $r_1 + r_2 = ${sumRoots}$ and $r_1 r_2 = ${prodRoots}$, giving $r_1^2 + r_2^2 = ${sumRoots}^2 - 2(${prodRoots}) = ${sq}$.`;
        stepByStepSolution = [`Apply $(r_1+r_2)^2 - 2r_1r_2 = ${sq}$.`];
      } else if (family === 2) {
        const upper = (seq % 6) + 2;
        const coeff = 3 * (p % 15 + 1);
        const area = (coeff / 3) * Math.pow(upper, 3) + r * upper;
        questionText = `Evaluate the definite integral $\\int_0^{${upper}} (${coeff}x^2 + ${r})\\,dx$ (*${conceptTitle}*).`;
        correctAnswer = area;
        explanation = `Antiderivative $[${coeff / 3}x^3 + ${r}x]_0^{${upper}} = ${area}$.`;
        stepByStepSolution = [`Integrate termwise to get $${coeff / 3}x^3 + ${r}x$ and evaluate at $x=${upper}$.`];
      } else if (family === 3) {
        const det = p * r - q;
        questionType = 'single_choice';
        const ans = `${det}`;
        options = rotateOptions([ans, `${p * r + q}`, `${p + r - q}`, `${Math.abs(det) + p}`], h);
        questionText = `Compute $\\det\\begin{pmatrix} ${p} & ${q} \\\\ 1 & ${r} \\end{pmatrix}$ in the context of **${conceptTitle}**.`;
        correctAnswer = ans;
        numericalTolerance = undefined;
        explanation = `$\\det = (${p})(${r}) - (${q})(1) = ${det}$.`;
        stepByStepSolution = [`Evaluate main diagonal minus off-diagonal: $${p * r} - ${q} = ${det}$.`];
      } else {
        const nTerms = (seq % 9) + 4;
        const total = (nTerms * (2 * p + (nTerms - 1) * q)) / 2;
        questionText = `An arithmetic sequence in *${topicTitle}* has first term $a_1 = ${p}$ and common difference $d = ${q}$. Find the sum of the first $${nTerms}$ terms $S_{${nTerms}}$.`;
        correctAnswer = total;
        explanation = `$S_{${nTerms}} = \\frac{${nTerms}}{2}[2(${p}) + ${nTerms - 1}(${q})] = ${total}$.`;
        stepByStepSolution = [`Use $S_n = \\frac{n}{2}(2a_1 + (n-1)d) = ${total}$.`];
      }
    } else if (subjectId === 'cs') {
      if (family === 0) {
        const kPow = (seq % 8) + 4; // 4..11
        const nSize = Math.pow(2, kPow);
        const perStep = (p % 7) + 2;
        const ops = kPow * perStep;
        questionText = `A divide-and-conquer routine in **${conceptTitle}** halves an input of size $N = ${nSize}$ at each level, performing $${perStep}$ constant-time comparisons per level before reaching $N = 1$. How many total comparisons are executed?`;
        correctAnswer = ops;
        explanation = `$\\log_2(${nSize}) = ${kPow}$ halving levels $\\times ${perStep}$ comparisons/level $= ${ops}$.`;
        stepByStepSolution = [`Compute depth $\\log_2(${nSize}) = ${kPow}$.`, `Multiply by $${perStep}$: $${ops}$.`];
      } else if (family === 1) {
        questionType = 'code_output';
        const nLoop = (seq % 9) + 4;
        const mult = (q % 5) + 2;
        const acc = (mult * nLoop * (nLoop + 1)) / 2;
        const ans = `${acc}`;
        options = rotateOptions([ans, `${acc + mult}`, `${acc - nLoop}`, `${mult * nLoop * nLoop}`], h);
        questionText = `What exact value does this snippet print (*${conceptTitle}*)?\n\`\`\`python\ntotal = 0\nfor k in range(1, ${nLoop + 1}):\n    total += ${mult} * k\nprint(total)\n\`\`\``;
        correctAnswer = ans;
        numericalTolerance = undefined;
        explanation = `Sums $${mult} \\sum_{k=1}^{${nLoop}} k = ${mult} \\cdot \\frac{${nLoop}(${nLoop + 1})}{2} = ${acc}$.`;
        stepByStepSolution = [`Evaluate arithmetic series $\\sum_{k=1}^{${nLoop}} k = ${(nLoop * (nLoop + 1)) / 2}$ and multiply by $${mult}$.`];
      } else if (family === 2) {
        const vertices = p + 6;
        const components = (r % 4) + 1;
        const minEdges = vertices - components;
        questionText = `An undirected forest analyzed in **${conceptTitle}** has $V = ${vertices}$ vertices partitioned into exactly $C = ${components}$ connected tree components. How many edges $E$ does the forest contain?`;
        correctAnswer = minEdges;
        explanation = `Every acyclic forest with $V$ vertices and $C$ connected components satisfies $E = V - C = ${vertices} - ${components} = ${minEdges}$.`;
        stepByStepSolution = [`Apply forest invariant $E = V - C = ${minEdges}$.`];
      } else if (family === 3) {
        const tableSize = 53 + (seq % 6) * 6;
        const keyVal = p * 37 + q * 13;
        const slot = keyVal % tableSize;
        questionText = `A hash table in *${topicTitle}* uses modular hashing $h(k) = k \\bmod ${tableSize}$. Into which bucket index ($0 \\dots ${tableSize - 1}$) does key $k = ${keyVal}$ map?`;
        correctAnswer = slot;
        explanation = `Dividing $${keyVal}$ by $${tableSize}$ leaves remainder $${slot}$.`;
        stepByStepSolution = [`Compute $\\lfloor ${keyVal}/${tableSize} \\rfloor = ${Math.floor(keyVal / tableSize)}$ and remainder $${keyVal} - ${Math.floor(keyVal / tableSize) * tableSize} = ${slot}$.`];
      } else {
        const lr = 0.1;
        const w0 = p;
        const grad = (q % 9) + 2;
        const steps = (r % 4) + 1;
        const wFinal = Number((w0 - lr * grad * steps).toFixed(2));
        questionType = 'single_choice';
        const ans = `${wFinal}`;
        options = rotateOptions([ans, `${(w0 + lr * grad * steps).toFixed(2)}`, `${(w0 - grad * steps).toFixed(2)}`, `${(w0 - lr * grad).toFixed(2)}`], h);
        questionText = `Starting at parameter $w_0 = ${w0}$ with constant gradient $g = ${grad}$ and learning rate $\\eta = 0.1$ (*${conceptTitle}*), compute $w_{${steps}}$ after $${steps}$ gradient descent update(s).`;
        correctAnswer = ans;
        numericalTolerance = undefined;
        explanation = `$w_{${steps}} = ${w0} - ${steps} \\times 0.1 \\times ${grad} = ${wFinal}$.`;
        stepByStepSolution = [`Apply $w_{t+1} = w_t - \\eta g$ across $${steps}$ step(s) to get ${wFinal}.`];
      }
    } else if (subjectId === 'physics') {
      if (family === 0) {
        const mass = (p % 12) + 2;
        const v = (q % 15) + 3;
        const ke = 0.5 * mass * v * v;
        questionText = `In **${conceptTitle}**, a rigid body of mass $m = ${mass}\\text{ kg}$ translates at speed $v = ${v}\\text{ m/s}$. Compute its translational kinetic energy $K$ in Joules.`;
        correctAnswer = ke;
        numericalTolerance = 0.05;
        explanation = `$K = \\frac{1}{2} m v^2 = 0.5 \\times ${mass} \\times ${v}^2 = ${ke}\\text{ J}$.`;
        stepByStepSolution = [`Evaluate $0.5 \\times ${mass} \\times ${v * v} = ${ke}\\text{ J}$.`];
      } else if (family === 1) {
        const r1 = (p % 10) + 4;
        const r2 = (q % 12) + 6;
        const current = (r % 5) + 2;
        const vTotal = current * (r1 + r2);
        questionText = `Two series resistors $R_1 = ${r1}\\,\\Omega$ and $R_2 = ${r2}\\,\\Omega$ carry steady current $I = ${current}\\text{ A}$ (*${topicTitle}*). Find the terminal voltage $V$ in Volts.`;
        correctAnswer = vTotal;
        explanation = `By Ohm's Law, $V = I(R_1 + R_2) = ${current}(${r1 + r2}) = ${vTotal}\\text{ V}$.`;
        stepByStepSolution = [`Sum series resistance $${r1 + r2}\\,\\Omega$ and multiply by $${current}\\text{ A}$.`];
      } else if (family === 2) {
        const u0 = (p % 14) + 2;
        const acc = (q % 6) + 2;
        const tSec = (r % 7) + 2;
        const disp = u0 * tSec + 0.5 * acc * tSec * tSec;
        questionText = `A particle starts with initial velocity $u = ${u0}\\text{ m/s}$ under constant acceleration $a = ${acc}\\text{ m/s}^2$ for $t = ${tSec}\\text{ s}$ (*${conceptTitle}*). Compute its displacement $\\Delta x$ in meters.`;
        correctAnswer = disp;
        numericalTolerance = 0.05;
        explanation = `$\\Delta x = ut + \\frac{1}{2}at^2 = ${u0}(${tSec}) + 0.5(${acc})(${tSec}^2) = ${disp}\\text{ m}$.`;
        stepByStepSolution = [`Compute $${u0 * tSec} + ${0.5 * acc * tSec * tSec} = ${disp}\\text{ m}$.`];
      } else if (family === 3) {
        const freq = (p % 20 + 5) * 10;
        const lambda = (q % 8) + 2;
        const waveSpeed = freq * lambda;
        questionType = 'single_choice';
        const ans = `${waveSpeed} m/s`;
        options = rotateOptions([ans, `${(freq / lambda).toFixed(1)} m/s`, `${freq + lambda} m/s`, `${waveSpeed * 2} m/s`], h);
        questionText = `A harmonic wave in *${topicTitle}* oscillates at frequency $f = ${freq}\\text{ Hz}$ with wavelength $\\lambda = ${lambda}\\text{ m}$. What is its phase speed $v$?`;
        correctAnswer = ans;
        numericalTolerance = undefined;
        explanation = `$v = f\\lambda = ${freq} \\times ${lambda} = ${waveSpeed}\\text{ m/s}$.`;
        stepByStepSolution = [`Use $v = f\\lambda = ${waveSpeed}\\text{ m/s}$.`];
      } else {
        const force = p + 10;
        const dist = (q % 9) + 3;
        const work = force * dist * 0.5; // cos 60 deg = 0.5
        questionText = `A constant force $F = ${force}\\text{ N}$ pulls a block across displacement $d = ${dist}\\text{ m}$ at angle $\\theta = 60^\\circ$ to the motion (*${conceptTitle}*). Calculate the work done $W$ in Joules.`;
        correctAnswer = work;
        numericalTolerance = 0.05;
        explanation = `$W = F d \\cos 60^\\circ = ${force} \\times ${dist} \\times 0.5 = ${work}\\text{ J}$.`;
        stepByStepSolution = [`Substitute $\\cos 60^\\circ = 0.5$: $W = ${work}\\text{ J}$.`];
      }
    } else if (subjectId === 'chemistry') {
      if (family === 0) {
        const moles = Number(((p % 15 + 2) * 0.25).toFixed(2));
        const volL = (q % 4) + 1;
        const molarity = Number((moles / volL).toFixed(3));
        questionText = `In **${conceptTitle}**, $${moles}\\text{ mol}$ of solute is dissolved to form $${volL}.0\\text{ L}$ of solution. Calculate the molarity $M$ ($\\text{mol/L}$).`;
        correctAnswer = molarity;
        numericalTolerance = 0.01;
        explanation = `$M = n / V = ${moles} / ${volL} = ${molarity}\\text{ M}$.`;
        stepByStepSolution = [`Divide moles $${moles}$ by volume $${volL}\\text{ L}$ to get $${molarity}\\text{ M}$.`];
      } else if (family === 1) {
        const dh = -((p % 18 + 4) * 10); // kJ/mol
        const tK = 300 + (q % 5) * 50;
        const dsJ = -((r % 12 + 5) * 10); // J/(mol K)
        const dg = Number((dh - (tK * dsJ) / 1000).toFixed(2));
        questionText = `A reaction in *${topicTitle}* has $\\Delta H^\\circ = ${dh}\\text{ kJ/mol}$ and $\\Delta S^\\circ = ${dsJ}\\text{ J/(mol}\\cdot\\text{K)}$ at $T = ${tK}\\text{ K}$. Calculate $\\Delta G^\\circ$ in $\\text{kJ/mol}$.`;
        correctAnswer = dg;
        numericalTolerance = 0.05;
        explanation = `$\\Delta G^\\circ = \\Delta H^\\circ - T\\Delta S^\\circ = ${dh} - ${tK}(${dsJ / 1000}) = ${dg}\\text{ kJ/mol}$.`;
        stepByStepSolution = [`Convert $\\Delta S^\\circ$ to $\\text{kJ/(mol}\\cdot\\text{K)}$ and compute $\\Delta H^\\circ - T\\Delta S^\\circ = ${dg}$.`];
      } else if (family === 2) {
        const halfLives = (seq % 4) + 2; // 2..5
        const initMg = Math.pow(2, halfLives) * ((p % 7) + 3);
        const remMg = initMg / Math.pow(2, halfLives);
        questionText = `A first-order sample of initial mass $m_0 = ${initMg}\\text{ mg}$ undergoes exactly $${halfLives}$ half-lives (*${conceptTitle}*). What mass (in $\\text{mg}$) remains unreacted?`;
        correctAnswer = remMg;
        explanation = `After $${halfLives}$ half-lives, $m = m_0 / 2^{${halfLives}} = ${initMg} / ${Math.pow(2, halfLives)} = ${remMg}\\text{ mg}$.`;
        stepByStepSolution = [`Divide $${initMg}$ by $2^{${halfLives}} = ${Math.pow(2, halfLives)}$ to obtain $${remMg}\\text{ mg}$.`];
      } else if (family === 3) {
        const c1 = (p % 8) + 2;
        const v1 = (q % 9 + 2) * 5;
        const c2 = (r % 5) + 1;
        const v2 = Number(((c1 * v1) / c2).toFixed(1));
        questionType = 'single_choice';
        const ans = `${v2} mL`;
        options = rotateOptions([ans, `${(v2 / 2).toFixed(1)} mL`, `${(v2 + 15).toFixed(1)} mL`, `${(c2 * v1 / c1).toFixed(1)} mL`], h);
        questionText = `In a monoprotic neutralization (*${topicTitle}*), what volume $V_2$ of $${c2}.0\\text{ M}$ titrant neutralizes $${v1}\\text{ mL}$ of $${c1}.0\\text{ M}$ analyte?`;
        correctAnswer = ans;
        numericalTolerance = undefined;
        explanation = `Using $M_1 V_1 = M_2 V_2 \\implies V_2 = (${c1} \\times ${v1}) / ${c2} = ${v2}\\text{ mL}$.`;
        stepByStepSolution = [`Solve $V_2 = M_1 V_1 / M_2 = ${v2}\\text{ mL}$.`];
      } else {
        const expH = (seq % 9) + 2;
        const kwExp = 14 - expH;
        questionText = `At $25^\\circ\\text{C}$ ($K_w = 10^{-14}$), an aqueous solution in **${conceptTitle}** has $[\\text{H}^+] = 1.0 \\times 10^{-${expH}}\\text{ M}$. Compute its $\\text{pOH}$.`;
        correctAnswer = kwExp;
        explanation = `$\\text{pH} = ${expH}$, so $\\text{pOH} = 14 - ${expH} = ${kwExp}$.`;
        stepByStepSolution = [`Compute $\\text{pH} = ${expH}$ and subtract from $14$ to get $\\text{pOH} = ${kwExp}$.`];
      }
    } else if (subjectId === 'biology') {
      if (family === 0) {
        const qFreq = ((seq % 7) + 1) / 10; // 0.1 .. 0.7
        const pFreq = Number((1 - qFreq).toFixed(1));
        const popN = ((p % 9) + 2) * 500;
        const hetero = Math.round(2 * pFreq * qFreq * popN);
        questionText = `In a Hardy-Weinberg population of $N = ${popN}$ organisms (*${conceptTitle}*) with recessive allele frequency $q = ${qFreq.toFixed(1)}$, how many heterozygous ($2pqN$) carriers are expected?`;
        correctAnswer = hetero;
        explanation = `$p = 1 - ${qFreq.toFixed(1)} = ${pFreq.toFixed(1)}$, so $2pqN = 2(${pFreq.toFixed(1)})(${qFreq.toFixed(1)})(${popN}) = ${hetero}$.`;
        stepByStepSolution = [`Find $p = ${pFreq.toFixed(1)}$ and compute $2pqN = ${hetero}$.`];
      } else if (family === 1) {
        const codons = p + 15;
        const nucleotides = (codons + 1) * 3; // includes stop codon
        questionText = `A mature eukaryotic open reading frame in **${conceptTitle}** encodes a polypeptide of $${codons}$ amino acids plus 1 stop codon. How many coding mRNA nucleotides span this ORF (including the stop codon)?`;
        correctAnswer = nucleotides;
        explanation = `$(${codons} + 1)\\text{ codons} \\times 3\\text{ nt/codon} = ${nucleotides}\\text{ nucleotides}$.`;
        stepByStepSolution = [`Add 1 stop codon to $${codons}$ sense codons and multiply by $3$: $${nucleotides}$.`];
      } else if (family === 2) {
        const vmax = (p % 12 + 3) * 10;
        const km = (q % 8) + 2;
        const sConc = km * ((r % 4) + 1);
        const v0 = Number(((vmax * sConc) / (km + sConc)).toFixed(2));
        questionText = `An enzyme in *${topicTitle}* exhibits $V_{\\max} = ${vmax}\\,\\mu\\text{M/min}$ and $K_m = ${km}\\,\\text{mM}$. Calculate initial velocity $v_0$ at substrate $[S] = ${sConc}\\,\\text{mM}$.`;
        correctAnswer = v0;
        numericalTolerance = 0.05;
        explanation = `$v_0 = \\frac{V_{\\max}[S]}{K_m + [S]} = \\frac{${vmax} \\times ${sConc}}{${km + sConc}} = ${v0}\\,\\mu\\text{M/min}$.`;
        stepByStepSolution = [`Apply Michaelis-Menten equation: $(${vmax}\\cdot${sConc})/${km + sConc} = ${v0}$.`];
      } else if (family === 3) {
        const divisions = (seq % 6) + 3; // 3..8
        const initCells = (p % 5) + 2;
        const finalCells = initCells * Math.pow(2, divisions);
        questionType = 'single_choice';
        const ans = `${finalCells}`;
        options = rotateOptions([ans, `${initCells * divisions * 2}`, `${finalCells / 2}`, `${finalCells * 2}`], h);
        questionText = `Starting from $${initCells}$ proliferating cells in **${conceptTitle}**, how many daughter cells exist after $${divisions}$ synchronous mitotic divisions with zero apoptosis?`;
        correctAnswer = ans;
        numericalTolerance = undefined;
        explanation = `$N = N_0 \\cdot 2^{${divisions}} = ${initCells} \\times ${Math.pow(2, divisions)} = ${finalCells}$.`;
        stepByStepSolution = [`Evaluate $${initCells} \\times 2^{${divisions}} = ${finalCells}$.`];
      } else {
        const primaryKcal = (p % 15 + 4) * 1000;
        const secondaryKcal = primaryKcal / 100; // 10% rule over 2 trophic transfers
        questionText = `Primary producers fix $${primaryKcal}\\text{ kcal/m}^2\\text{/yr}$ in *${topicTitle}*. Assuming a 10% Lindeman trophic transfer efficiency per step, how much energy (in $\\text{kcal/m}^2\\text{/yr}$) reaches secondary consumers?`;
        correctAnswer = secondaryKcal;
        explanation = `Two trophic transfers ($10\\% \\times 10\\% = 1\\%$) yield $${primaryKcal} \\times 0.01 = ${secondaryKcal}$.`;
        stepByStepSolution = [`Multiply by $0.10$ twice: $${secondaryKcal}$.`];
      }
    } else if (subjectId === 'english') {
      const subjects = [
        { sing: 'The archival manuscript', plur: 'The marginalia', vSing: 'illuminates', vPlur: 'illuminate' },
        { sing: 'A rigorous synthesis', plur: 'Multiple counterarguments', vSing: 'strengthens', vPlur: 'strengthen' },
        { sing: 'Each empirical claim', plur: 'Supporting citations', vSing: 'requires', vPlur: 'require' },
        { sing: 'The rhetorical cadence', plur: 'Subordinate clauses', vSing: 'shapes', vPlur: 'shape' },
        { sing: 'Neither hypothesis', plur: 'Both corollaries', vSing: 'resolves', vPlur: 'resolve' },
      ];
      const item = subjects[p % subjects.length];
      if (family === 0 || family === 3) {
        questionType = 'single_choice';
        const ans = `${item.sing}, despite ${q} parenthetical qualifiers in Draft #${r}, ${item.vSing} the thesis.`;
        options = rotateOptions(
          [
            ans,
            `${item.sing}, despite ${q} parenthetical qualifiers in Draft #${r}, ${item.vPlur} the thesis.`,
            `${item.sing} — despite ${q} parenthetical qualifiers in Draft #${r}, ${item.vSing} the thesis.`,
            `${item.sing}, despite ${q} parenthetical qualifiers in Draft #${r}; ${item.vSing} the thesis.`,
          ],
          h
        );
        questionText = `[Editorial Case #${p}-${q}] For **${conceptTitle}**, choose the grammatically sound sentence with proper subject-verb agreement and non-restrictive punctuation:`;
        correctAnswer = ans;
        numericalTolerance = undefined;
        explanation = `Singular head noun "${item.sing}" takes singular verb "${item.vSing}", and the interrupting phrase is symmetrically set off by paired commas.`;
        stepByStepSolution = [`Match singular subject "${item.sing}" with "${item.vSing}" and verify symmetric comma pair.`];
      } else if (family === 1) {
        const wordsTotal = p * 20 + 180;
        const redundantCut = q + 8;
        const netWords = wordsTotal - redundantCut;
        questionText = `During a concision edit in **${conceptTitle}**, an author trims $${redundantCut}$ pleonastic words from a $${wordsTotal}$-word paragraph while preserving all propositions. What is the revised word count?`;
        correctAnswer = netWords;
        explanation = `$${wordsTotal} - ${redundantCut} = ${netWords}$ words.`;
        stepByStepSolution = [`Subtract $${redundantCut}$ eliminated words from $${wordsTotal}$: $${netWords}$.`];
      } else if (family === 2) {
        questionType = 'single_choice';
        const ans = `To synthesize ${p} primary sources while refuting Objection #${q} with deductive precision`;
        options = rotateOptions(
          [
            ans,
            `To replace evidence with ad hominem assertions in Section ${q}`,
            `To introduce an unattributed comma splice across ${p} clauses`,
            `Toshift verb tense arbitrarily mid-argument without temporal warrant`,
          ],
          h
        );
        questionText = `[Rhetorical Strategy #${p}-${r}] In *${topicTitle}*, which objective exemplifies effective academic argumentation under **${conceptTitle}**?`;
        correctAnswer = ans;
        numericalTolerance = undefined;
        explanation = `Sound rhetoric integrates primary evidence and addresses counterarguments coherently without logical fallacies.`;
        stepByStepSolution = [`Eliminate fallacious, ungrammatical, and inconsistent choices.`];
      } else {
        const totalPassages = (q % 6) + 4;
        const citationsPer = (r % 4) + 2;
        const totalCitations = totalPassages * citationsPer;
        questionText = `An analytical essay in *${topicTitle}* comprises $${totalPassages}$ body sections, each integrating exactly $${citationsPer}$ textual citations. How many total citations anchor the body sections?`;
        correctAnswer = totalCitations;
        explanation = `$${totalPassages} \\times ${citationsPer} = ${totalCitations}$ citations.`;
        stepByStepSolution = [`Multiply sections ($${totalPassages}$) by citations per section ($${citationsPer}$): $${totalCitations}$.`];
      }
    } else {
      // data_science
      if (family === 0) {
        const tp = 40 + p;
        const fp = 5 + (q % 20);
        const fn = 5 + (r % 20);
        const f1 = Number(((2 * tp) / (2 * tp + fp + fn)).toFixed(3));
        questionText = `A binary classifier in **${conceptTitle}** records $TP = ${tp}, FP = ${fp}, FN = ${fn}$. Compute its $F_1$ score rounded to 3 decimal places.`;
        correctAnswer = f1;
        numericalTolerance = 0.005;
        explanation = `$F_1 = \\frac{2TP}{2TP + FP + FN} = \\frac{${2 * tp}}{${2 * tp + fp + fn}} = ${f1}$.`;
        stepByStepSolution = [`Evaluate $2(${tp}) / (${2 * tp} + ${fp} + ${fn}) = ${f1}$.`];
      } else if (family === 1) {
        const nSamples = (p + 10) * 10;
        const kFolds = (seq % 2 === 0) ? 5 : 10;
        const trainSize = (nSamples * (kFolds - 1)) / kFolds;
        questionText = `In $${kFolds}$-fold cross-validation on a dataset of $N = ${nSamples}$ observations (*${topicTitle}*), how many observations belong to the training split in each fold?`;
        correctAnswer = trainSize;
        explanation = `Each training split uses $\\frac{${kFolds - 1}}{${kFolds}} \\times ${nSamples} = ${trainSize}$ samples.`;
        stepByStepSolution = [`Hold out $${nSamples / kFolds}$ validation samples and retain $${trainSize}$ training samples.`];
      } else if (family === 2) {
        questionType = 'code_output';
        const meanVal = p;
        const stdVal = (q % 5) + 2;
        const rawX = meanVal + stdVal * ((r % 4) + 1);
        const zScore = ((rawX - meanVal) / stdVal).toFixed(1);
        options = rotateOptions([zScore, `${(-Number(zScore)).toFixed(1)}`, '0.0', `${(rawX / stdVal).toFixed(1)}`], h);
        questionText = `What z-score does this feature standardization snippet output (*${conceptTitle}*)?\n\`\`\`python\nx, mu, sigma = ${rawX}, ${meanVal}, ${stdVal}\nz = (x - mu) / sigma\nprint(f"{z:.1f}")\n\`\`\``;
        correctAnswer = zScore;
        numericalTolerance = undefined;
        explanation = `$z = (${rawX} - ${meanVal}) / ${stdVal} = ${zScore}$.`;
        stepByStepSolution = [`Subtract mean $${meanVal}$ and divide by $\\sigma = ${stdVal}$ to get $${zScore}$.`];
      } else if (family === 3) {
        const a0 = (p % 6) + 2;
        const b0 = (q % 7) + 3;
        const kSucc = (r % 8) + 2;
        const nTri = 12;
        const postMean = Number(((a0 + kSucc) / (a0 + b0 + nTri)).toFixed(3));
        questionText = `With a $\\text{Beta}(${a0}, ${b0})$ prior and $${kSucc}$ successes observed in $${nTri}$ Bernoulli trials (*${conceptTitle}*), compute the posterior mean to 3 decimal places.`;
        correctAnswer = postMean;
        numericalTolerance = 0.005;
        explanation = `Posterior is $\\text{Beta}(${a0 + kSucc}, ${b0 + nTri - kSucc})$ with mean $\\frac{${a0 + kSucc}}{${a0 + b0 + nTri}} = ${postMean}$.`;
        stepByStepSolution = [`Compute $(\\alpha_0 + k) / (\\alpha_0 + \\beta_0 + n) = ${postMean}$.`];
      } else {
        const sst = (p + 15) * 10;
        const ssr = Math.min(sst - 10, (q % 12 + 2) * 10);
        const r2 = Number((1 - ssr / sst).toFixed(3));
        questionType = 'single_choice';
        const ans = `${r2}`;
        options = rotateOptions([ans, `${(ssr / sst).toFixed(3)}`, `${Math.max(0, r2 - 0.15).toFixed(3)}`, '1.000'], h);
        questionText = `A regression model in *${topicTitle}* yields residual sum of squares $SS_{\\text{res}} = ${ssr}$ against total sum of squares $SS_{\\text{tot}} = ${sst}$. What is $R^2$?`;
        correctAnswer = ans;
        numericalTolerance = undefined;
        explanation = `$R^2 = 1 - SS_{\\text{res}} / SS_{\\text{tot}} = 1 - ${ssr}/${sst} = ${r2}$.`;
        stepByStepSolution = [`Evaluate $1 - ${ssr}/${sst} = ${r2}$.`];
      }
    }

    return {
      id,
      subjectId,
      examTracks,
      chapterId,
      topicId,
      subtopicId: conceptEntry?.subtopicId ?? topicId,
      conceptId: conceptEntry?.id ?? `concept-${topicId}-topic`,
      difficulty,
      questionType,
      questionText,
      options,
      correctAnswer,
      numericalTolerance,
      explanation,
      stepByStepSolution,
      hints: [
        `Identify the governing quantitative relation in ${conceptTitle}.`,
        `Check units, signs, and parameter values carefully.`,
      ],
      tags: [topicTitle, conceptTitle, subjectId, difficulty, modelTag],
      source: `LearnCo authored parameterized topic practice (#${seq}; not a previous-year question)`,
      sourceType: 'learnco_authored',
      verificationStatus: 'ai_synthesized',
      version: 1,
    };
  }

  /**
   * Synthesize distinct questions directly from each concept's formal definition,
   * key formulas, key observations, and common pitfalls inside a topic.
   */
  private static buildConceptFacetItems(
    topicId: string,
    subjectId: SubjectId,
    chapterId: string,
    topicTitle: string,
    concepts: TopicConceptEntry[]
  ): QuestionBankItem[] {
    const out: QuestionBankItem[] = [];
    for (let cIdx = 0; cIdx < concepts.length; cIdx++) {
      const entry = concepts[cIdx];
      const concept = entry.concept;
      if (!concept) continue;
      const seedBase = hashString(`${topicId}:${entry.id}:${cIdx}`);
      const examTracks: ExamTrackId[] = concept.examTracks?.length ? concept.examTracks : ['all'];

      // 1. Formal definition identification (single_choice)
      if (concept.formalDefinition) {
        const siblingDefs = concepts
          .filter((other) => other.id !== entry.id && other.concept?.formalDefinition)
          .map((other) => other.concept!.formalDefinition);
        const distractors = [
          ...siblingDefs,
          concept.commonPitfalls[0]?.flawedReasoning || '',
          `A heuristic approximation valid only when boundary terms vanish identically in ${topicTitle}.`,
          `An empirical rule that holds exclusively for constant-coefficient linear cases without exceptions.`,
          `A sufficient condition that never generalizes beyond one-dimensional discrete systems.`,
        ].filter((d) => d && d.trim() !== concept.formalDefinition.trim());
        const uniqueDistractors: string[] = [];
        const seen = new Set<string>([concept.formalDefinition.trim().toLowerCase()]);
        for (const d of distractors) {
          const clean = d.trim();
          if (!seen.has(clean.toLowerCase())) {
            seen.add(clean.toLowerCase());
            uniqueDistractors.push(clean);
          }
          if (uniqueDistractors.length === 3) break;
        }
        if (uniqueDistractors.length === 3) {
          const ans = concept.formalDefinition.trim();
          out.push({
            id: `q-facet-def-${entry.id}`,
            subjectId,
            examTracks,
            chapterId,
            topicId,
            subtopicId: entry.subtopicId,
            conceptId: entry.id,
            difficulty: 'easy',
            questionType: 'single_choice',
            questionText: `Which statement gives the rigorous characterization of **${concept.title}** in *${topicTitle}*?`,
            options: rotateOptions([ans, ...uniqueDistractors], seedBase + 1),
            correctAnswer: ans,
            explanation: concept.intuitiveExplanation || ans,
            stepByStepSolution: [
              `Recall the formal definition of ${concept.title}.`,
              ans,
            ],
            hints: [
              `Focus on the exact hypotheses required by ${concept.title}.`,
              concept.keyObservations[0] || `Eliminate informal or overly restrictive approximations.`,
            ],
            tags: [topicTitle, concept.title, subjectId, 'definition'],
            source: 'LearnCo authored concept-facet practice (not a previous-year question)',
            sourceType: 'learnco_authored',
            verificationStatus: 'ai_synthesized',
            version: 1,
          });
        }
      }

      // 2. Key formulas matching / identification
      concept.keyFormulas.forEach((formula, fIdx) => {
        if (!formula.latex || !formula.label) return;
        const ans = `${formula.label}: $${formula.latex}$`;
        const otherFormulas = concepts
          .flatMap((c) => c.concept?.keyFormulas || [])
          .filter((kf) => kf.latex !== formula.latex && kf.label)
          .map((kf) => `${kf.label}: $${kf.latex}$`);
        const fallbackFormulas = [
          `Linearized Zero-Order Approximation: $f(x) \\approx f(0)$`,
          `Unconstrained Identity Bound: $\\Delta = 0$`,
          `Dimensionality Invariant Scaling: $k \\cdot x^0 = k$`,
        ];
        const chosen: string[] = [];
        const seen = new Set<string>([ans.toLowerCase()]);
        for (const cand of [...otherFormulas, ...fallbackFormulas]) {
          if (!seen.has(cand.toLowerCase())) {
            seen.add(cand.toLowerCase());
            chosen.push(cand);
          }
          if (chosen.length === 3) break;
        }
        if (chosen.length === 3) {
          out.push({
            id: `q-facet-form-${entry.id}-${fIdx}`,
            subjectId,
            examTracks,
            chapterId,
            topicId,
            subtopicId: entry.subtopicId,
            conceptId: entry.id,
            difficulty: 'easy_medium',
            questionType: 'single_choice',
            questionText: formula.explanation
              ? `In **${concept.title}** (${formula.explanation}), which governing relation corresponds to **${formula.label}**?`
              : `Which core relation corresponds to **${formula.label}** when analyzing **${concept.title}**?`,
            options: rotateOptions([ans, ...chosen], seedBase + 17 + fIdx),
            correctAnswer: ans,
            explanation: `${formula.label} is given by $${formula.latex}$${formula.explanation ? ` — ${formula.explanation}` : ''}.`,
            stepByStepSolution: [
              `Identify the target quantity in ${concept.title}.`,
              `Apply ${formula.label}: $${formula.latex}$.`,
            ],
            hints: [
              `Check dimensional or structural consistency for ${formula.label}.`,
              formula.explanation || `Verify signs and exponents carefully.`,
            ],
            tags: [topicTitle, concept.title, subjectId, 'formula'],
            source: 'LearnCo authored concept-facet practice (not a previous-year question)',
            sourceType: 'learnco_authored',
            verificationStatus: 'ai_synthesized',
            version: 1,
          });
        }
      });

      // 3. Multi-select on keyObservations + pitfall distractor
      if (concept.keyObservations.length >= 2 && concept.commonPitfalls.length >= 1) {
        const obs1 = concept.keyObservations[0].trim();
        const obs2 = concept.keyObservations[1].trim();
        const trap = concept.commonPitfalls[0].flawedReasoning.trim();
        const extraObs = concept.keyObservations[2]?.trim();
        const opts = extraObs ? [obs1, obs2, extraObs, trap] : [obs1, obs2, trap, `None of the core properties of ${concept.title} hold under standard hypotheses.`];
        const correctList = extraObs ? [obs1, obs2, extraObs] : [obs1, obs2];
        const uniqueCheck = new Set(opts.map((o) => o.toLowerCase()));
        if (uniqueCheck.size === 4) {
          out.push({
            id: `q-facet-obs-${entry.id}`,
            subjectId,
            examTracks,
            chapterId,
            topicId,
            subtopicId: entry.subtopicId,
            conceptId: entry.id,
            difficulty: 'medium',
            questionType: 'multiple_choice',
            questionText: `Regarding **${concept.title}** (*${topicTitle}*), select ALL mathematically/scientifically valid statements:`,
            options: rotateOptions(opts, seedBase + 31),
            correctAnswer: correctList,
            explanation: `The misconception "${trap}" fails because: ${concept.commonPitfalls[0].correctConcept}`,
            stepByStepSolution: [
              ...correctList.map((c) => `Verified property: ${c}`),
              `Eliminate trap: ${concept.commonPitfalls[0].correctConcept}`,
            ],
            hints: [
              `Watch out for the common trap: ${concept.commonPitfalls[0].trapTitle}.`,
              `Test each statement against the definition of ${concept.title}.`,
            ],
            tags: [topicTitle, concept.title, subjectId, 'observations'],
            source: 'LearnCo authored concept-facet practice (not a previous-year question)',
            sourceType: 'learnco_authored',
            verificationStatus: 'ai_synthesized',
            version: 1,
          });
        }
      }

      // 4. Pitfall diagnostic true_false & assertion_reason
      concept.commonPitfalls.forEach((pit, pIdx) => {
        if (!pit.flawedReasoning || !pit.correctConcept) return;
        out.push({
          id: `q-facet-pit-tf-${entry.id}-${pIdx}`,
          subjectId,
          examTracks,
          chapterId,
          topicId,
          subtopicId: entry.subtopicId,
          conceptId: entry.id,
          difficulty: 'medium_hard',
          questionType: 'true_false',
          questionText: `True or False (Diagnostic — **${concept.title}**, *${pit.trapTitle}*): "${pit.flawedReasoning}"`,
          options: ['True', 'False'],
          correctAnswer: 'False',
          explanation: `False. ${pit.correctConcept}${pit.counterExample ? ` Counterexample / check: ${pit.counterExample}` : ''}`,
          stepByStepSolution: [
            `Identify the trap "${pit.trapTitle}".`,
            pit.correctConcept,
          ],
          hints: [
            `Test boundary cases or counterexamples for ${concept.title}.`,
            pit.counterExample || `Re-examine the exact hypotheses.`,
          ],
          tags: [topicTitle, concept.title, subjectId, 'pitfall'],
          source: 'LearnCo authored concept-facet practice (not a previous-year question)',
          sourceType: 'learnco_authored',
          verificationStatus: 'ai_synthesized',
          version: 1,
        });

        const arCorrect = 'Assertion (A) is FALSE, but Reason (R) is TRUE';
        out.push({
          id: `q-facet-pit-ar-${entry.id}-${pIdx}`,
          subjectId,
          examTracks,
          chapterId,
          topicId,
          subtopicId: entry.subtopicId,
          conceptId: entry.id,
          difficulty: 'hard',
          questionType: 'assertion_reason',
          questionText: `Evaluate for **${concept.title}**:\nAssertion (A): ${pit.flawedReasoning}\nReason (R): ${pit.correctConcept}`,
          options: [
            'Both Assertion (A) and Reason (R) are TRUE, and Reason (R) is the CORRECT explanation of Assertion (A)',
            'Both Assertion (A) and Reason (R) are TRUE, but Reason (R) is NOT the correct explanation of Assertion (A)',
            'Assertion (A) is TRUE, but Reason (R) is FALSE',
            arCorrect,
          ],
          correctAnswer: arCorrect,
          explanation: `Assertion (A) states a classic misconception (${pit.trapTitle}), whereas Reason (R) states the true governing principle.`,
          stepByStepSolution: [
            `Evaluate Assertion (A): False (${pit.trapTitle}).`,
            `Evaluate Reason (R): True (${pit.correctConcept}).`,
          ],
          hints: [
            `Check whether Assertion (A) commits the "${pit.trapTitle}" fallacy.`,
            `Verify Reason (R) independently.`,
          ],
          tags: [topicTitle, concept.title, subjectId, 'assertion-reason'],
          source: 'LearnCo authored concept-facet practice (not a previous-year question)',
          sourceType: 'learnco_authored',
          verificationStatus: 'ai_synthesized',
          version: 1,
        });
      });
    }
    return out;
  }

  /**
   * Build concept-specific practice items from a concept's own mini-check and worked examples.
   */
  static generateQuestionsForConcepts(
    entries: Array<{ id: string; subtopicId: string; concept: ConceptDetail }>,
    subjectId: SubjectId,
    chapterId: string,
    topicId: string
  ): QuestionBankItem[] {
    const questions: QuestionBankItem[] = [];

    const difficultyToLevel = (value: string): DifficultyLevel => {
      const known: DifficultyLevel[] = ['easy', 'easy_medium', 'medium', 'medium_hard', 'hard'];
      return known.includes(value as DifficultyLevel) ? (value as DifficultyLevel) : 'medium';
    };

    for (const { id: conceptId, subtopicId, concept } of entries) {
      const check = concept.miniCheckQuestion;
      if (check && check.options.length >= 2) {
        const correct = check.options[check.correctIndex];
        if (correct) {
          questions.push({
            id: `q-concept-${conceptId}-check`,
            subjectId,
            examTracks: concept.examTracks?.length ? concept.examTracks : ['all'],
            chapterId,
            topicId,
            subtopicId,
            conceptId,
            difficulty: difficultyToLevel(concept.difficulty),
            questionType: 'single_choice',
            questionText: check.prompt,
            options: check.options,
            correctAnswer: correct,
            explanation: check.explanation,
            stepByStepSolution: [check.explanation],
            hints: [
              `Recall the core statement of ${concept.title}.`,
              concept.keyFormulas[0]
                ? `Consider the relation ${concept.keyFormulas[0].label}.`
                : 'Re-read the intuitive explanation and eliminate impossible options.',
            ],
            tags: [concept.title, subjectId, 'concept-check'],
            source: 'LearnCo authored concept diagnostic (not a previous-year question)',
            sourceType: 'learnco_authored',
            verificationStatus: 'ai_synthesized',
            version: 1,
          });
        }
      }

      concept.workedExamples.forEach((example, index) => {
        if (!example.finalAnswer) return;
        const rawFinal = String(example.finalAnswer).trim();
        const strippedDollar = rawFinal.replace(/^\$+/, '').replace(/\$+$/, '').trim();
        const isPureNumeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(strippedDollar);

        if (isPureNumeric) {
          const numVal = Number(strippedDollar);
          questions.push({
            id: `q-concept-${conceptId}-we-${index + 1}`,
            subjectId,
            examTracks: concept.examTracks?.length ? concept.examTracks : ['all'],
            chapterId,
            topicId,
            subtopicId,
            conceptId,
            difficulty: difficultyToLevel(example.difficulty ?? concept.difficulty),
            questionType: 'numerical',
            questionText: example.problemStatement,
            correctAnswer: Number.isFinite(numVal) ? numVal : strippedDollar,
            numericalTolerance: Number.isInteger(numVal) ? 0 : 0.05,
            explanation: example.keyTakeaway || example.stepByStepSolution.join(' '),
            stepByStepSolution: example.stepByStepSolution,
            hints: example.stepByStepSolution.slice(0, 2),
            tags: [concept.title, subjectId, 'worked-example'],
            source: 'LearnCo authored worked-example practice (not a previous-year question)',
            sourceType: 'learnco_authored',
            verificationStatus: 'ai_synthesized',
            version: 1,
          });
          return;
        }

        // Symbolic, interval, fraction, or prose finalAnswer -> build a clean 4-option single_choice item
        // using sibling/pitfall/check distractors so learners can reliably select and grade it.
        const distractorCandidates: string[] = [];
        for (const other of concept.workedExamples) {
          if (other.finalAnswer && other.finalAnswer.trim() !== rawFinal) {
            distractorCandidates.push(other.finalAnswer.trim());
          }
        }
        if (concept.miniCheckQuestion?.options) {
          for (const opt of concept.miniCheckQuestion.options) {
            if (opt.trim() && opt.trim() !== rawFinal) {
              distractorCandidates.push(opt.trim());
            }
          }
        }
        for (const pit of concept.commonPitfalls) {
          if (pit.counterExample && pit.counterExample.trim() !== rawFinal) {
            distractorCandidates.push(pit.counterExample.trim());
          }
          if (pit.trapTitle && pit.trapTitle.trim() !== rawFinal) {
            distractorCandidates.push(pit.trapTitle.trim());
          }
        }
        for (const entry of entries) {
          if (distractorCandidates.length >= 8) break;
          for (const siblingEx of entry.concept.workedExamples) {
            if (siblingEx.finalAnswer && siblingEx.finalAnswer.trim() !== rawFinal) {
              distractorCandidates.push(siblingEx.finalAnswer.trim());
            }
          }
        }

        const fallbackDistractors = [
          'Indeterminate without additional boundary constraints',
          'Identically zero across the entire domain',
          'Undefined due to singularity or domain violation',
          'No valid solution exists under the stated hypotheses',
        ];
        const chosenDistractors: string[] = [];
        const seenLower = new Set<string>([rawFinal.toLowerCase()]);
        for (const cand of [...distractorCandidates, ...fallbackDistractors]) {
          const clean = String(cand).trim();
          if (!clean || seenLower.has(clean.toLowerCase())) continue;
          seenLower.add(clean.toLowerCase());
          chosenDistractors.push(clean);
          if (chosenDistractors.length === 3) break;
        }

        const options = rotateOptions(
          [rawFinal, ...chosenDistractors],
          hashString(`${conceptId}-${index + 1}`)
        );

        questions.push({
          id: `q-concept-${conceptId}-we-${index + 1}`,
          subjectId,
          examTracks: concept.examTracks?.length ? concept.examTracks : ['all'],
          chapterId,
          topicId,
          subtopicId,
          conceptId,
          difficulty: difficultyToLevel(example.difficulty ?? concept.difficulty),
          questionType: 'single_choice',
          questionText: example.problemStatement,
          options,
          correctAnswer: rawFinal,
          explanation: example.keyTakeaway || example.stepByStepSolution.join(' '),
          stepByStepSolution: example.stepByStepSolution,
          hints: example.stepByStepSolution.slice(0, 2),
          tags: [concept.title, subjectId, 'worked-example'],
          source: 'LearnCo authored worked-example practice (not a previous-year question)',
          sourceType: 'learnco_authored',
          verificationStatus: 'ai_synthesized',
          version: 1,
        });
      });
    }

    return questions;
  }

  private static buildTopicQuestionInstance(
    id: string,
    index: number,
    modelSlot: number,
    subjectId: SubjectId,
    chapterId: string,
    topicId: string,
    topicTitle: string,
    difficulty: DifficultyLevel,
    questionType: QuestionTypeId,
    conceptEntry?: TopicConceptEntry
  ): QuestionBankItem {
    const seed = index + (hashString(topicId + (conceptEntry?.id || '')) % 97);
    const conceptDetail = conceptEntry?.concept;
    const examTracks: ExamTrackId[] = conceptDetail?.examTracks?.length ? conceptDetail.examTracks : ['all'];

    let questionText = '';
    let options: string[] | undefined = undefined;
    let correctAnswer: string | string[] = '';
    let explanation = '';
    let stepByStepSolution: string[] = [];
    let hints: string[] = [];
    let numericalTolerance: number | undefined = undefined;

    const a = (seed % 11) + 2; // 2..12
    const b = ((seed * 3) % 11) + 1; // 1..11
    const c = ((seed * 7) % 9) + 2; // 2..10
    const m = (modelSlot + (hashString(topicId) % 7)) % 6;

    // Concept-aware enrichment helper for pitfall true/false or assertion-reason when available
    const firstObs = conceptDetail?.keyObservations?.[0];
    const firstPitfall = conceptDetail?.commonPitfalls?.[0];
    const conceptTitle = conceptDetail?.title || topicTitle;

    if (subjectId === 'math') {
      const tLower = `${topicId} ${topicTitle}`.toLowerCase();
      const isCalculus =
        tLower.includes('calc') ||
        tLower.includes('limit') ||
        tLower.includes('monoton') ||
        tLower.includes('deriv') ||
        tLower.includes('integr') ||
        tLower.includes('ode') ||
        tLower.includes('slope') ||
        tLower.includes('series') ||
        tLower.includes('polar') ||
        tLower.includes('param') ||
        tLower.includes('lhopital') ||
        tLower.includes('partial') ||
        tLower.includes('grad');
      const isAlgebraOrLinAlg =
        tLower.includes('complex') ||
        tLower.includes('quad') ||
        tLower.includes('eigen') ||
        tLower.includes('vector') ||
        tLower.includes('determ') ||
        tLower.includes('matrix') ||
        tLower.includes('linalg');
      const isProbCombNT =
        tLower.includes('prob') ||
        tLower.includes('bayes') ||
        tLower.includes('random') ||
        tLower.includes('comb') ||
        tLower.includes('count') ||
        tLower.includes('mod') ||
        tLower.includes('divis') ||
        tLower.includes('inmo');

      if (questionType === 'numerical') {
        if (isAlgebraOrLinAlg && !tLower.includes('ode')) {
          const variant = m % 4;
          if (variant === 0) {
            // Quadratic symmetric sum alpha^2 + beta^2 where sum = a+b, prod = c
            const s = a + b + 2;
            const p = b + 1;
            const ans = s * s - 2 * p;
            questionText = `[${topicTitle} · Model A #${index}] If $\\alpha, \\beta$ are the roots of $x^2 - ${s}x + ${p} = 0$, compute the exact value of $\\alpha^2 + \\beta^2$.`;
            correctAnswer = `${ans}`;
            explanation = `By Vieta's formulas, $\\alpha + \\beta = ${s}$ and $\\alpha\\beta = ${p}$. Thus $\\alpha^2 + \\beta^2 = (\\alpha+\\beta)^2 - 2\\alpha\\beta = ${s}^2 - 2(${p}) = ${ans}$.`;
            stepByStepSolution = [`Identify $\\alpha + \\beta = ${s}, \\alpha\\beta = ${p}$.`, `Evaluate $${s * s} - ${2 * p} = ${ans}$.`];
          } else if (variant === 1) {
            // Matrix trace + determinant
            const det = a * c - b;
            questionText = `[${topicTitle} · Model B #${index}] For the matrix $A = \\begin{pmatrix} ${a} & ${b} \\\\ 1 & ${c} \\end{pmatrix}$, compute $\\text{Tr}(A) + \\det(A)$.`;
            correctAnswer = `${a + c + det}`;
            explanation = `$\\text{Tr}(A) = ${a} + ${c} = ${a + c}$ and $\\det(A) = ${a}\\cdot${c} - ${b} = ${det}$, summing to ${a + c + det}.`;
            stepByStepSolution = [`Compute trace $= ${a + c}$.`, `Compute determinant $= ${det}$.`, `Sum $= ${a + c + det}$.`];
          } else if (variant === 2) {
            // Complex modulus max/min on circle |z - center| = r
            const center = a + 3;
            const r = b % 3 + 1;
            questionText = `[${topicTitle} · Model C #${index}] If complex number $z$ satisfies $|z - (${center} + 0i)| \\le ${r}$, find the minimum possible value of $|z|$.`;
            correctAnswer = `${center - r}`;
            explanation = `Disk centered at $(${center}, 0)$ with radius $${r}$ has closest point to origin at distance $${center} - ${r} = ${center - r}$.`;
            stepByStepSolution = [`Apply reverse triangle inequality: $|z| \\ge ${center} - ${r} = ${center - r}$.`];
          } else {
            // 3D dot product / orthogonal vector k
            const kx = a * b;
            questionText = `[${topicTitle} · Model D #${index}] Vectors $\\mathbf{u} = ${a}\\hat{i} + ${b}\\hat{j} - \\hat{k}$ and $\\mathbf{v} = \\hat{i} + \\hat{j} + \\lambda\\hat{k}$ are orthogonal. Find $\\lambda$.`;
            correctAnswer = `${a + b}`;
            explanation = `Orthogonality requires $\\mathbf{u}\\cdot\\mathbf{v} = ${a} + ${b} - \\lambda = 0 \\implies \\lambda = ${a + b}$.`;
            stepByStepSolution = [`Set dot product to $0$: $${a}(1) + ${b}(1) - 1(\\lambda) = 0$.`, `Solve $\\lambda = ${a + b}$.`];
          }
        } else if (isProbCombNT) {
          const variant = m % 4;
          if (variant === 0) {
            // Binomial expectation + variance
            const n = (a + 2) * 4;
            const expectVal = n * 0.25;
            questionText = `[${topicTitle} · Model A #${index}] A Binomial random variable satisfies $X \\sim \\text{Binomial}(n=${n}, p=0.25)$. Calculate the expected value $\\mathbb{E}[X]$.`;
            correctAnswer = `${expectVal}`;
            explanation = `$\\mathbb{E}[X] = np = ${n} \\times 0.25 = ${expectVal}$.`;
            stepByStepSolution = [`Compute $np = ${n} \\times 0.25 = ${expectVal}$.`];
          } else if (variant === 1) {
            // Modular arithmetic remainder 2^(k) mod 7
            const exp = 3 * a + 1;
            questionText = `[${topicTitle} · Model B #${index}] What is the remainder when $2^{${exp}}$ is divided by $7$?`;
            correctAnswer = '2';
            explanation = `Since $2^3 = 8 \\equiv 1 \\pmod 7$, $2^{3(${a})+1} = (2^3)^{${a}} \\cdot 2 \\equiv 1^{${a}} \\cdot 2 \\equiv 2 \\pmod 7$.`;
            stepByStepSolution = [`Notice $2^3 \\equiv 1 \\pmod 7$.`, `Reduce exponent mod $3$: remainder is $2^1 = 2$.`];
          } else if (variant === 2) {
            // Stars and bars non-negative solutions x+y+z = k
            const sumK = a + 4;
            const ans = ((sumK + 2) * (sumK + 1)) / 2;
            questionText = `[${topicTitle} · Model C #${index}] How many non-negative integer solutions $(x, y, z)$ satisfy $x + y + z = ${sumK}$?`;
            correctAnswer = `${ans}`;
            explanation = `By stars and bars, $\\binom{${sumK}+3-1}{3-1} = \\binom{${sumK + 2}}{2} = \\frac{${sumK + 2}\\cdot${sumK + 1}}{2} = ${ans}$.`;
            stepByStepSolution = [`Apply $\\binom{n+k-1}{k-1} = \\binom{${sumK + 2}}{2} = ${ans}$.`];
          } else {
            // Titu's Lemma weighted minimum
            const p1 = (a % 3) + 1;
            const p2 = (b % 4) + 2;
            const p3 = (c % 3) + 1;
            const numSum = p1 + p2 + p3;
            const mult = (seed % 3) + 2; // 2, 3, 4
            const kSum = numSum * mult;
            const minVal = Number(((numSum * numSum) / kSum).toFixed(2));
            questionText = `[${topicTitle} · Model D #${index}] For $x, y, z > 0$ with $x + y + z = ${kSum}$, find the minimum value of $\\frac{${p1 * p1}}{x} + \\frac{${p2 * p2}}{y} + \\frac{${p3 * p3}}{z}$ using Cauchy-Schwarz (Titu's Lemma).`;
            correctAnswer = `${minVal}`;
            numericalTolerance = 0.02;
            explanation = `By Titu's Lemma, $\\frac{${p1}^2}{x} + \\frac{${p2}^2}{y} + \\frac{${p3}^2}{z} \\ge \\frac{(${p1}+${p2}+${p3})^2}{x+y+z} = \\frac{${numSum * numSum}}{${kSum}} = ${minVal}$.`;
            stepByStepSolution = [`Apply Engel form of Cauchy-Schwarz: $\\frac{(${p1}+${p2}+${p3})^2}{${kSum}} = ${minVal}$.`];
          }
        } else if (isCalculus) {
          const variant = m % 5;
          if (variant === 0) {
            const ans = 2 * a * b + c;
            questionText = `[${topicTitle} · Model A #${index}] Evaluate $\\lim_{x \\to ${b}} \\frac{${a}x^2 - ${a * b * b}}{x - ${b}} + ${c}$.`;
            correctAnswer = `${ans}`;
            explanation = `Factoring gives $${a}(x+${b}) + ${c} \\to ${2 * a * b} + ${c} = ${ans}$.`;
            stepByStepSolution = [`Cancel $(x-${b})$ and substitute $x=${b}$ to obtain $${ans}$.`];
          } else if (variant === 1) {
            const upper = (seed % 3) + 2;
            const integral = a * upper * upper * upper; // int_0^u 3a x^2 dx = a u^3
            questionText = `[${topicTitle} · Model B #${index}] Compute the exact definite integral $\\int_{0}^{${upper}} ${3 * a}x^2\\,dx$.`;
            correctAnswer = `${integral}`;
            explanation = `Antiderivative is $[${a}x^3]_0^{${upper}} = ${a}(${upper}^3) = ${integral}$.`;
            stepByStepSolution = [`Find antiderivative $${a}x^3$ and evaluate from $0$ to ${upper}.`];
          } else if (variant === 2) {
            // Derivative at point via chain rule f(x) = (x^2 + a)^2 at x=b
            const derivVal = 4 * b * (b * b + a);
            questionText = `[${topicTitle} · Model C #${index}] Let $f(x) = (x^2 + ${a})^2$. Calculate $f'(${b})$.`;
            correctAnswer = `${derivVal}`;
            explanation = `By the chain rule, $f'(x) = 2(x^2 + ${a})(2x) = 4x(x^2 + ${a})$, so $f'(${b}) = 4(${b})(${b * b + a}) = ${derivVal}$.`;
            stepByStepSolution = [`Apply chain rule: $4x(x^2+${a})$.`, `Substitute $x=${b}$ to get ${derivVal}.`];
          } else if (variant === 3) {
            // Euler step / ODE equilibrium
            const cap = 100 * a;
            questionText = `[${topicTitle} · Model D #${index}] A logistic curve satisfies $\\frac{dP}{dt} = 0.01 P(${cap} - P)$. At what population $P$ is growth rate $\\frac{dP}{dt}$ maximized?`;
            correctAnswer = `${cap / 2}`;
            explanation = `Logistic growth peaks at half the carrying capacity $L/2 = ${cap}/2 = ${cap / 2}$.`;
            stepByStepSolution = [`Identify carrying capacity $L = ${cap}$ and take $P = L/2 = ${cap / 2}$.`];
          } else {
            // Power series radius
            const rad = (seed % 4) + 2;
            questionText = `[${topicTitle} · Model E #${index}] Find the radius of convergence $R$ of $\\sum_{n=1}^{\\infty} \\frac{(x - ${b})^n}{n \\cdot ${rad}^n}$.`;
            correctAnswer = `${rad}`;
            explanation = `Ratio Test limit is $|x-${b}|/${rad} < 1 \\implies R = ${rad}$.`;
            stepByStepSolution = [`Apply Ratio Test: $\\lim_{n\\to\\infty} \\frac{n}{n+1}\\frac{|x-${b}|}{${rad}} < 1 \\implies R = ${rad}$.`];
          }
        } else {
          // Geometry / Trigonometry / NSEJS Circle Geometry
          const variant = m % 3;
          if (variant === 0) {
            // Tangent-Secant Power of a Point: PA * PB = PT^2
            const pa = a;
            const pb = a * c * c; // so PA*PB = (ac)^2 is a clean integer square
            const pt = a * c;
            questionText = `[${topicTitle} · Model A #${index}] From an external point $P$, a secant cuts a circle at $A$ and $B$ with $PA = ${pa}$ and $PB = ${pb}$. Find tangent length $PT$.`;
            correctAnswer = `${pt}`;
            explanation = `By the Tangent-Secant Power Theorem, $PT^2 = PA \\cdot PB = ${pa} \\times ${pb} = ${pt * pt}$, so $PT = ${pt}$.`;
            stepByStepSolution = [`Use $PT^2 = PA \\cdot PB = ${pa * pb}$.`, `Take square root: $PT = ${pt}$.`];
          } else if (variant === 1) {
            // Trig Pythagorean amplitude sqrt(3^2 + 4^2) or (5,12,13)
            const triples: Array<[number, number, number]> = [[3, 4, 5], [5, 12, 13], [6, 8, 10], [8, 15, 17]];
            const [tA, tB, tC] = triples[seed % triples.length];
            questionText = `[${topicTitle} · Model B #${index}] What is the maximum possible value of $f(\\theta) = ${tA}\\sin\\theta + ${tB}\\cos\\theta + ${b}$ over all $\\theta \\in \\mathbb{R}$?`;
            correctAnswer = `${tC + b}`;
            explanation = `The sinusoidal amplitude is $\\sqrt{${tA}^2 + ${tB}^2} = ${tC}$, so max value is $${tC} + ${b} = ${tC + b}$.`;
            stepByStepSolution = [`Compute amplitude $\\sqrt{${tA}^2 + ${tB}^2} = ${tC}$.`, `Add offset $${b}$: $${tC + b}$.`];
          } else {
            // Focus distance of ellipse x^2/A^2 + y^2/B^2 = 1
            const triples: Array<[number, number, number]> = [[3, 4, 5], [5, 12, 13], [8, 15, 17]];
            const [eb, ec, ea] = triples[seed % triples.length];
            questionText = `[${topicTitle} · Model C #${index}] Find the focal distance $c$ from the center of the ellipse $\\frac{x^2}{${ea * ea}} + \\frac{y^2}{${eb * eb}} = 1$.`;
            correctAnswer = `${ec}`;
            explanation = `For an ellipse $c = \\sqrt{a^2 - b^2} = \\sqrt{${ea * ea} - ${eb * eb}} = ${ec}$.`;
            stepByStepSolution = [`Read $a^2 = ${ea * ea}, b^2 = ${eb * eb}$.`, `Compute $c = \\sqrt{${ea * ea - eb * eb}} = ${ec}$.`];
          }
        }
      } else if (questionType === 'single_choice') {
        const variant = m % 4;
        if (variant === 0 && isAlgebraOrLinAlg) {
          const correct = `Eigenvalues $\\lambda = ${a}, ${c}$ and $\\det(A) = ${a * c}$`;
          options = rotateOptions(
            [
              correct,
              `Eigenvalues $\\lambda = ${a + b}, ${c}$ and $\\det(A) = 0$`,
              `Eigenvalues $\\lambda = 0, ${a + c}$ and $\\det(A) = ${b}$`,
              `Trace equals ${a * c} and determinant equals ${a + c}`,
            ],
            seed
          );
          questionText = `[${topicTitle} · Model A #${index}] For the upper-triangular matrix $A = \\begin{pmatrix} ${a} & ${b} \\\\ 0 & ${c} \\end{pmatrix}$, identify its true spectral invariants:`;
          correctAnswer = correct;
          explanation = `Triangular matrices display their eigenvalues directly on the main diagonal (${a}, ${c}), giving $\\det(A) = ${a * c}$.`;
          stepByStepSolution = [`Solve $\\det(A - \\lambda I) = (${a}-\\lambda)(${c}-\\lambda) = 0$.`];
        } else if (variant === 1 && isCalculus) {
          const correct = `$-\\frac{2x + ${b}y}{${b}x + 2y}$`;
          options = rotateOptions(
            [
              correct,
              `$\\frac{2x + ${b}y}{${b}x + 2y}$`,
              `$-\\frac{2x}{2y}$`,
              `$-\\frac{x + ${b}y}{${b}x + y}$`,
            ],
            seed
          );
          questionText = `[${topicTitle} · Model B #${index}] Differentiate $x^2 + ${b}xy + y^2 = ${a + c}$ implicitly with respect to $x$ to find $\\frac{dy}{dx}$:`;
          correctAnswer = correct;
          explanation = `$2x + ${b}y + ${b}x\\,y' + 2y\\,y' = 0 \\implies y' = -\\frac{2x + ${b}y}{${b}x + 2y}$.`;
          stepByStepSolution = [`Apply product rule on $${b}xy$ and isolate $dy/dx$.`];
        } else if (variant === 2 && isProbCombNT) {
          const correct = `$P(A \\mid B) = \\frac{P(B \\mid A) P(A)}{P(B)}$`;
          options = rotateOptions(
            [
              correct,
              `$P(A \\mid B) = P(A) + P(B) - P(A \\cap B)$`,
              `$P(A \\mid B) = \\frac{P(A)}{P(B \\mid A) P(B)}$`,
              `$P(A \\mid B) = P(A) P(B)$ for all dependent events`,
            ],
            seed
          );
          questionText = `[${topicTitle} · Model C #${index}] Which expression correctly states Bayes' Theorem for updating the posterior probability of hypothesis $A$ given evidence $B$ ($P(B) > 0$)?`;
          correctAnswer = correct;
          explanation = `Bayes' rule scales prior $P(A)$ by likelihood $P(B \\mid A)$ divided by marginal evidence $P(B)$.`;
          stepByStepSolution = [`Combine $P(A \\cap B) = P(A \\mid B)P(B) = P(B \\mid A)P(A)$.`];
        } else {
          const correct = `Horizontal point of inflection at $x = ${b}$ (monotonically increasing across $\\mathbb{R}$)`;
          options = rotateOptions(
            [
              correct,
              `Strict local maximum at $x = ${b}$`,
              `Strict local minimum at $x = ${b}$`,
              `Undefined derivative at $x = ${b}$`,
            ],
            seed
          );
          questionText = `[${topicTitle} · Model D #${index}] Classify the stationary point of $f(x) = ${a}x^3 - ${3 * a * b}x^2 + ${3 * a * b * b}x + ${c}$:`;
          correctAnswer = correct;
          explanation = `$f'(x) = ${3 * a}(x - ${b})^2 \\ge 0$ vanishes at $x=${b}$ without changing sign, yielding a saddle/inflection point.`;
          stepByStepSolution = [`Factor $f'(x) = ${3 * a}(x - ${b})^2$ and check sign on either side of $x=${b}$.`];
        }
      } else if (questionType === 'multiple_choice') {
        if (m % 2 === 0 && isCalculus) {
          const c1 = `The series converges absolutely at $x = ${a + b + 1}$`;
          const c2 = `The radius of convergence $R$ satisfies ${b + 2} \\le R \\le ${b + 4}`;
          const c3 = `The series diverges at $x = ${a + b + 6}$`;
          const d1 = `The series is guaranteed to converge at the endpoint $x = ${a - b - 2}$`;
          options = rotateOptions([c1, c2, c3, d1], seed);
          correctAnswer = [c1, c2, c3];
          questionText = `[${topicTitle} · Multi-Model #${index}] A power series $\\sum c_n(x-${a})^n$ converges at $x=${a + b + 2}$ and diverges at $x=${a - b - 4}$. Select ALL guaranteed statements:`;
          explanation = `Distance to convergent point is ${b + 2} (so $R \\ge ${b + 2}$) and to divergent point is ${b + 4} (so $R \\le ${b + 4}$); endpoints at exact radius ${b + 2} cannot be guaranteed without testing.`;
          stepByStepSolution = [`Bounds on radius: ${b + 2} \\le R \\le ${b + 4}.`];
        } else {
          const c1 = `For any upper-triangular $2\\times 2$ matrix with diagonal (${a}, ${c}), eigenvalues are ${a} and ${c}`;
          const c2 = `Trace equals ${a + c}`;
          const c3 = `Determinant equals ${a * c} \\neq 0, so the matrix is invertible`;
          const d1 = `Off-diagonal entries alter the eigenvalues of triangular matrices`;
          options = rotateOptions([c1, c2, c3, d1], seed);
          correctAnswer = [c1, c2, c3];
          questionText = `[${topicTitle} · Multi-Model #${index}] Consider $M = \\begin{pmatrix} ${a} & ${b} \\\\ 0 & ${c} \\end{pmatrix}$ in linear system theory. Select ALL true invariants:`;
          explanation = `Triangular eigenvalues lie strictly on the diagonal, trace is ${a + c}, determinant is ${a * c}, and off-diagonal entries do not change eigenvalues.`;
          stepByStepSolution = [`Compute $\\det(M - \\lambda I) = (${a}-\\lambda)(${c}-\\lambda)$.`];
        }
      } else if (questionType === 'assertion_reason') {
        const useConcept = firstObs && m % 2 === 1;
        questionText = useConcept
          ? `[${topicTitle} · Concept Logic #${index}] Consider "${conceptTitle}":\nAssertion (A): ${firstObs}\nReason (R): Mathematical invariants preserve structural validity across coordinate transformations and boundary cases.`
          : `[${topicTitle} · Reasoning #${index}] Consider:\nAssertion (A): $\\int_0^{${a}} (${b}x + ${c})\\,dx = \\frac{${b}\\cdot ${a * a}}{2} + ${c * a}$.\nReason (R): By the Fundamental Theorem of Calculus, an antiderivative of ${b}x + ${c} is $\\frac{${b}x^2}{2} + ${c}x$.`;
        const ans = 'Both Assertion (A) and Reason (R) are TRUE, and Reason (R) is the CORRECT explanation of Assertion (A)';
        options = [
          ans,
          'Both Assertion (A) and Reason (R) are TRUE, but Reason (R) is NOT the correct explanation of Assertion (A)',
          'Assertion (A) is TRUE, but Reason (R) is FALSE',
          'Assertion (A) is FALSE, but Reason (R) is TRUE',
        ];
        correctAnswer = ans;
        explanation = useConcept
          ? `Both Assertion and Reason capture core invariant behavior for ${conceptTitle}.`
          : `FTC evaluates F(${a}) - F(0) directly from the quadratic antiderivative.`;
        stepByStepSolution = [`Verify validity of Assertion (A) and causal link from Reason (R).`];
      } else {
        // true_false
        if (firstPitfall && m % 2 === 1) {
          questionText = `[${topicTitle} · Misconception Check #${index}] True or False: Regarding "${conceptTitle}", the following claim is valid: "${firstPitfall.flawedReasoning}"`;
          options = ['True', 'False'];
          correctAnswer = 'False';
          explanation = `False! ${firstPitfall.correctConcept}`;
          stepByStepSolution = [`Check against theorem statement: ${firstPitfall.correctConcept}`];
        } else {
          questionText = `[${topicTitle} · Theorem Check #${index}] True or False: Every real symmetric $n \\times n$ matrix has strictly real eigenvalues and orthogonal eigenvectors for distinct eigenvalues.`;
          options = ['True', 'False'];
          correctAnswer = 'True';
          explanation = `By the Spectral Theorem, real symmetric matrices diagonalize orthogonally with purely real eigenvalues.`;
          stepByStepSolution = [`Apply Spectral Theorem for symmetric matrices.`];
        }
      }
    } else if (subjectId === 'cs') {
      const tLower = `${topicId} ${topicTitle}`.toLowerCase();
      const powN = Math.pow(2, (seed % 4) + 5); // 32..256
      const logN = (seed % 4) + 5;

      if (questionType === 'code_output') {
        const variant = m % 3;
        if (variant === 0) {
          const correct = `$O(\\log n)$`;
          options = rotateOptions([correct, `$O(n)$`, `$O(n \\log n)$`, `$O(n^2)$`], seed);
          questionText = `[${topicTitle} · Code Trace #${index}] What is the tightest time complexity of this function?\n\`\`\`python\ndef trace_halving(n):\n    total, j = 0, 1\n    for _ in range(${a + 1}):\n        j = 1\n        while j < n:\n            total += j\n            j *= 2\n    return total\n\`\`\``;
          correctAnswer = correct;
          explanation = `Outer loop is constant (${a + 1} iterations = $O(1)$); inner loop doubles $j$ up to $n$, taking $O(\\log n)$ overall.`;
          stepByStepSolution = [`Multiply $O(1)$ outer bound by $O(\\log n)$ geometric doubling inner loop.`];
        } else if (variant === 1) {
          const outVal = a * (b + 1);
          const correct = `${outVal}`;
          options = rotateOptions([correct, `${outVal + a}`, `${a * b}`, `${a + b}`], seed);
          questionText = `[${topicTitle} · Execution Trace #${index}] What integer is printed by this Python recursion / DP snippet?\n\`\`\`python\ndef dp_step(k):\n    memo = [0] * (k + 1)\n    for i in range(1, k + 1):\n        memo[i] = memo[i - 1] + ${a}\n    return memo[k]\nprint(dp_step(${b + 1}))\n\`\`\``;
          correctAnswer = correct;
          explanation = `Each step adds ${a}, so after ${b + 1} iterations memo[${b + 1}] = ${b + 1} * ${a} = ${outVal}.`;
          stepByStepSolution = [`Unroll loop ${b + 1} times adding ${a} per iteration.`];
        } else {
          const correct = '`i & (-i)`';
          options = rotateOptions([correct, '`i | (~i)`', '`i & (i - 1)`', '`i ^ (i >> 1)`'], seed);
          questionText = `[${topicTitle} · Bitwise Operation #${index}] In a 1-indexed Fenwick Tree (BIT) or bitmask loop, which expression isolates ONLY the least-significant set bit (LSB) of positive integer \`i\`?`;
          correctAnswer = correct;
          explanation = `Two's complement \`-i\` equals \`~i + 1\`, leaving only the rightmost set bit when ANDed with \`i\`.`;
          stepByStepSolution = [`Verify on example \`i = 12 (1100_2)\`: \`12 & -12 = 4 (0100_2)\`.`];
        }
      } else if (questionType === 'numerical') {
        const variant = m % 4;
        if (variant === 0) {
          questionText = `[${topicTitle} · Model A #${index}] In a Segment Tree built over $N = ${powN}$ elements, what is the exact binary tree height $\\log_2(N)$?`;
          correctAnswer = `${logN}`;
          explanation = `$N = 2^{${logN}} = ${powN}$, so tree height is $${logN}$.`;
          stepByStepSolution = [`Evaluate $\\log_2(${powN}) = ${logN}$.`];
        } else if (variant === 1) {
          const bits = (seed % 5) + 6; // 6..10
          const masks = Math.pow(2, bits);
          questionText = `[${topicTitle} · Model B #${index}] How many distinct subset masks $2^n$ exist in a Bitmask DP table for $n = ${bits}$ items?`;
          correctAnswer = `${masks}`;
          explanation = `Each of the ${bits} bits can be 0 or 1, yielding $2^{${bits}} = ${masks}$ subsets.`;
          stepByStepSolution = [`Compute $2^{${bits}} = ${masks}$.`];
        } else if (variant === 2) {
          const nodes = (seed % 5) + 5; // 5..9
          const quorum = Math.floor(nodes / 2) + 1;
          questionText = `[${topicTitle} · Model C #${index}] In a Raft distributed consensus cluster with $N = ${nodes}$ voting replicas, what is the minimum quorum size needed to elect a leader?`;
          correctAnswer = `${quorum}`;
          explanation = `Majority quorum requires $\\lfloor N/2 \\rfloor + 1 = \\lfloor ${nodes}/2 \\rfloor + 1 = ${quorum}$ nodes.`;
          stepByStepSolution = [`Compute $\\lfloor ${nodes}/2 \\rfloor + 1 = ${quorum}$.`];
        } else {
          const cmp = (seed % 6) + 4;
          const treeNodes = Math.pow(2, cmp) - 1;
          questionText = `[${topicTitle} · Model D #${index}] What is the worst-case number of key comparisons to search a perfectly balanced binary search tree containing ${treeNodes} keys?`;
          correctAnswer = `${cmp}`;
          explanation = `$2^{${cmp}} - 1 = ${treeNodes}$ implies height / level count $= ${cmp}$.`;
          stepByStepSolution = [`Solve $2^h - 1 = ${treeNodes} \\implies h = ${cmp}$.`];
        }
      } else if (questionType === 'single_choice') {
        const variant = m % 4;
        if (variant === 0 || tLower.includes('kmp') || tLower.includes('string')) {
          const ans = '$O(N + M)$ time and $O(M)$ auxiliary prefix-array space';
          options = rotateOptions([ans, '$O(N \\cdot M)$ worst-case time', '$O(N \\log M)$ time', '$O(M^2)$ preprocessing space'], seed);
          questionText = `[${topicTitle} · Model A #${index}] What is the worst-case complexity of the Knuth-Morris-Pratt (KMP) substring search algorithm on text length $N$ and pattern length $M$?`;
          correctAnswer = ans;
          explanation = `Amortized potential analysis on prefix fallback transitions bounds total character checks to $O(N + M)$.`;
          stepByStepSolution = [`Text pointer advances $N$ times; fallback cursor decrements at most $N+M$ times.`];
        } else if (variant === 1 || tLower.includes('dsu') || tLower.includes('graph')) {
          const ans = '$O(\\alpha(n))$ inverse Ackermann amortized time per operation';
          options = rotateOptions([ans, '$O(n)$ per find operation', '$O(\\log^2 n)$ amortized time', '$O(\\sqrt{n})$ amortized time'], seed);
          questionText = `[${topicTitle} · Model B #${index}] What is the amortized per-operation time complexity of Disjoint Set Union (DSU) when BOTH path compression and union by rank are applied?`;
          correctAnswer = ans;
          explanation = `Tarjan's theorem proves path compression + union by rank achieves inverse Ackermann $O(\\alpha(n))$ time.`;
          stepByStepSolution = [`Path compression flattens queried chains directly to the root leader.`];
        } else if (variant === 2) {
          const ans = 'Dijkstra fails to guarantee shortest paths when negative edge weights exist';
          options = rotateOptions(
            [
              ans,
              'Dijkstra runs in $O(V^3)$ time with a min-heap',
              'Bellman-Ford cannot detect negative-weight cycles',
              'BFS finds minimum weighted paths on arbitrary positive edge weights',
            ],
            seed
          );
          questionText = `[${topicTitle} · Model C #${index}] Which statement accurately describes shortest-path graph algorithms?`;
          correctAnswer = ans;
          explanation = `Once Dijkstra pops a vertex from the min-priority queue, it assumes its distance is final, which negative edges can later invalidate.`;
          stepByStepSolution = [`Check greedy optimality precondition: edge weights $w(u,v) \\ge 0$.`];
        } else {
          const ans = 'Scaled Dot-Product Attention divides $QK^T$ by $\\sqrt{d_k}$ to stabilize softmax gradients';
          options = rotateOptions(
            [
              ans,
              'Layer Normalization normalizes across the mini-batch axis instead of features',
              'AdamW couples weight decay directly inside the adaptive second-moment denominator',
              'Increasing depth without skip connections removes vanishing gradients',
            ],
            seed
          );
          questionText = `[${topicTitle} · Model D #${index}] Identify the TRUE statement about deep learning Transformer architectures:`;
          correctAnswer = ans;
          explanation = `Scaling by $1/\\sqrt{d_k}$ keeps dot-product variance at unit scale so softmax does not saturate into tiny gradients.`;
          stepByStepSolution = [`Recall $\\text{Var}(q \\cdot k) = d_k$ for unit-variance components, so divide by $\\sqrt{d_k}$.`];
        }
      } else if (questionType === 'multiple_choice') {
        const c1 = 'Mutual exclusion over non-shareable resources';
        const c2 = 'Hold and wait while requesting additional locks';
        const c3 = 'No preemption + circular wait cycle';
        const d1 = 'Strict global lock-ordering hierarchy across all threads';
        options = rotateOptions([c1, c2, c3, d1], seed);
        correctAnswer = [c1, c2, c3];
        questionText = `[${topicTitle} · Multi-Model #${index}] Which conditions belong to Coffman's four necessary criteria for resource deadlock? (Select all that apply)`;
        explanation = `Deadlock requires Mutual Exclusion, Hold-and-Wait, No Preemption, and Circular Wait. Enforcing a strict global lock order prevents circular wait.`;
        stepByStepSolution = [`Verify the 4 Coffman deadlock conditions; lock ordering breaks circular wait.`];
      } else if (questionType === 'assertion_reason') {
        const useConcept = firstObs && m % 2 === 1;
        questionText = useConcept
          ? `[${topicTitle} · System Logic #${index}] Evaluate "${conceptTitle}":\nAssertion (A): ${firstObs}\nReason (R): Algorithmic invariants hold across worst-case adversarial inputs only when preconditions are preserved.`
          : `[${topicTitle} · Distributed Logic #${index}] Evaluate:\nAssertion (A): During a network partition, a distributed data store must trade off between Linearizable Consistency (CP) and Total Availability (AP).\nReason (R): By the CAP Theorem, split nodes cannot both reject stale reads and remain 100% writable without synchronization.`;
        const ans = 'Both Assertion (A) and Reason (R) are TRUE, and Reason (R) is the CORRECT explanation of Assertion (A)';
        options = [
          ans,
          'Both Assertion (A) and Reason (R) are TRUE, but Reason (R) is NOT the correct explanation of Assertion (A)',
          'Assertion (A) is TRUE, but Reason (R) is FALSE',
          'Assertion (A) is FALSE, but Reason (R) is TRUE',
        ];
        correctAnswer = ans;
        explanation = `CAP forces a binary CP vs AP trade-off whenever messages between partitions are dropped.`;
        stepByStepSolution = [`Analyze partition scenario when node A cannot reach node B.`];
      } else {
        if (firstPitfall && m % 2 === 1) {
          questionText = `[${topicTitle} · Pitfall Check #${index}] True or False: In "${conceptTitle}", this reasoning is bug-free: "${firstPitfall.flawedReasoning}"`;
          options = ['True', 'False'];
          correctAnswer = 'False';
          explanation = `False. ${firstPitfall.correctConcept}`;
          stepByStepSolution = [firstPitfall.correctConcept];
        } else {
          questionText = `[${topicTitle} · Complexity Check #${index}] True or False: In Kruskal's Minimum Spanning Tree algorithm, sorting edges in $O(E\\log E)$ time dominates the DSU union-find operations.`;
          options = ['True', 'False'];
          correctAnswer = 'True';
          explanation = `Sorting $E$ edges takes $O(E \\log E)$ time whereas $E$ DSU checks take only $O(E \\alpha(V))$ time.`;
          stepByStepSolution = [`Compare $O(E\\log E)$ sorting cost vs $O(E\\alpha(V))$ DSU cost.`];
        }
      }
    } else if (subjectId === 'physics') {
      const tLower = `${topicId} ${topicTitle}`.toLowerCase();
      const isThermo = tLower.includes('thermo') || tLower.includes('carnot') || tLower.includes('kinetic');
      const isOpticsWaves = tLower.includes('optic') || tLower.includes('prism') || tLower.includes('interfer') || tLower.includes('wave') || tLower.includes('doppler') || tLower.includes('lens') || tLower.includes('snell');
      const isMagOrAC = tLower.includes('magnet') || tLower.includes('faraday') || tLower.includes('ac') || tLower.includes('lcr') || tLower.includes('circuit') || tLower.includes('electro');
      const isQuantumRel = tLower.includes('quantum') || tLower.includes('photo') || tLower.includes('nuclear') || tLower.includes('relativ') || tLower.includes('atomic');

      if (questionType === 'numerical') {
        const variant = m % 5;
        if (isThermo || variant === 0) {
          const tCold = 300;
          const factor = (seed % 3) + 2; // 2, 3, 4
          const tHot = tCold * factor;
          const qHot = (a + 2) * factor * 100;
          const work = (qHot * (factor - 1)) / factor;
          questionText = `[${topicTitle} · Model A #${index}] An ideal Carnot engine operates between $T_H = ${tHot}\\text{ K}$ and $T_C = ${tCold}\\text{ K}$, absorbing $Q_H = ${qHot}\\text{ J}$ per cycle. Calculate mechanical work output $W$ (in J).`;
          correctAnswer = `${work}`;
          explanation = `$\\eta = 1 - ${tCold}/${tHot} = ${(factor - 1)}/${factor}$, giving $W = \\eta Q_H = ${work}\\text{ J}$.`;
          stepByStepSolution = [`Compute $\\eta = 1 - T_C/T_H$.`, `Multiply $W = \\eta Q_H = ${work}\\text{ J}$.`];
        } else if (isMagOrAC || variant === 1) {
          const rOhm = (a + 1) * 100; // 300..700
          const cMicro = (b % 4) + 1; // 1..4 uF
          const tauMs = (rOhm * cMicro) / 1000;
          questionText = `[${topicTitle} · Model B #${index}] An $R = ${rOhm}\\,\\Omega$ resistor charges a $C = ${cMicro}\\,\\mu\\text{F}$ capacitor. Calculate the circuit time constant $\\tau = RC$ in milliseconds.`;
          correctAnswer = `${tauMs.toFixed(2)}`;
          numericalTolerance = 0.02;
          explanation = `$\\tau = ${rOhm} \\times ${cMicro}\\times 10^{-6}\\text{ s} = ${tauMs.toFixed(2)}\\text{ ms}$.`;
          stepByStepSolution = [`Multiply $RC = ${rOhm} \\times ${cMicro}\\times 10^{-3}\\text{ ms} = ${tauMs.toFixed(2)}\\text{ ms}$.`];
        } else if (isOpticsWaves || variant === 2) {
          const orderM = (seed % 3) + 1;
          const rulings = (a + 2) * 100;
          const rp = orderM * rulings;
          questionText = `[${topicTitle} · Model C #${index}] A diffraction grating with $N = ${rulings}$ illuminated rulings is viewed in diffraction order $m = ${orderM}$. What is its chromatic resolving power $\\mathcal{R} = \\lambda/\\Delta\\lambda$?`;
          correctAnswer = `${rp}`;
          explanation = `Chromatic resolving power $\\mathcal{R} = m N = ${orderM} \\times ${rulings} = ${rp}$.`;
          stepByStepSolution = [`Apply Rayleigh grating resolution $\\mathcal{R} = mN = ${rp}$.`];
        } else if (isQuantumRel || variant === 3) {
          const halfLives = (seed % 4) + 2; // 2..5
          const initMass = Math.pow(2, halfLives) * a;
          questionText = `[${topicTitle} · Model D #${index}] A radioactive sample has initial mass ${initMass} g. How many grams remain undecayed after ${halfLives} half-lives?`;
          correctAnswer = `${a}`;
          explanation = `Remaining mass $= M_0 (1/2)^{${halfLives}} = ${initMass} / ${Math.pow(2, halfLives)} = ${a}\\text{ g}$.`;
          stepByStepSolution = [`Divide initial mass by $2^{${halfLives}} = ${Math.pow(2, halfLives)}$.`];
        } else {
          // Mechanics kinetic energy / impulse
          const mass = (seed % 5) + 2;
          const vel = (seed % 4) * 2 + 4; // even speeds 4,6,8,10
          const ke = 0.5 * mass * vel * vel;
          questionText = `[${topicTitle} · Model E #${index}] A body of mass $m = ${mass}\\text{ kg}$ moves at speed $v = ${vel}\\text{ m/s}$. Calculate its translational kinetic energy in Joules.`;
          correctAnswer = `${ke}`;
          explanation = `$E_k = \\frac{1}{2} m v^2 = 0.5 \\times ${mass} \\times ${vel * vel} = ${ke}\\text{ J}$.`;
          stepByStepSolution = [`Evaluate $\\frac{1}{2} (${mass}) (${vel})^2 = ${ke}\\text{ J}$.`];
        }
      } else if (questionType === 'single_choice') {
        const variant = m % 4;
        if (isMagOrAC && variant === 0) {
          const correct = 'Orbital radius doubles while orbital period $T = 2\\pi m/(qB)$ stays constant';
          options = rotateOptions(
            [
              correct,
              'Both orbital radius and orbital period double',
              'Orbital radius halves and kinetic energy increases',
              'Magnetic force performs positive work proportional to velocity',
            ],
            seed
          );
          questionText = `[${topicTitle} · Model A #${index}] A proton doubles its speed perpendicular to a uniform magnetic field $B$. How do its cyclotron radius and period change?`;
          correctAnswer = correct;
          explanation = `From $r = mv/(qB)$, $r \\propto v$; meanwhile $T = 2\\pi m/(qB)$ is independent of $v$.`;
          stepByStepSolution = [`Compare $r = mv/(qB)$ and $T = 2\\pi m/(qB)$.`];
        } else if (isOpticsWaves || variant === 1) {
          const correct = 'Frequency stays unchanged while speed and wavelength decrease by factor $1/n$';
          options = rotateOptions(
            [
              correct,
              'Wavelength stays unchanged while frequency increases by factor $n$',
              'Both frequency and speed decrease by factor $1/n$',
              'Total internal reflection always occurs when going from air into glass',
            ],
            seed
          );
          questionText = `[${topicTitle} · Model B #${index}] When a monochromatic light beam passes from air ($n_1 \\approx 1$) into glass ($n_2 = 1.5$), which optical invariant holds?`;
          correctAnswer = correct;
          explanation = `Boundary phase continuity locks frequency $f$ across media, so $v = c/n$ and $\\lambda = \\lambda_0/n$.`;
          stepByStepSolution = [`Apply $v = f\\lambda$ with invariant wave frequency $f$.`];
        } else if (isQuantumRel || variant === 2) {
          const correct = '$\\sqrt{(pc)^2 + (mc^2)^2}$';
          options = rotateOptions([correct, '$pc + mc^2$', '$mc^2 + p^2/(2m)$', '$\\sqrt{(mc^2)^2 - (pc)^2}$'], seed);
          questionText = `[${topicTitle} · Model C #${index}] What is the exact relativistic total energy $E$ of a particle of rest mass $m$ and momentum $p$?`;
          correctAnswer = correct;
          explanation = `The 4-momentum invariant $E^2 - (pc)^2 = (mc^2)^2$ directly solves to $E = \\sqrt{(pc)^2 + (mc^2)^2}$.`;
          stepByStepSolution = [`Invert $E^2 = (pc)^2 + (mc^2)^2$.`];
        } else {
          const correct = 'Moment of inertia $I$ and rolling fraction dictate translational vs rotational KE split ($v = \\sqrt{2gh/(1 + I/(mR^2))}$)';
          options = rotateOptions(
            [
              correct,
              'Heavier spheres always reach the bottom faster regardless of geometry',
              'Static friction on a pure rolling wheel dissipates half its mechanical energy',
              'Angular momentum around the axis is zero during pure rolling',
            ],
            seed
          );
          questionText = `[${topicTitle} · Model D #${index}] Why does a solid sphere beat a hollow hoop of the same mass and radius down an inclined plane in pure rolling?`;
          correctAnswer = correct;
          explanation = `A smaller dimensionless inertia factor $I/(mR^2)$ ($2/5$ vs $1$) leaves more gravitational potential energy in translational motion.`;
          stepByStepSolution = [`Apply $mgh = \\frac{1}{2}mv^2(1 + I/(mR^2))$.`];
        }
      } else if (questionType === 'multiple_choice') {
        const c1 = 'The magnetic Lorentz force $q(\\mathbf{v}\\times\\mathbf{B})$ does zero mechanical work on a moving charge';
        const c2 = 'At LCR resonance ($\\omega = 1/\\sqrt{LC}$), circuit impedance equals pure resistance $R$';
        const c3 = 'Conservative forces yield path-independent work integrals around closed loops ($\\oint \\mathbf{F}\\cdot d\\mathbf{r} = 0$)';
        const d1 = 'Higher-wattage 220V bulbs always draw more power than lower-wattage bulbs when wired in series';
        options = rotateOptions([c1, c2, c3, d1], seed);
        correctAnswer = [c1, c2, c3];
        questionText = `[${topicTitle} · Multi-Model #${index}] Which of the following physical conservation/circuit laws are ALWAYS TRUE? (Select all that apply)`;
        explanation = `Magnetic force is perpendicular to velocity ($P = 0$), LCR resonance yields $Z = R$, and conservative fields have zero closed-loop work. In series, the LOWER-wattage bulb has higher resistance and dissipates MORE $I^2R$ power.`;
        stepByStepSolution = [`Evaluate each conservation/circuit statement individually.`];
      } else if (questionType === 'assertion_reason') {
        const useConcept = firstObs && m % 2 === 1;
        questionText = useConcept
          ? `[${topicTitle} · Physics Logic #${index}] Consider "${conceptTitle}":\nAssertion (A): ${firstObs}\nReason (R): Conservation laws and boundary continuity dictate macroscopic system behavior.`
          : `[${topicTitle} · Optics Logic #${index}] Consider:\nAssertion (A): An anti-reflective MgF₂ film ($n_2 = 1.38$) on crown glass ($n_3 = 1.52$) gives destructive interference at minimum thickness $t = \\lambda/(4n_2)$.\nReason (R): Both air-film and film-glass reflections occur against higher-index media, giving two $\\pi$ shifts that cancel in relative phase.`;
        const ans = 'Both Assertion (A) and Reason (R) are TRUE, and Reason (R) is the CORRECT explanation of Assertion (A)';
        options = [
          ans,
          'Both Assertion (A) and Reason (R) are TRUE, but Reason (R) is NOT the correct explanation of Assertion (A)',
          'Assertion (A) is TRUE, but Reason (R) is FALSE',
          'Assertion (A) is FALSE, but Reason (R) is TRUE',
        ];
        correctAnswer = ans;
        explanation = `Equal boundary phase shifts at both interfaces require a half-wavelength round-trip optical path $2n_2 t = \\lambda/2$ for cancellation.`;
        stepByStepSolution = [`Verify boundary phase shifts and round-trip path difference $2n_2 t$.`];
      } else {
        if (firstPitfall && m % 2 === 1) {
          questionText = `[${topicTitle} · Pitfall Check #${index}] True or False: Regarding "${conceptTitle}", this statement is physically accurate: "${firstPitfall.flawedReasoning}"`;
          options = ['True', 'False'];
          correctAnswer = 'False';
          explanation = `False. ${firstPitfall.correctConcept}`;
          stepByStepSolution = [firstPitfall.correctConcept];
        } else {
          questionText = `[${topicTitle} · Law Check #${index}] True or False: According to Faraday's Law of Electromagnetic Induction, the induced EMF opposes the change in magnetic flux that produces it ($\\mathcal{E} = -d\\Phi_B/dt$).`;
          options = ['True', 'False'];
          correctAnswer = 'True';
          explanation = `True; the negative sign reflects Lenz's Law and energy conservation.`;
          stepByStepSolution = [`Verify $\\mathcal{E} = -d\\Phi_B/dt$ and Lenz's energy argument.`];
        }
      }
    } else if (subjectId === 'chemistry') {
      const tLower = `${topicId} ${topicTitle}`.toLowerCase();
      const isOrganic =
        tLower.includes('organic') ||
        tLower.includes('substit') ||
        tLower.includes('isomer') ||
        tLower.includes('goc') ||
        tLower.includes('phenol') ||
        tLower.includes('carbonyl') ||
        tLower.includes('nmr') ||
        tLower.includes('pericyclic');
      const isInorganicOrMO =
        tLower.includes('mo') ||
        tLower.includes('cft') ||
        tLower.includes('coord') ||
        tLower.includes('block') ||
        tLower.includes('periodic') ||
        tLower.includes('atomic');

      if (questionType === 'numerical') {
        const variant = m % 4;
        if (isOrganic && variant === 0) {
          // Isoelectric pI calculation
          const pk1 = Number((2.0 + (seed % 5) * 0.2).toFixed(1));
          const pk2 = Number((9.0 + (seed % 4) * 0.2).toFixed(1));
          const pI = ((pk1 + pk2) / 2).toFixed(2);
          questionText = `[${topicTitle} · Model A #${index}] A neutral amino acid has side chain with no ionizable groups and $\\text{p}K_{a1} = ${pk1},\\ \\text{p}K_{a2} = ${pk2}$. Calculate its isoelectric point $\\text{pI}$.`;
          correctAnswer = `${pI}`;
          numericalTolerance = 0.02;
          explanation = `$\\text{pI} = \\frac{${pk1} + ${pk2}}{2} = ${pI}$.`;
          stepByStepSolution = [`Average the two $\\text{p}K_a$ values bracketing the neutral zwitterion.`];
        } else if (isInorganicOrMO || variant === 1) {
          // Octahedral CFSE magnitude: d3 (1.2), d5 low (2.0), d6 low (2.4), d8 (1.2)
          const configs = [
            { label: 'low-spin $d^6$ $[\\text{Fe(CN)}_6]^{4-}$', cfse: '2.4', detail: '$6 \\times 0.4 = 2.4$' },
            { label: 'high-spin $d^3$ $[\\text{Cr(H}_2\\text{O)}_6]^{3+}$', cfse: '1.2', detail: '$3 \\times 0.4 = 1.2$' },
            { label: 'low-spin $d^5$ $[\\text{Fe(CN)}_6]^{3-}$', cfse: '2.0', detail: '$5 \\times 0.4 = 2.0$' },
            { label: 'octahedral $d^8$ $[\\text{Ni(H}_2\\text{O)}_6]^{2+}$', cfse: '1.2', detail: '$6(0.4) - 2(0.6) = 1.2$' },
          ];
          const pick = configs[seed % configs.length];
          questionText = `[${topicTitle} · Model B #${index}] Calculate the magnitude of the Crystal Field Stabilization Energy (CFSE) in multiples of $\\Delta_o$ for ${pick.label}.`;
          correctAnswer = pick.cfse;
          numericalTolerance = 0.05;
          explanation = `Counting $t_{2g}$ ($-0.4\\Delta_o$) and $e_g$ ($+0.6\\Delta_o$) occupancy gives ${pick.detail}\\,\\Delta_o.`;
          stepByStepSolution = [`Assign electrons to $t_{2g}$ and $e_g$ levels: ${pick.detail}.`];
        } else if (variant === 2) {
          // Reaction order rate multiplier in SN2 or second order
          const factor = (seed % 3) + 2; // 2, 3, 4
          const mult = factor * factor;
          questionText = `[${topicTitle} · Model C #${index}] For a bimolecular $S_N2$ reaction obeying $\\text{Rate} = k[\\text{R-X}][\\text{Nu}^-]$, multiplying BOTH substrate and nucleophile concentrations by ${factor} multiplies the reaction rate by what factor?`;
          correctAnswer = `${mult}`;
          explanation = `New rate $= k(${factor}[\\text{R-X}])(${factor}[\\text{Nu}^-]) = ${mult} \\times \\text{Rate}_0$.`;
          stepByStepSolution = [`Evaluate ${factor} \\times ${factor} = ${mult}.`];
        } else {
          // Henderson-Hasselbalch buffer pH when [A-] = 10 * [HA] -> pKa + 1 or equal -> pKa
          const pka = Number((4.0 + (seed % 6) * 0.25).toFixed(2));
          const ratioTen = seed % 2 === 0;
          const ans = (ratioTen ? pka + 1 : pka).toFixed(2);
          questionText = ratioTen
            ? `[${topicTitle} · Model D #${index}] A buffer has $\\text{p}K_a = ${pka.toFixed(2)}$ and conjugate base-to-acid ratio $[\\text{A}^-]/[\\text{HA}] = 10$. Calculate its pH.`
            : `[${topicTitle} · Model D #${index}] A buffer has $\\text{p}K_a = ${pka.toFixed(2)}$ with equimolar $[\\text{A}^-] = [\\text{HA}]$. Calculate its pH.`;
          correctAnswer = ans;
          numericalTolerance = 0.02;
          explanation = `$\\text{pH} = \\text{p}K_a + \\log_{10}([\\text{A}^-]/[\\text{HA}]) = ${ans}$.`;
          stepByStepSolution = [`Substitute ratio into Henderson-Hasselbalch equation.`];
        }
      } else if (questionType === 'single_choice') {
        const variant = m % 4;
        if (isOrganic && variant === 0) {
          const ans = 'Disrotatory ring closure (6π thermal Hückel-type overlap)';
          options = rotateOptions(
            [
              ans,
              'Conrotatory ring closure under thermal conditions',
              'Complete stereochemical racemization via carbocation',
              'Orbital-symmetry forbidden reaction under heat',
            ],
            seed
          );
          questionText = `[${topicTitle} · Model A #${index}] By Woodward-Hoffmann orbital symmetry rules, how does thermal electrocyclization of 1,3,5-hexatriene (6π electrons) proceed?`;
          correctAnswer = ans;
          explanation = `Thermal (4n+2)π electrocyclic closures proceed disrotatorily so terminal same-phase HOMO lobes overlap constructively.`;
          stepByStepSolution = [`Count 6π electrons = 4n+2 -> Thermal = Disrotatory.`];
        } else if (isInorganicOrMO && variant === 1) {
          const ans = 'Thallium ($\\text{Tl}^+$) due to relativistic $6s^2$ inert-pair stabilization';
          options = rotateOptions(
            [
              ans,
              'Boron ($\\text{B}^+$) due to small atomic radius',
              'Aluminium ($\\text{Al}^+$) because $3s^2$ is unreactive',
              'Scandium ($\\text{Sc}^+$) in aqueous complexes',
            ],
            seed
          );
          questionText = `[${topicTitle} · Model B #${index}] In Group 13, which element exhibits a MORE stable $+1$ oxidation state than $+3$ due to the inert-pair effect?`;
          correctAnswer = ans;
          explanation = `Poor d/f shielding in period 6 pulls $6s^2$ electrons inward, favoring $\\text{Tl}^+$ over $\\text{Tl}^{3+}$.`;
          stepByStepSolution = [`Check period 6 heavy p-block inert-pair trend.`];
        } else if (variant === 2) {
          const ans = 'Strictly greater than 1 ($K$ increases with temperature)';
          options = rotateOptions([ans, 'Strictly less than 1 ($K$ decreases)', 'Exactly equal to 1', 'Independent of temperature'], seed);
          questionText = `[${topicTitle} · Model C #${index}] According to the Van 't Hoff equation, raising temperature from $300\\text{ K}$ to $400\\text{ K}$ for an endothermic reaction ($\\Delta H^\\circ > 0$) makes $K_2/K_1$:`;
          correctAnswer = ans;
          explanation = `Endothermic equilibria shift toward products when heated, so $\\ln(K_2/K_1) > 0 \\implies K_2 > K_1$.`;
          stepByStepSolution = [`Apply $\\ln(K_2/K_1) = -\\frac{\\Delta H^\\circ}{R}(1/T_2 - 1/T_1) > 0$.`];
        } else {
          const ans = 'Polar aprotic solvents (DMSO, acetone) because they leave nucleophiles unsolvated';
          options = rotateOptions(
            [
              ans,
              'Protic solvents (water, ethanol) to maximize nucleophile H-bonding',
              'Tertiary substrates to minimize steric hindrance',
              'Complete racemization without backside attack',
            ],
            seed
          );
          questionText = `[${topicTitle} · Model D #${index}] Which solvent class strongly accelerates an anionic $S_N2$ substitution reaction?`;
          correctAnswer = ans;
          explanation = `Polar aprotic solvents solvate counter-cations while leaving anionic nucleophiles bare and highly reactive.`;
          stepByStepSolution = [`Compare nucleophile solvation shells in protic vs aprotic solvents.`];
        }
      } else if (questionType === 'multiple_choice') {
        const c1 = 'Dioxygen ($O_2$) — two unpaired electrons in degenerate $\\pi^*_{2p}$ orbitals';
        const c2 = 'Nitric oxide ($NO$) — odd electron count (15 valence electrons)';
        const c3 = 'Diboron ($B_2$) — two unpaired electrons in $\\pi_{2p}$ orbitals';
        const d1 = 'Dinitrogen ($N_2$) — all electrons fully paired';
        options = rotateOptions([c1, c2, c3, d1], seed);
        correctAnswer = [c1, c2, c3];
        questionText = `[${topicTitle} · Multi-Model #${index}] According to Molecular Orbital Theory, which diatomic species are PARAMAGNETIC? (Select all that apply)`;
        explanation = `$O_2$, $NO$, and $B_2$ each contain unpaired electrons, whereas $N_2$ (14 e⁻) is completely diamagnetic.`;
        stepByStepSolution = [`Fill $\\sigma_{2p}$ and $\\pi_{2p}$ MOs per Hund's rule.`];
      } else if (questionType === 'assertion_reason') {
        const useConcept = firstObs && m % 2 === 1;
        questionText = useConcept
          ? `[${topicTitle} · Chemical Logic #${index}] Evaluate "${conceptTitle}":\nAssertion (A): ${firstObs}\nReason (R): Electronic structure, orbital symmetry, and thermodynamic potential differences dictate chemical equilibria and reactivity.`
          : `[${topicTitle} · Redox Logic #${index}] Evaluate:\nAssertion (A): Combining two half-cell reduction potentials to obtain a third half-cell requires weighting by electron count ($n_3 E_3^\\circ = n_1 E_1^\\circ + n_2 E_2^\\circ$) rather than adding $E_1^\\circ + E_2^\\circ$.\nReason (R): Standard potential $E^\\circ$ is an intensive property, whereas $\\Delta G^\\circ = -nFE^\\circ$ is an extensive thermodynamic state function.`;
        const ans = 'Both Assertion (A) and Reason (R) are TRUE, and Reason (R) is the CORRECT explanation of Assertion (A)';
        options = [
          ans,
          'Both Assertion (A) and Reason (R) are TRUE, but Reason (R) is NOT the correct explanation of Assertion (A)',
          'Assertion (A) is TRUE, but Reason (R) is FALSE',
          'Assertion (A) is FALSE, but Reason (R) is TRUE',
        ];
        correctAnswer = ans;
        explanation = `Extensive Gibbs energy adds directly across steps, yielding electron-weighted Latimer equations for $E^\\circ$.`;
        stepByStepSolution = [`Sum $\\Delta G_3^\\circ = \\Delta G_1^\\circ + \\Delta G_2^\\circ$ and divide by $-n_3 F$.`];
      } else {
        if (firstPitfall && m % 2 === 1) {
          questionText = `[${topicTitle} · Pitfall Check #${index}] True or False: Concerning "${conceptTitle}", this claim is valid: "${firstPitfall.flawedReasoning}"`;
          options = ['True', 'False'];
          correctAnswer = 'False';
          explanation = `False. ${firstPitfall.correctConcept}`;
          stepByStepSolution = [firstPitfall.correctConcept];
        } else {
          questionText = `[${topicTitle} · Equilibrium Check #${index}] True or False: At $298\\text{ K}$, increasing the concentration of a common ion decreases the molar solubility of a sparingly soluble salt while leaving its $K_{sp}$ value unchanged.`;
          options = ['True', 'False'];
          correctAnswer = 'True';
          explanation = `$K_{sp}$ depends only on temperature, so common-ion suppression lowers molar solubility $s$ without changing $K_{sp}$.`;
          stepByStepSolution = [`Verify Le Chatelier equilibrium shift vs temperature-only $K_{sp}$.`];
        }
      }
    } else if (subjectId === 'biology') {
      const tLower = `${topicId} ${topicTitle}`.toLowerCase();
      if (questionType === 'numerical') {
        const variant = m % 4;
        if (variant === 0 || tLower.includes('enzym') || tLower.includes('michaelis')) {
          const km = 10;
          const vmax = 120;
          const s = ((seed % 4) + 1) * 10; // 10, 20, 30, 40
          const v0 = ((vmax * s) / (km + s)).toFixed(1);
          questionText = `[${topicTitle} · Model A #${index}] An enzyme follows Michaelis-Menten kinetics with $V_{\\max} = ${vmax}\\,\\mu\\text{M/min}$ and $K_m = ${km}\\,\\mu\\text{M}$. Calculate initial velocity $v_0$ at $[S] = ${s}\\,\\mu\\text{M}$.`;
          correctAnswer = `${v0}`;
          numericalTolerance = 0.2;
          explanation = `$v_0 = \\frac{${vmax}\\times${s}}{${km}+${s}} = ${v0}\\,\\mu\\text{M/min}$.`;
          stepByStepSolution = [`Apply $v_0 = V_{\\max}[S]/(K_m + [S])$.`];
        } else if (variant === 1 || tLower.includes('hardy') || tLower.includes('allel')) {
          const p = Number((0.1 + (seed % 8) * 0.1).toFixed(2));
          const q = Number((1 - p).toFixed(2));
          const het = (2 * p * q).toFixed(3);
          questionText = `[${topicTitle} · Model B #${index}] In a population in Hardy-Weinberg equilibrium with dominant allele frequency $p = ${p.toFixed(2)}$, calculate expected heterozygote frequency ($2pq$).`;
          correctAnswer = `${het}`;
          numericalTolerance = 0.01;
          explanation = `$q = 1 - ${p.toFixed(2)} = ${q.toFixed(2)}$, so $2pq = ${het}$.`;
          stepByStepSolution = [`Find $q = 1 - p$ and compute $2pq = ${het}$.`];
        } else if (variant === 2 || tLower.includes('phylo')) {
          const diff = ((seed % 5) + 2) * 3; // 6..18
          const rate = 1.5;
          const divTime = diff / (2 * rate);
          questionText = `[${topicTitle} · Model C #${index}] Two sister taxa differ by ${diff} neutral substitutions per kb, and each lineage accumulates mutations at $1.5$ substitutions/kb/Myr. Estimate divergence time (Myr).`;
          correctAnswer = `${divTime}`;
          numericalTolerance = 0.05;
          explanation = `$t = D / (2r) = ${diff} / 3.0 = ${divTime}\\text{ Myr}$.`;
          stepByStepSolution = [`Divide pairwise distance by combined rate $2r = 3.0$.`];
        } else {
          const cycles = (seed % 5) + 3; // 3..7
          const copies = Math.pow(2, cycles);
          questionText = `[${topicTitle} · Model D #${index}] Starting from 1 double-stranded target DNA molecule, how many copies exist after ${cycles} ideal exponential PCR amplification cycles?`;
          correctAnswer = `${copies}`;
          explanation = `$2^{${cycles}} = ${copies}$ copies.`;
          stepByStepSolution = [`Evaluate $N_0 \\cdot 2^n = 2^{${cycles}} = ${copies}$.`];
        }
      } else if (questionType === 'single_choice') {
        const variant = m % 4;
        if (variant === 0) {
          const ans = 'Uncompetitive inhibitor (binds exclusively to the ES complex)';
          options = rotateOptions(
            [
              ans,
              'Competitive inhibitor (binds active site of free enzyme E)',
              'Pure noncompetitive inhibitor (does not alter Km)',
              'Allosteric activator (lowers apparent Km only)',
            ],
            seed
          );
          questionText = `[${topicTitle} · Model A #${index}] Which reversible enzyme inhibitor produces parallel Lineweaver-Burk double-reciprocal plots by decreasing BOTH apparent $V_{\\max}$ and apparent $K_m$ by the same factor?`;
          correctAnswer = ans;
          explanation = `Uncompetitive inhibitors bind only to the $ES$ complex, lowering both $V_{\\max}$ and $K_m$ equally.`;
          stepByStepSolution = [`Check slope $K_m / V_{\\max}$ stays constant for parallel plots.`];
        } else if (variant === 1) {
          const ans = 'Rightward shift (higher $P_{50}$, decreased $O_2$ affinity) promoting tissue unloading';
          options = rotateOptions(
            [
              ans,
              'Leftward shift (lower $P_{50}$, tighter $O_2$ retention)',
              'Complete loss of cooperative sigmoidal binding',
              'Conversion of $HCO_3^-$ directly into hemoglobin',
            ],
            seed
          );
          questionText = `[${topicTitle} · Model B #${index}] In actively respiring skeletal muscle, elevated $CO_2$ and lowered blood pH trigger the Bohr shift on hemoglobin. What happens?`;
          correctAnswer = ans;
          explanation = `Protonation stabilizes hemoglobin's taut (T) state, shifting the curve right and releasing more $O_2$ to muscles.`;
          stepByStepSolution = [`Apply Bohr effect: high $[H^+]/CO_2$ stabilizes deoxy-Hb.`];
        } else if (variant === 2) {
          const ans = 'Sepals, Sepals, Carpels, Carpels';
          options = rotateOptions([ans, 'Petals, Petals, Stamens, Stamens', 'Carpels, Stamens, Stamens, Carpels', 'Sepals, Petals, Petals, Sepals'], seed);
          questionText = `[${topicTitle} · Model C #${index}] In the ABC model of floral organ identity, a loss-of-function Class B mutant produces which whorl sequence from outside inward?`;
          correctAnswer = ans;
          explanation = `Without B, whorl 2 (A+B) reduces to A (sepals) and whorl 3 (B+C) reduces to C (carpels).`;
          stepByStepSolution = [`Substitute $B = 0$ into (A, A+B, B+C, C).`];
        } else {
          const ans = 'CD8+ cytotoxic T lymphocytes';
          options = rotateOptions([ans, 'CD4+ helper T cells', 'Naive IgM B cells', 'Basophils'], seed);
          questionText = `[${topicTitle} · Model D #${index}] Which immune cell type directly recognizes endogenous intracellular peptides presented on MHC Class I molecules?`;
          correctAnswer = ans;
          explanation = `By the Rule of 8 ($1 \\times 8 = 8$), MHC-I pairs with CD8+ cytotoxic T cells.`;
          stepByStepSolution = [`Match MHC-I to CD8+ and MHC-II to CD4+.`];
        }
      } else if (questionType === 'multiple_choice') {
        const c1 = 'Descending Loop of Henle is water-permeable while thick ascending limb actively pumps NaCl without water exit';
        const c2 = 'ADH (vasopressin) inserts aquaporin-2 water channels into collecting duct principal cells';
        const c3 = 'Osmotic water movement always flows toward lower (more negative) water potential $\\Psi = \\Psi_s + \\Psi_p$';
        const d1 = 'Pure water at atmospheric pressure has $\\Psi_s = -10\\text{ MPa}$';
        options = rotateOptions([c1, c2, c3, d1], seed);
        correctAnswer = [c1, c2, c3];
        questionText = `[${topicTitle} · Multi-Model #${index}] Which physiological transport principles are TRUE? (Select all that apply)`;
        explanation = `Pure distilled water at atmospheric pressure has $\\Psi = 0$; all three osmoregulatory statements are true.`;
        stepByStepSolution = [`Verify countercurrent multiplier, ADH aquaporins, and $\\Psi$ sign convention.`];
      } else if (questionType === 'assertion_reason') {
        const useConcept = firstObs && m % 2 === 1;
        questionText = useConcept
          ? `[${topicTitle} · Bio Logic #${index}] Consider "${conceptTitle}":\nAssertion (A): ${firstObs}\nReason (R): Cellular physiology and evolutionary trees operate through conserved molecular gradients and shared ancestry.`
          : `[${topicTitle} · Bioenergetics #${index}] Consider:\nAssertion (A): Chemical uncouplers like 2,4-DNP stop mitochondrial ATP synthesis while increasing oxygen consumption.\nReason (R): Protonophores collapse the inner-membrane electrochemical $\\Delta p$ gradient, removing thermodynamic back-pressure on the electron transport chain.`;
        const ans = 'Both Assertion (A) and Reason (R) are TRUE, and Reason (R) is the CORRECT explanation of Assertion (A)';
        options = [
          ans,
          'Both Assertion (A) and Reason (R) are TRUE, but Reason (R) is NOT the correct explanation of Assertion (A)',
          'Assertion (A) is TRUE, but Reason (R) is FALSE',
          'Assertion (A) is FALSE, but Reason (R) is TRUE',
        ];
        correctAnswer = ans;
        explanation = `Uncouplers dissipate the proton gradient as heat, decoupling oxidation from ATP synthase phosphorylation.`;
        stepByStepSolution = [`Connect proton-motive force collapse to unchecked ETC flux.`];
      } else {
        if (firstPitfall && m % 2 === 1) {
          questionText = `[${topicTitle} · Pitfall Check #${index}] True or False: Regarding "${conceptTitle}", this claim holds: "${firstPitfall.flawedReasoning}"`;
          options = ['True', 'False'];
          correctAnswer = 'False';
          explanation = `False. ${firstPitfall.correctConcept}`;
          stepByStepSolution = [firstPitfall.correctConcept];
        } else {
          questionText = `[${topicTitle} · Cladistics Check #${index}] True or False: In cladistics, a monophyletic taxon must include an ancestral species and ALL of its evolutionary descendants.`;
          options = ['True', 'False'];
          correctAnswer = 'True';
          explanation = `True; omitting any descendant lineage renders a grouping paraphyletic.`;
          stepByStepSolution = [`Compare monophyletic vs paraphyletic definitions.`];
        }
      }
    } else if (subjectId === 'english') {
      const roots = [
        { root: 'chron', meaning: 'time', example: 'anachronism' },
        { root: 'bene', meaning: 'good / well', example: 'benefactor' },
        { root: 'path', meaning: 'feeling / suffering', example: 'empathy' },
        { root: 'mal', meaning: 'bad / ill', example: 'malevolent' },
        { root: 'omni', meaning: 'all', example: 'omniscient' },
      ];
      const rPick = roots[seed % roots.length];
      if (questionType === 'numerical') {
        const meters = [
          { name: 'Iambic Pentameter', count: '10' },
          { name: 'Alexandrine (Hexameter)', count: '12' },
          { name: 'Iambic Tetrameter', count: '8' },
          { name: 'English Haiku total', count: '17' },
        ];
        const mPick = meters[seed % meters.length];
        questionText = `[${topicTitle} · Prosody #${index}] In classical English prosody, how many metric syllables comprise a standard line/stanza of ${mPick.name}?`;
        correctAnswer = mPick.count;
        explanation = `${mPick.name} totals ${mPick.count} standard syllables.`;
        stepByStepSolution = [`Count feet/lines in ${mPick.name} = ${mPick.count} syllables.`];
      } else if (questionType === 'single_choice') {
        const variant = m % 3;
        if (variant === 0) {
          const ans = `"${rPick.root}" means "${rPick.meaning}" (as in "${rPick.example}")`;
          options = rotateOptions(
            [
              ans,
              `"${rPick.root}" means "water"`,
              `"${rPick.root}" means "opposite / against"`,
              `"${rPick.root}" means "ancient stone"`,
            ],
            seed
          );
          questionText = `[${topicTitle} · Etymology #${index}] Which definition accurately captures the classical morpheme \`${rPick.root}\`?`;
          correctAnswer = ans;
          explanation = `The root \`${rPick.root}\` derives from "${rPick.meaning}", seen in words like "${rPick.example}".`;
          stepByStepSolution = [`Trace cognate "${rPick.example}" back to root "${rPick.root}".`];
        } else if (variant === 1) {
          const ans = 'Free indirect discourse';
          options = rotateOptions([ans, 'Epistolary framing', 'Periodic subordination', 'Dramatic aside'], seed);
          questionText = `[${topicTitle} · Narratology #${index}] Which narrative technique renders a character's interior questions and subjective idioms inside third-person past-tense narration without quotation marks?`;
          correctAnswer = ans;
          explanation = `Free indirect discourse merges third-person grammatical perspective with first-person interior voice.`;
          stepByStepSolution = [`Identify blended narrator/character voice.`];
        } else {
          const ans = 'To dramatize tension between pastoral tradition and urban mechanization through contrasting diction and tempo.';
          options = rotateOptions(
            [
              ans,
              'To reject all figurative language in favor of raw numerical tables.',
              'To introduce unintentional chronological errors in syntax.',
              'To enforce neutral legalistic neutrality devoid of mood.',
            ],
            seed
          );
          questionText = `[${topicTitle} · Rhetoric #${index}] An essay juxtaposes archaic pastoral vocabulary with abrupt, staccato modern clauses. What rhetorical effect does this shift achieve?`;
          correctAnswer = ans;
          explanation = `Pairing form (staccato vs archaic) with theme intensifies the contrast between tradition and mechanization.`;
          stepByStepSolution = [`Link syntactic contrast directly to thematic tension.`];
        }
      } else if (questionType === 'multiple_choice') {
        const c1 = 'Having finished the manuscript after midnight, the printer ran out of ink.';
        const c2 = 'Covered in thick cobwebs, Professor Albright spotted an annotated first edition.';
        const c3 = 'Analyzing the statistical correlation, the hypothesis was approved by the panel.';
        const d1 = 'Running toward the departing train, Julian dropped his briefcase on the platform.';
        options = rotateOptions([c1, c2, c3, d1], seed);
        correctAnswer = [c1, c2, c3];
        questionText = `[${topicTitle} · Syntax Audit #${index}] Which sentences contain a DANGLING or MISPLACED modifier? (Select all that apply)`;
        explanation = `Only Julian logically runs toward the train; printers do not write manuscripts, Professor Albright was not covered in cobwebs, and hypotheses cannot analyze correlations.`;
        stepByStepSolution = [`Verify whether the grammatical subject after the comma can perform the participial phrase.`];
      } else if (questionType === 'assertion_reason') {
        questionText = `[${topicTitle} · Logic Check #${index}] Evaluate:\nAssertion (A): A sound deductive syllogism guarantees a true conclusion whenever both premises are true.\nReason (R): Valid deductive structure transmits truth necessarily from premises to conclusion, unlike probabilistic inductive inference.`;
        const ans = 'Both Assertion (A) and Reason (R) are TRUE, and Reason (R) is the CORRECT explanation of Assertion (A)';
        options = [
          ans,
          'Both Assertion (A) and Reason (R) are TRUE, but Reason (R) is NOT the correct explanation of Assertion (A)',
          'Assertion (A) is TRUE, but Reason (R) is FALSE',
          'Assertion (A) is FALSE, but Reason (R) is TRUE',
        ];
        correctAnswer = ans;
        explanation = `Deductive soundness combines structural validity with factually true premises.`;
        stepByStepSolution = [`Distinguish deductive necessity from inductive likelihood.`];
      } else {
        if (firstPitfall && m % 2 === 1) {
          questionText = `[${topicTitle} · Editorial Check #${index}] True or False: Regarding "${conceptTitle}", this claim is grammatically/rhetorically sound: "${firstPitfall.flawedReasoning}"`;
          options = ['True', 'False'];
          correctAnswer = 'False';
          explanation = `False. ${firstPitfall.correctConcept}`;
          stepByStepSolution = [firstPitfall.correctConcept];
        } else {
          questionText = `[${topicTitle} · Punctuation Check #${index}] True or False: Joining two independent clauses with only a comma (without a coordinating conjunction) creates a comma splice error in formal prose.`;
          options = ['True', 'False'];
          correctAnswer = 'True';
          explanation = `True; use a semicolon, period, or comma + FANBOYS conjunction.`;
          stepByStepSolution = [`Check independent clause boundary punctuation rules.`];
        }
      }
    } else {
      // Data Science
      if (questionType === 'code_output') {
        const lam = (seed % 3 + 1) * 4; // 4, 8, 12
        const sigma = 2;
        const dVal = ((sigma * sigma) / (sigma * sigma + lam)).toFixed(2);
        options = rotateOptions([dVal, '0.95', '1.00', '0.05'], seed);
        questionText = `[${topicTitle} · Python ML Trace #${index}] What numerical value does this Ridge spectral shrinkage snippet print?\n\`\`\`python\nsigma, lam = ${sigma}, ${lam}\nfilter_factor = (sigma ** 2) / (sigma ** 2 + lam)\nprint(f"{filter_factor:.2f}")\n\`\`\``;
        correctAnswer = dVal;
        explanation = `$d = ${sigma}^2 / (${sigma}^2 + ${lam}) = 4 / ${4 + lam} = ${dVal}$.`;
        stepByStepSolution = [`Evaluate $4 / ${4 + lam} = ${dVal}$.`];
      } else if (questionType === 'numerical') {
        const variant = m % 2;
        if (variant === 0) {
          const tp = 75 + (seed % 15);
          const fp = 10 + (seed % 8);
          const prec = (tp / (tp + fp)).toFixed(3);
          questionText = `[${topicTitle} · Model A #${index}] A classifier records $TP = ${tp}, FP = ${fp}, FN = 12$. Calculate Precision to 3 decimal places.`;
          correctAnswer = prec;
          numericalTolerance = 0.005;
          explanation = `$\\text{Precision} = ${tp} / (${tp} + ${fp}) = ${prec}$.`;
          stepByStepSolution = [`Compute $TP / (TP + FP) = ${prec}$.`];
        } else {
          const alpha0 = 2;
          const beta0 = 8;
          const succ = (seed % 5) + 4;
          const nTrials = 10;
          const mean = ((alpha0 + succ) / (alpha0 + beta0 + nTrials)).toFixed(2);
          questionText = `[${topicTitle} · Model B #${index}] Starting from a Beta(2, 8) prior, you observe ${succ} successes in 10 Binomial trials. Compute the posterior mean.`;
          correctAnswer = mean;
          numericalTolerance = 0.01;
          explanation = `Posterior is Beta(${alpha0 + succ}, ${beta0 + nTrials - succ}), whose mean is $(${alpha0 + succ})/20 = ${mean}$.`;
          stepByStepSolution = [`Compute $(\\alpha + k)/(\\alpha + \\beta + n) = ${mean}$.`];
        }
      } else if (questionType === 'single_choice') {
        const variant = m % 3;
        if (variant === 0) {
          const ans = 'Concordance probability $P(\\text{score}(X^+) > \\text{score}(X^-))$';
          options = rotateOptions([ans, 'Raw accuracy at fixed threshold 0.5', 'False discovery rate', 'KL divergence between logits and labels'], seed);
          questionText = `[${topicTitle} · Model A #${index}] What does the Area Under the ROC Curve (ROC-AUC) directly equal?`;
          correctAnswer = ans;
          explanation = `ROC-AUC equals the Mann-Whitney concordance probability that a random positive outranks a random negative.`;
          stepByStepSolution = [`Relate trapezoidal ROC integral to pairwise rank concordance.`];
        } else if (variant === 1) {
          const ans = 'Lasso ($L_1$) Regularization';
          options = rotateOptions([ans, 'Ridge ($L_2$) Regularization', 'Mini-batch gradient shuffling', 'Mean-centering features'], seed);
          questionText = `[${topicTitle} · Model B #${index}] Which penalty geometry drives non-informative regression coefficients strictly to zero for sparse feature selection?`;
          correctAnswer = ans;
          explanation = `Diamond-shaped $L_1$ constraint contours intersect axes at exact zeros.`;
          stepByStepSolution = [`Compare $L_1$ diamond vertices vs $L_2$ circular contours.`];
        } else {
          const ans = 'Negative functional gradient pseudo-residuals $-\\partial L / \\partial F(x_i)$';
          options = rotateOptions([ans, 'Unweighted random bootstrap labels only', 'First principal component scores', 'Inverse Hessian eigenvalues'], seed);
          questionText = `[${topicTitle} · Model C #${index}] In Gradient Boosted Decision Trees (GBDT), what target does each new tree fit at boosting round $m$?`;
          correctAnswer = ans;
          explanation = `Successive regression trees approximate the negative gradient direction in function space.`;
          stepByStepSolution = [`Recall Friedman's functional gradient boosting update.`];
        }
      } else if (questionType === 'multiple_choice') {
        const c1 = 'Early stopping monitored on held-out validation loss';
        const c2 = 'L2 weight decay regularization';
        const c3 = 'Cross-validated ensemble bagging';
        const d1 = 'Adding unregularized polynomial degree without extra samples';
        options = rotateOptions([c1, c2, c3, d1], seed);
        correctAnswer = [c1, c2, c3];
        questionText = `[${topicTitle} · Multi-Model #${index}] Which techniques reduce generalization variance (overfitting)? (Select all that apply)`;
        explanation = `Adding high-degree terms without more data increases variance and worsens overfitting.`;
        stepByStepSolution = [`Evaluate each item along the bias-variance trade-off.`];
      } else if (questionType === 'assertion_reason') {
        questionText = `[${topicTitle} · Inference Logic #${index}] Evaluate:\nAssertion (A): Data leakage from fitting scalers before train-test splitting inflates cross-validation metrics.\nReason (R): Global mean/variance statistics expose held-out test distribution information to training transformations.`;
        const ans = 'Both Assertion (A) and Reason (R) are TRUE, and Reason (R) is the CORRECT explanation of Assertion (A)';
        options = [
          ans,
          'Both Assertion (A) and Reason (R) are TRUE, but Reason (R) is NOT the correct explanation of Assertion (A)',
          'Assertion (A) is TRUE, but Reason (R) is FALSE',
          'Assertion (A) is FALSE, but Reason (R) is TRUE',
        ];
        correctAnswer = ans;
        explanation = `Preprocessing parameters must be fit strictly inside training folds and only applied to validation/test folds.`;
        stepByStepSolution = [`Enforce strict pipeline encapsulation inside CV folds.`];
      } else {
        questionText = `[${topicTitle} · Statistical Check #${index}] True or False: Under the Central Limit Theorem, standardized sample means of i.i.d. finite-variance draws converge in distribution to a Normal distribution as $n \\to \\infty$.`;
        options = ['True', 'False'];
        correctAnswer = 'True';
        explanation = `True; finite mean and variance suffice for asymptotic normality of sample means.`;
        stepByStepSolution = [`Verify finite variance assumption of Lindeberg-Levy CLT.`];
      }
    }

    if (hints.length === 0) {
      hints = [
        `Identify the core theorem governing ${conceptTitle}.`,
        firstObs || `Verify boundary conditions and units in ${topicTitle}.`,
      ];
    }

    return {
      id,
      subjectId,
      examTracks,
      chapterId,
      topicId,
      subtopicId: conceptEntry?.subtopicId ?? topicId,
      conceptId: conceptEntry?.id ?? `concept-${topicId}-topic`,
      difficulty,
      questionType,
      questionText,
      options,
      correctAnswer,
      numericalTolerance,
      explanation,
      stepByStepSolution,
      hints,
      tags: [topicTitle, conceptTitle, subjectId, difficulty, `Model-${(m % 5) + 1}`],
      source: `LearnCo authored multi-model practice (#${index}; not a previous-year question)`,
      sourceType: 'learnco_authored',
      verificationStatus: 'ai_synthesized',
      version: 1,
    };
  }
}
