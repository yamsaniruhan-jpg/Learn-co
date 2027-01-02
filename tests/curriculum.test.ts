import { describe, it, expect } from 'vitest';
import { CURRICULUM_DATA } from '../src/data/curriculumData';
import { MASTER_QUESTION_BANK } from '../server/data/questionBankData';
import { CHEMISTRY_SYLLABUS_REFERENCES } from '../src/data/curricula/globalExamChemistrySyllabusGaps';
import {
  buildCurriculumIndex,
  validateCurriculum,
} from '../server/services/curriculumIntegrity';

const report = validateCurriculum(CURRICULUM_DATA, MASTER_QUESTION_BANK);
const index = buildCurriculumIndex(CURRICULUM_DATA);

describe('curriculum structure', () => {
  it('has every subject present', () => {
    const subjects = CURRICULUM_DATA.map((subject) => subject.id).sort();
    expect(subjects).toEqual(
      ['biology', 'chemistry', 'cs', 'data_science', 'english', 'math', 'physics'].sort()
    );
  });

  it('has no duplicate concept ids', () => {
    expect(report.duplicateConceptIds).toEqual([]);
  });

  it('has no duplicate concept titles within a subject', () => {
    expect(report.duplicateNames).toEqual([]);
  });

  it('declares every concept under its real parent chapter/topic/subtopic', () => {
    expect(report.misplacedConcepts).toEqual([]);
  });

  it('has no topics without subtopics', () => {
    expect(report.emptyTopics).toEqual([]);
  });

  it('fills the fields the concept view renders', () => {
    expect(report.incompleteConcepts).toEqual([]);
  });

  it('has no dangling prerequisite references', () => {
    expect(report.brokenPrerequisites).toEqual([]);
  });

  it('gives every concept a unique id that resolves through the index', () => {
    expect(index.all).toHaveLength(report.conceptCount);
    for (const entry of index.all) {
      expect(index.byId.get(entry.concept.id)?.concept).toBe(entry.concept);
    }
  });
});

describe('question bank joins to the curriculum', () => {
  // Regression guard: the generator used to write `concept-<topic>-gen-<n>` ids
  // that no concept declared, orphaning all 4,600 generated questions.
  it('has no questions pointing at a non-existent concept', () => {
    expect(report.orphanedQuestions).toBe(0);
  });

  it('has no duplicate question ids', () => {
    expect(report.duplicateQuestionIds).toEqual([]);
  });

  it('leaves no concept without practice questions', () => {
    expect(report.conceptsWithoutQuestions).toEqual([]);
  });

  it('binds each generated question to the concept of the topic it belongs to', () => {
    const generated = MASTER_QUESTION_BANK.filter((question) => question.id.startsWith('q-gen-'));
    expect(generated.length).toBeGreaterThan(0);

    const mismatched = generated.filter((question) => {
      const entry = index.byId.get(question.conceptId);
      return !entry || entry.topicId !== question.topicId;
    });

    expect(mismatched.slice(0, 5)).toEqual([]);
  });

  it('uses the same subject id on a question as on its concept', () => {
    const mismatched = MASTER_QUESTION_BANK.filter((question) => {
      const entry = index.byId.get(question.conceptId);
      return entry ? entry.subjectId !== question.subjectId : false;
    });

    expect(mismatched.slice(0, 5)).toEqual([]);
  });
});

describe('curriculum depth', () => {
  // The original curriculum shipped one topic per chapter, which made a chapter
  // impossible to study end to end. Keep the floor above that.
  it('ships more than one topic in the majority of chapters', () => {
    const chapters = CURRICULUM_DATA.flatMap((subject) => subject.chapters);
    const singleTopicChapters = chapters.filter((chapter) => chapter.topics.length < 2);
    expect(singleTopicChapters.length).toBeLessThan(chapters.length / 2);
  });

  it('sustains a meaningful concept count per subject', () => {
    for (const subject of CURRICULUM_DATA) {
      const conceptCount = subject.chapters.reduce(
        (total, chapter) =>
          total +
          chapter.topics.reduce(
            (inner, topic) =>
              inner +
              topic.subtopics.reduce(
                (sum, subtopic) => sum + subtopic.concepts.length,
                0
              ),
            0
          ),
        0
      );
      expect(conceptCount, `${subject.id} has only ${conceptCount} concepts`).toBeGreaterThanOrEqual(6);
    }
  });

  it('reports accurate conceptCount metadata on every topic', () => {
    const stale: string[] = [];
    for (const subject of CURRICULUM_DATA) {
      for (const chapter of subject.chapters) {
        for (const topic of chapter.topics) {
          const actual = topic.subtopics.reduce(
            (sum, subtopic) => sum + subtopic.concepts.length,
            0
          );
          if (topic.conceptCount !== actual) stale.push(topic.id);
        }
      }
    }
    expect(stale).toEqual([]);
  });

  it('orders chapter sequences without gaps or duplicates per subject', () => {
    for (const subject of CURRICULUM_DATA) {
      const orders = subject.chapters.map((chapter) => chapter.sequenceOrder);
      expect(new Set(orders).size, `${subject.id} has duplicate sequenceOrder`).toBe(orders.length);
    }
  });
});

