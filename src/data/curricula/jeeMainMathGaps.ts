import type { ChapterAddition } from './curriculumExpansion';
import type { ExamTrackId } from '../../types/curriculum';

// Topics listed in the NTA JEE (Main) 2027 Mathematics syllabus that had no lesson text.
const T: ExamTrackId[] = ['jee_main'];

type Lesson = [
  id: string, title: string, summary: string, theory: string, intuition: string,
  formulas: [string, string][], observations: string[],
  example: [problem: string, steps: string[], answer: string],
  pitfall: [title: string, wrong: string, right: string, counter: string],
  check: [prompt: string, options: string[], correctIndex: number, explanation: string],
];

const concept = ([id, title, summary, theory, intuition, formulas, observations, example, pitfall, check]: Lesson) => ({
  id, title, summary, difficulty: 'medium' as const, estimatedMinutes: 20, xpReward: 35, examTracks: T,
  formalDefinition: theory, intuitiveExplanation: intuition,
  keyFormulas: formulas.map(([label, latex]) => ({ label, latex, explanation: label })),
  keyObservations: observations,
  workedExamples: [{ id: `we-${id}`, title: `${title} application`, difficulty: 'medium' as const,
    problemStatement: example[0], stepByStepSolution: example[1], finalAnswer: example[2],
    keyTakeaway: 'Check the physical assumptions and units before applying the result.' }],
  commonPitfalls: [{ id: `cp-${id}`, trapTitle: pitfall[0], flawedReasoning: pitfall[1], correctConcept: pitfall[2], counterExample: pitfall[3] }],
  prerequisites: [], relatedConcepts: [],
  miniCheckQuestion: { prompt: check[0], options: check[1], correctIndex: check[2], explanation: check[3] },
});

const addition = (chapterId: string, key: string, title: string, lessons: Lesson[]): ChapterAddition => ({
  subjectId: 'math', chapterId, examTracks: T,
  topics: [{
    id: `jm-topic-${key}`, title, description: `${title} (JEE Main syllabus topics).`, estimatedHours: lessons.length,
    subtopics: [{ id: `jm-sub-${key}`, title, description: title, concepts: lessons.map(concept) }],
  }],
});

