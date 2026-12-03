import { beforeEach, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const compatPath = require.resolve('../server/services/firebaseAdminCompat.cjs');
const servicePath = require.resolve('../services/marketplaceService.js');

function loadService(options: { firestore?: boolean; docs?: Record<string, any>; enrollments?: Record<string, any> } = {}) {
  const courses = options.docs || {};
  const enrollments = options.enrollments || {};
  const snapshot = (id: string, data: any) => ({ id, exists: data !== undefined && data !== null, data: () => data });
  const doc = (id: string): any => ({
    id,
    get: async () => snapshot(id, courses[id]),
    collection: (name: string) => ({
      doc: (childId: string) => ({
        id: childId,
        get: async () => snapshot(childId, name === 'enrollments' ? enrollments[childId] : undefined),
      }),
    }),
  });
  const query: any = {
    where: () => query,
    orderBy: () => query,
    limit: () => query,
    get: async () => ({ docs: Object.entries(courses).map(([id, data]) => snapshot(id, data)), empty: Object.keys(courses).length === 0 }),
  };
  const db = {
    collection: (name: string) => name === 'marketplace' ? { ...query, doc } : { doc },
    runTransaction: async (callback: any) => callback({
      get: async (ref: any) => snapshot(ref.id, courses[ref.id]),
      set: () => undefined,
    }),
  };
  const firestore = Object.assign(() => options.firestore ? db : null, {
    FieldValue: {
      serverTimestamp: () => 'server-time',
      increment: (n: number) => n,
      arrayUnion: (value: unknown) => value,
    },
  });
  const admin = { apps: options.firestore ? [{}] : [], app: () => ({}), firestore };
  delete require.cache[servicePath];
  require.cache[compatPath] = { id: compatPath, filename: compatPath, loaded: true, exports: admin } as any;
  return require(servicePath);
}

let marketplace: any;
beforeEach(() => {
  marketplace = loadService();
  marketplace.resetMarketplaceForTests();
});

describe('P6 marketplace integrity probes', () => {
  it('does not allow completion without a required quiz answer', async () => {
    const course = marketplace.SEED_COURSES.find((entry: any) => entry.id === 'course-calc-mastery');
    const lesson = course.lessons[0];

    await expect(marketplace.saveLessonProgress('p6-user', course.id, {
      lessonId: lesson.id,
      completed: true,
      quizChoiceIndex: null,
    })).rejects.toMatchObject({ statusCode: 400 });

    const progress = await marketplace.getUserCourseProgress('p6-user', course.id);
    expect(progress.completedLessonIds).not.toContain(lesson.id);
  });

  it('does not accept reviews for nonexistent courses', async () => {
    await expect(
      marketplace.submitReview('p6-user', 'P6 User', 'not-a-course', 1, 'forged review')
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it('requires an enrollment before recording progress for paid courses', async () => {
    marketplace = loadService({
      firestore: true,
      docs: {
        paid: {
          id: 'paid', title: 'Paid', status: 'published', price: 20, lessons: [{ id: 'lesson-1', title: 'Lesson', quiz: null }],
        },
      },
    });
    marketplace.resetMarketplaceForTests();

    await expect(marketplace.saveLessonProgress('p6-user', 'paid', {
      lessonId: 'lesson-1', completed: true,
    })).rejects.toMatchObject({ statusCode: 403 });
  });

  it('loads Firestore-published courses for progress instead of returning a false 404', async () => {
    marketplace = loadService({
      firestore: true,
      docs: {
        remote: {
          id: 'remote', title: 'Remote', status: 'published', price: 0,
          lessons: [{ id: 'remote-l1', title: 'Remote lesson', quiz: { question: 'Q', options: ['a', 'b'], correctIndex: 1 } }],
        },
      },
    });
    marketplace.resetMarketplaceForTests();

    const result = await marketplace.saveLessonProgress('p6-user', 'remote', {
      lessonId: 'remote-l1', completed: true, quizChoiceIndex: 1,
    });
    expect(result.progress.completedLessonIds).toContain('remote-l1');
  });
});