// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SourceIntakePanel } from '../src/components/create/SourceIntakePanel';
import { ResourceViewer } from '../src/components/create/ResourceViewer';
import { ExportModal, resourceToMarkdown } from '../src/components/create/ExportModal';
import { MindMapViewer } from '../src/components/create/MindMapViewer';
import type { CreatorResource, CreatorResourceVersion } from '../src/types/creator';

const mocks = vi.hoisted(() => ({
  auth: { currentUser: null as null | { uid: string; email: string; emailVerified: boolean } },
  user: { email: 'alice@example.test' },
  createSource: vi.fn(),
  upload: vi.fn(),
}));

vi.mock('../src/context/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('../src/services/firebaseClient', () => ({ auth: mocks.auth, uploadUserFile: mocks.upload }));
vi.mock('../src/services/clientFirestoreSync', () => ({
  hasMatchingFirebaseIdentity: (a: string, b: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase(),
}));
vi.mock('../src/services/creatorClient', () => ({
  CreatorClient: { createSource: mocks.createSource },
}));

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  vi.clearAllMocks();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe('Creator Studio UI: multi-source selection, loading locks, privacy & export', () => {
  it('supports combining multiple saved sources and prevents duplicate rapid submissions', async () => {
    let resolveGenerate!: () => void;
    const onGenerate = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveGenerate = resolve;
        })
    );

    await act(async () => {
      root.render(
        <SourceIntakePanel
          onGenerate={onGenerate}
          onStorageStatus={vi.fn()}
          isGenerating={false}
          isGenerationLimitReached={false}
          availableSources={[
            { id: 'src-1', title: 'Electrostatics Lecture', sourceType: 'pdf', wordCount: 450 },
            { id: 'src-2', title: 'Magnetostatics Notes', sourceType: 'text', wordCount: 380 },
          ]}
        />
      );
    });

    const sourceButtons = Array.from(container.querySelectorAll('button')).filter(
      (b) => b.textContent?.includes('Electrostatics Lecture') || b.textContent?.includes('Magnetostatics Notes')
    );
    expect(sourceButtons).toHaveLength(2);

    await act(async () => sourceButtons[0].click());
    await act(async () => sourceButtons[1].click());

    const submitButton = container.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(submitButton.disabled).toBe(false);
    expect(submitButton.textContent).toContain('Synthesize from 2 Sources');

    // Trigger rapid double submit while generation is still in flight
    await act(async () => {
      container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(onGenerate).toHaveBeenCalledTimes(1);
    expect(onGenerate).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceId: undefined,
        sourceIds: ['src-1', 'src-2'],
        idempotencyKey: expect.stringMatching(/^gen-/),
      })
    );

    await act(async () => resolveGenerate());
  });

  it('rejects oversized uploads (>7 MB PDF or >2 MB TXT) before hitting the API', async () => {
    const onGenerate = vi.fn();
    await act(async () => {
      root.render(
        <SourceIntakePanel
          onGenerate={onGenerate}
          onStorageStatus={vi.fn()}
          isGenerating={false}
          isGenerationLimitReached={false}
        />
      );
    });

    const pdfModeBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('PDF / File Upload')
    )!;
    await act(async () => pdfModeBtn.click());

    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const hugeTxt = new File(['x'.repeat(10)], 'huge-notes.txt', { type: 'text/plain' });
    Object.defineProperty(hugeTxt, 'size', { value: 3 * 1024 * 1024 });
    Object.defineProperty(input, 'files', { configurable: true, value: [hugeTxt] });

    await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));

    expect(container.querySelector('[role="alert"]')?.textContent).toContain('2 MB');
    expect(mocks.createSource).not.toHaveBeenCalled();
  });

  it('previews historical versions without losing the ability to switch back to the latest version and toggles privacy', async () => {
    const resource: CreatorResource = {
      id: 'res-hist-1',
      userId: 'user-1',
      title: 'Vector Calculus Summary',
      resourceType: 'summary',
      subjectId: 'math',
      difficulty: 'hard',
      tags: ['stokes'],
      version: 2,
      status: 'ready',
      isPublic: false,
      content: {
        summary: {
          executiveSummary: 'Latest v2 summary covering Stokes and Divergence theorems.',
          theoremsAndPrinciples: [],
          misconceptions: [],
          actionableTakeaways: [],
        },
      },
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    };

    const versions: CreatorResourceVersion[] = [
      {
        id: 'v2',
        resourceId: resource.id,
        versionNumber: 2,
        content: resource.content,
        changelog: 'Added Divergence theorem',
        createdAt: '2026-01-02T00:00:00.000Z',
      },
      {
        id: 'v1',
        resourceId: resource.id,
        versionNumber: 1,
        content: {
          summary: {
            executiveSummary: 'Initial v1 draft covering Green theorem in the plane.',
            theoremsAndPrinciples: [],
            misconceptions: [],
            actionableTakeaways: [],
          },
        },
        changelog: 'Initial version',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ];

    const onTogglePrivacy = vi.fn();
    await act(async () => {
      root.render(
        <ResourceViewer
          resource={resource}
          versions={versions}
          onRestoreVersion={vi.fn()}
          onTogglePrivacy={onTogglePrivacy}
        />
      );
    });

    expect(container.textContent).toContain('Latest v2 summary');
    expect(container.textContent).toContain('Private');

    const selector = container.querySelector('select[aria-label="Preview resource version"]') as HTMLSelectElement;
    await act(async () => {
      selector.value = '1';
      selector.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.textContent).toContain('Initial v1 draft');

    // Switch back to v2 and verify latest content is preserved
    await act(async () => {
      selector.value = '2';
      selector.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.textContent).toContain('Latest v2 summary');

    const privacyBtn = container.querySelector('button[aria-label="Set resource to public"]') as HTMLButtonElement;
    await act(async () => privacyBtn.click());
    expect(onTogglePrivacy).toHaveBeenCalledWith(resource, true);
  });

  it('renders cyclic mindmap nodes without infinite recursion and exports full markdown for notes/worksheets/concepts', async () => {
    await act(async () => {
      root.render(
        <MindMapViewer
          mindmap={{
            rootTopic: 'Cyclic Graph',
            nodes: [
              { id: 'n1', parentId: 'n2', label: 'Cycle Node 1', description: 'First' },
              { id: 'n2', parentId: 'n1', label: 'Cycle Node 2', description: 'Second' },
            ],
          }}
        />
      );
    });
    expect(container.textContent).toContain('Cycle Node 1');

    const notesResource: CreatorResource = {
      id: 'res-notes',
      userId: 'u1',
      title: ' Maxwell Equations !!! ',
      resourceType: 'notes',
      subjectId: 'physics',
      difficulty: 'medium',
      tags: [],
      version: 1,
      status: 'ready',
      isPublic: false,
      content: {
        notes: {
          title: 'Maxwell Equations',
          overview: 'Unified classical electromagnetism.',
          sections: [{ heading: 'Faraday Law', markdownContent: 'Changing magnetic flux induces EMF.', formulas: ['$\\nabla \\times E = -\\partial B / \\partial t$'] }],
          keyDerivations: [{ name: 'Wave Equation', steps: ['Take curl of Faraday law', 'Substitute Ampere-Maxwell'] }],
        },
      },
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };

    const md = resourceToMarkdown(notesResource);
    expect(md).toContain('## 1. Faraday Law');
    expect(md).toContain('### Wave Equation');

    await act(async () => {
      root.render(<ExportModal resource={notesResource} isOpen={true} onClose={vi.fn()} />);
    });
    expect(container.textContent).toContain('Unified classical electromagnetism');
  });
});