export const JEE_MAIN_MATH_GAPS: ChapterAddition[] = [
  addition("math-ch-completion-foundations", "math-power-set-ap", "Power Sets and Progressions", [
    ["jm-power-set-ap",
     "Power Set and Arithmetic Progression",
     "Counting subsets and equally spaced sequences.",
     "The power set of A is the set of all subsets of A, including the empty set and A. If A has n elements its power set has 2^n elements. An arithmetic progression has a constant difference d: the nth term is a + (n−1)d and the sum of n terms is n/2 [2a + (n−1)d]. The arithmetic mean of a and b is (a+b)/2.",
     "Each element is either in or out of a subset.",
     [["Size of power set", "|P(A)|=2^n"], ["AP sum", "S_n=\\frac n2[2a+(n-1)d]"]],
     ["A set with n elements has 2^n − 1 non-empty subsets.", "Inserting n arithmetic means between a and b gives d = (b−a)/(n+1)."],
     ["Insert three arithmetic means between 2 and 18.", ["d = (18−2)/4 = 4.", "Add 4 repeatedly.", "Means are 6, 10, 14."], "6, 10, 14"],
     ["Forgetting the empty set", "A 3 element set has 7 subsets.", "It has 8 including the empty set.", "{} is a subset of every set."],
     ["The number of elements in the power set of {1,2,3,4} is:", ["16", "8", "15", "4"], 0, "2^4 = 16."]],
  ]),
  addition("math-ch-jee-vectors-3d-ode", "math-adjoint-area", "Determinant Applications", [
    ["jm-adjoint-area",
     "Adjoint, Inverse and Area of a Triangle",
     "Determinant tools for matrices and coordinates.",
     "The adjoint of a square matrix is the transpose of its cofactor matrix, and A adj(A) = det(A) I. If det(A) is nonzero, the inverse is adj(A)/det(A). The area of a triangle with vertices (x1,y1), (x2,y2), (x3,y3) is half the absolute value of the determinant with rows (xi, yi, 1); it is zero exactly when the points are collinear.",
     "The determinant measures signed area scaling.",
     [["Inverse", "A^{-1}=\\frac{\\operatorname{adj}A}{\\det A}"], ["Area", "\\Delta=\\tfrac12\\left|x_1(y_2-y_3)+x_2(y_3-y_1)+x_3(y_1-y_2)\\right|"]],
     ["det(adj A) = det(A)^(n−1) for order n.", "For a 2×2 matrix swap the diagonal and negate the other entries."],
     ["Find the inverse of [[2,1],[5,3]].", ["det = 6 − 5 = 1.", "adj = [[3,−1],[−5,2]].", "Inverse equals the adjoint."], "[[3,−1],[−5,2]]"],
     ["Adjoint without transpose", "The adjoint is the cofactor matrix.", "It is the transpose of the cofactor matrix.", "The difference shows whenever the cofactor matrix is not symmetric."],
     ["The area of the triangle (0,0), (4,0), (0,3) is:", ["6", "12", "7", "5"], 0, "Half of 4×3."]],
  ]),
  addition("math-ch-conics-geo", "math-lines-centres", "Straight Lines and Triangle Centres", [
    ["jm-lines-centres",
     "Section Formula, Angle Between Lines and Triangle Centres",
     "Core straight line results.",
     "The point dividing (x1,y1) and (x2,y2) internally in ratio m:n is ((mx2+nx1)/(m+n), (my2+ny1)/(m+n)). The acute angle between lines of slopes m1 and m2 satisfies tan θ = |(m1−m2)/(1+m1m2)|. Three lines are concurrent when they pass through one point. The medians meet at the centroid, altitudes at the orthocentre and perpendicular bisectors at the circumcentre; the centroid divides the segment from orthocentre to circumcentre in ratio 2:1.",
     "Each centre is a point of concurrency.",
     [["Centroid", "G=\\left(\\tfrac{x_1+x_2+x_3}{3},\\tfrac{y_1+y_2+y_3}{3}\\right)"], ["Angle", "\\tan\\theta=\\left|\\frac{m_1-m_2}{1+m_1m_2}\\right|"]],
     ["In a right triangle the orthocentre is the right angle vertex.", "Its circumcentre is the midpoint of the hypotenuse."],
     ["For (0,0), (6,0), (0,8) find the centroid, orthocentre and circumcentre.", ["Centroid is the average: (2, 8/3).", "Right angle at origin gives orthocentre (0,0).", "Circumcentre is the hypotenuse midpoint (3,4)."], "(2, 8/3), (0,0), (3,4)"],
     ["Perpendicular lines and the angle formula", "Substitute m1m2 = −1 and get tanθ = 0.", "The denominator vanishes, so the angle is 90°.", "Lines y = x and y = −x are perpendicular."],
     ["The point dividing (1,2) and (7,8) in ratio 1:2 is:", ["(3,4)", "(5,6)", "(4,5)", "(2,3)"], 0, "((7+2)/3, (8+4)/3)."]],
  ]),
  addition("math-ch-jee-vectors-3d-ode", "math-direction-lines", "Lines in Space", [
    ["jm-direction-lines",
     "Direction Cosines and Equation of a Line in Space",
     "Describing lines in three dimensions.",
     "Direction cosines l, m, n are cosines of the angles a line makes with the axes and satisfy l²+m²+n² = 1. Direction ratios are any numbers proportional to them. The line through position vector a parallel to b is r = a + λb, or (x−x1)/a = (y−y1)/b = (z−z1)/c. The angle between two lines follows from the dot product of their direction vectors.",
     "A point and a direction fix a line.",
     [["Vector form", "\\vec r=\\vec a+\\lambda\\vec b"], ["Angle", "\\cos\\theta=\\frac{|\\vec b_1\\cdot\\vec b_2|}{|\\vec b_1||\\vec b_2|}"]],
     ["Skew lines neither intersect nor are parallel.", "Direction ratios of a segment are coordinate differences."],
     ["Find the direction cosines of the line with ratios 2, −1, 2.", ["Magnitude = √9 = 3.", "Divide each ratio by 3.", "(2/3, −1/3, 2/3)."], "±(2/3, −1/3, 2/3)"],
     ["Ratios used as cosines", "The direction ratios satisfy l²+m²+n² = 1.", "Only the normalised cosines do.", "Ratios 2, −1, 2 have squares summing to 9."],
     ["Lines with direction ratios (1,0,0) and (1,1,0) make an angle of:", ["45°", "90°", "30°", "60°"], 0, "cosθ = 1/√2."]],
  ]),
  addition("math-ch-prob-stats", "math-dispersion-rules", "Dispersion and Probability Rules", [
    ["jm-dispersion-rules",
     "Grouped Data, Mean Deviation and Multiplication Theorem",
     "Spread of data and joint probability.",
     "For grouped data use class midpoints xi with frequencies fi. Mean deviation about the mean or median is the frequency weighted average of absolute deviations. The multiplication theorem states P(A∩B) = P(A) P(B|A); for independent events it is P(A)P(B).",
     "Absolute deviations measure typical distance from the centre.",
     [["Mean deviation", "MD=\\frac{\\sum f_i|x_i-a|}{\\sum f_i}"], ["Multiplication", "P(A\\cap B)=P(A)P(B\\mid A)"]],
     ["Mean deviation is least about the median.", "Independent is different from mutually exclusive."],
     ["Find the mean deviation about the mean of 2, 4, 6, 8.", ["Mean = 5.", "Deviations 3, 1, 1, 3.", "Average = 2."], "2"],
     ["Signed deviations", "Average the deviations without modulus.", "They always sum to zero about the mean.", "(−3)+(−1)+1+3 = 0."],
     ["Two cards are drawn without replacement. P(both aces) is:", ["1/221", "1/169", "1/26", "2/51"], 0, "(4/52)(3/51) = 1/221."]],
  ]),
];
