import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CURRICULUM_DATA } from '../src/data/curriculumData';

type UnitRecord = {
  id: string;
  subject: 'math' | 'physics' | 'chemistry';
  mappedChapterIds: string[];
  mappedConceptIds: string[];
  status: string;
  assessmentEvidence: string;
};

describe('JEE Main 2027 official unit crosswalk', () => {
  const manifest = JSON.parse(readFileSync(
    join(process.cwd(), 'docs/curriculum/jee-main-2027-unit-crosswalk.json'),
    'utf8'
  )) as { summary: Record<string, number>; units: UnitRecord[] };

  it('tracks all 54 official Paper 1 units by subject', () => {
    expect(manifest.units).toHaveLength(54);
    expect(manifest.units.filter((unit) => unit.subject === 'math')).toHaveLength(14);
    expect(manifest.units.filter((unit) => unit.subject === 'physics')).toHaveLength(20);
    expect(manifest.units.filter((unit) => unit.subject === 'chemistry')).toHaveLength(20);
    expect(manifest.summary.officialUnits).toBe(54);
  });

  it('maps each unit only to existing subject chapters', () => {
    for (const unit of manifest.units) {
      const subject = CURRICULUM_DATA.find((item) => item.id === unit.subject);
      expect(subject, `missing subject for ${unit.id}`).toBeDefined();
      const chapterIds = new Set(subject!.chapters.map((chapter) => chapter.id));
      expect(unit.mappedChapterIds.length, `no chapter mapping for ${unit.id}`).toBeGreaterThan(0);
      for (const chapterId of unit.mappedChapterIds) {
        expect(chapterIds.has(chapterId), `${unit.id} references unknown chapter ${chapterId}`).toBe(true);
      }
    }
  });

  it('does not claim coverage without concept and assessment evidence', () => {
    for (const unit of manifest.units) {
      if (unit.status === 'covered') {
        expect(unit.mappedConceptIds.length, unit.id).toBeGreaterThan(0);
        expect(unit.assessmentEvidence, unit.id).toBe('verified');
      }
    }
    expect(manifest.units.every((unit) => unit.status === 'partial')).toBe(true);
  });
});
