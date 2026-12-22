// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ResourceViewer } from '../src/components/create/ResourceViewer';
import type { CreatorResource, CreatorResourceVersion } from '../src/types/creator';

vi.mock('../src/components/create/FlashcardDeckViewer', () => ({ FlashcardDeckViewer: () => <div>Flashcards</div> }));
vi.mock('../src/components/create/QuizViewer', () => ({ QuizViewer: () => <div>Quiz</div> }));
vi.mock('../src/components/create/MindMapViewer', () => ({ MindMapViewer: () => <div>Mind map</div> }));
vi.mock('../src/components/create/SlideDeckViewer', () => ({ SlideDeckViewer: () => <div>Slides</div> }));
vi.mock('../src/components/create/SummaryViewer', () => ({ SummaryViewer: () => <div>Summary</div> }));
vi.mock('../src/components/create/NotesViewer', () => ({ NotesViewer: () => <div>Notes</div> }));
vi.mock('../src/components/create/WorksheetViewer', () => ({ WorksheetViewer: () => <div>Worksheet</div> }));
vi.mock('../src/components/create/KeyConceptsViewer', () => ({ KeyConceptsViewer: () => <div>Key concepts</div> }));

let container: HTMLDivElement;
let root: Root;

const resource: CreatorResource = {
  id: 'resource-1',
  userId: 'user-1',
  title: 'Algebra notes',
  resourceType: 'flashcards',
  subjectId: 'math',
  difficulty: 'medium',
  tags: [],
  content: { flashcards: [] },
  version: 2,
  status: 'ready',
  isPublic: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
};

const versions: CreatorResourceVersion[] = [
  {
    id: 'version-1',
    resourceId: resource.id,
    versionNumber: 1,
    content: { flashcards: [{ id: 'card-1', front: 'Old', back: 'Snapshot' }] },
    changelog: 'Initial version',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'version-2',
    resourceId: resource.id,
    versionNumber: 2,
    content: { flashcards: [] },
    changelog: 'Updated cards',
    createdAt: '2026-01-02T00:00:00.000Z',
  },
];

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe('Creator Studio version recovery UI', () => {
  it('offers restore only after selecting a historical version', async () => {
    const onSelectVersion = vi.fn();
    const onRestoreVersion = vi.fn();
    await act(async () => {
      root.render(
        <ResourceViewer
          resource={resource}
          versions={versions}
          onSelectVersion={onSelectVersion}
          onRestoreVersion={onRestoreVersion}
        />
      );
    });

    expect(container.querySelector('button')?.textContent).not.toContain('Restore this version');
    const selector = container.querySelector('select[aria-label="Preview resource version"]') as HTMLSelectElement;
    await act(async () => {
      selector.value = '1';
      selector.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(onSelectVersion).toHaveBeenCalledWith(versions[0]);
    const restoreButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent?.includes('Restore this version'));
    expect(restoreButton).toBeTruthy();

    await act(async () => (restoreButton as HTMLButtonElement).click());
    expect(onRestoreVersion).toHaveBeenCalledWith(versions[0]);
  });

  it('disables the restore action while a restore is in progress', async () => {
    await act(async () => {
      root.render(
        <ResourceViewer
          resource={resource}
          versions={versions}
          onRestoreVersion={() => {}}
          isRestoringVersion
        />
      );
    });
    const selector = container.querySelector('select[aria-label="Preview resource version"]') as HTMLSelectElement;
    await act(async () => {
      selector.value = '1';
      selector.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const restoreButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent?.includes('Restoring'));
    expect(restoreButton).toBeTruthy();
    expect((restoreButton as HTMLButtonElement).disabled).toBe(true);
  });

  it('does not expose a restore action when no restore handler is provided', async () => {
    await act(async () => {
      root.render(<ResourceViewer resource={resource} versions={versions} />);
    });
    expect(Array.from(container.querySelectorAll('button')).some((button) => button.textContent?.includes('Restore this version'))).toBe(false);
  });
});