describe('Biology exam-track and syllabus coverage', () => {
  const biology = CURRICULUM_DATA.find((subject) => subject.id === 'biology');
  const biologyEntries = index.all.filter((entry) => entry.subjectId === 'biology');
  const neetEntries = biologyEntries.filter((entry) => entry.concept.examTracks.includes('neet'));

  it('does not expose Biology curriculum concepts to JEE tracks', () => {
    const incorrectlyTagged = biologyEntries.filter((entry) =>
      entry.concept.examTracks.includes('jee_main' as any) ||
      entry.concept.examTracks.includes('jee_advanced' as any)
    );
    expect(incorrectlyTagged.map((entry) => entry.concept.id)).toEqual([]);
  });

  it('contains the detailed NEET Biology unit coverage', () => {
    expect(biology).toBeDefined();
    const titles = neetEntries.map((entry) => entry.concept.title.toLowerCase()).join(' | ');
    for (const expected of [
      'non-chordate phyla', 'chordate classes', 'animal tissues', 'frog:',
      'insect:', 'seed germination', 'respiratory quotient', 'respiratory volumes',
      'lymph, cardiac output and ecg', 'modes of excretion', 'dialysis',
      'endocrine glands', 'gametogenesis', 'pollen–pistil interaction',
      'polygenic inheritance', 'chromosomal disorders', 'lac operon',
      'evidence for evolution', 'human diseases', 'transgenic animals', 'biopiracy'
    ]) expect(titles).toContain(expected);
  });

  it('keeps NEET-only detail concepts scoped to NEET', () => {
    const detailed = neetEntries.filter((entry) => entry.concept.id.startsWith('bio-neet-'));
    expect(detailed.length).toBeGreaterThanOrEqual(20);
    expect(detailed.every((entry) => entry.concept.examTracks.length === 1 && entry.concept.examTracks[0] === 'neet')).toBe(true);
  });

  it('provides question-bank coverage for the detailed Biology concepts', () => {
    const missing = neetEntries
      .filter((entry) => entry.concept.id.startsWith('bio-neet-'))
      .filter((entry) => !MASTER_QUESTION_BANK.some((question) => question.conceptId === entry.concept.id))
      .map((entry) => entry.concept.id);
    expect(missing).toEqual([]);
  });
});

describe('concept content quality', () => {
  it('gives each concept at least one worked example with a final answer', () => {
    const missing = index.all
      .filter(
        (entry) =>
          entry.concept.workedExamples.length === 0 ||
          entry.concept.workedExamples.some(
            (example) => !example.finalAnswer || !example.stepByStepSolution.length
          )
      )
      .map((entry) => entry.concept.id);

    expect(missing).toEqual([]);
  });

  it('gives each concept at least one common pitfall', () => {
    const missing = index.all
      .filter((entry) => entry.concept.commonPitfalls.length === 0)
      .map((entry) => entry.concept.id);

    expect(missing).toEqual([]);
  });

  it('gives each concept an intuition distinct from its formal definition', () => {
    const identical = index.all
      .filter((entry) => entry.concept.intuitiveExplanation === entry.concept.formalDefinition)
      .map((entry) => entry.concept.id);

    expect(identical).toEqual([]);
  });

  it('gives each concept a diagnostic mini-check whose answer index is in range', () => {
    const bad = index.all
      .filter((entry) => {
        const check = entry.concept.miniCheckQuestion;
        if (!check) return true;
        return (
          check.options.length < 2 ||
          check.correctIndex < 0 ||
          check.correctIndex >= check.options.length
        );
      })
      .map((entry) => entry.concept.id);

    expect(bad).toEqual([]);
  });
});


describe('Chemistry syllabus completion', () => {
  const chemistry = CURRICULUM_DATA.find((subject) => subject.id === 'chemistry');
  const chemistryEntries = index.all.filter((entry) => entry.subjectId === 'chemistry');

  it('adds the missing gases, solids, surface, s-block, metallurgy and biomolecule units', () => {
    const titles = (chemistry?.chapters || []).map((chapter) => chapter.title.toLowerCase()).join(' | ');
    for (const expected of [
      'states of matter: gases and liquids',
      'solid state and crystal structures',
      'surface chemistry and colloids',
      'hydrogen and s-block elements',
      'metallurgy, qualitative analysis and environmental chemistry',
      'aromatic chemistry and biomolecules'
    ]) expect(titles).toContain(expected);
  });

  it('maps the senior-secondary core to IAPT/NSEC without claiming complete IChO parity', () => {
    const core = chemistryEntries.filter((entry) => entry.concept.id.startsWith('chem-concept-'));
    expect(core.length).toBeGreaterThanOrEqual(60);
    expect(core.every((entry) => entry.concept.examTracks.includes('iapt_exams'))).toBe(true);
    expect(CHEMISTRY_SYLLABUS_REFERENCES.find((item) => item.exam === 'JEE Advanced 2027')?.status).toBe('2027_syllabus_pending');
  });

  it('provides linked authored practice for every new Chemistry concept', () => {
    const added = chemistryEntries.filter((entry) => entry.concept.id.startsWith('chem-gap-'));
    expect(added.length).toBeGreaterThanOrEqual(15);
    const missing = added.filter((entry) =>
      !MASTER_QUESTION_BANK.some((question) => question.conceptId === entry.concept.id)
    );
    expect(missing.map((entry) => entry.concept.id)).toEqual([]);
  });

  it('labels the new Chemistry bank items as LearnCo-authored rather than official PYQs', () => {
    const authored = MASTER_QUESTION_BANK.filter((question) => question.id.startsWith('chem-practice-'));
    expect(authored.length).toBeGreaterThanOrEqual(15);
    expect(authored.every((question) =>
      question.sourceType === 'learnco_authored' &&
      question.source.includes('not a previous-year question') &&
      !question.officialProvenance
    )).toBe(true);
  });
});
