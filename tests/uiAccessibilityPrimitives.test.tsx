// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from '../src/components/ui/Dialog';
import { Tabs } from '../src/components/ui/Tabs';
import { Input, Textarea } from '../src/components/ui/Input';
import { Progress } from '../src/components/ui/Progress';
import { Button } from '../src/components/ui/Button';
import { useDialogA11y } from '../src/hooks/useDialogA11y';

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  document.body.style.overflow = '';
});

function Harness({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useDialogA11y(open, onClose);
  if (!open) return null;
  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label="Test dialog" tabIndex={-1}>
      {children}
    </div>
  );
}

describe('accessible UI primitives', () => {
  it('names Dialog and wires title/description associations', async () => {
    await act(async () =>
      root.render(
        <Dialog isOpen onClose={() => {}} title="Study settings" description="Adjust daily goals">
          <button type="button">Save</button>
        </Dialog>
      )
    );
    const dialog = container.querySelector('[role="dialog"]')!;
    const title = document.getElementById(dialog.getAttribute('aria-labelledby')!);
    const description = document.getElementById(dialog.getAttribute('aria-describedby')!);
    expect(title?.textContent).toBe('Study settings');
    expect(description?.textContent).toBe('Adjust daily goals');
  });

  it('keeps title-less dialogs dismissible with an accessible close control', async () => {
    const onClose = vi.fn();
    await act(async () =>
      root.render(
        <Dialog isOpen onClose={onClose}>
          <p>Dialog content</p>
        </Dialog>
      )
    );

    const dialog = container.querySelector('[role="dialog"]')!;
    expect(dialog.getAttribute('aria-label')).toBe('Dialog');
    expect(container.querySelector('button[aria-label="Close dialog"]')).toBeTruthy();
    expect(container.querySelector('button.bg-scrim')).toBeTruthy();

    await act(async () => {
      (container.querySelector('button[aria-label="Close dialog"]') as HTMLButtonElement).click();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape and restores focus to the trigger', async () => {
    const onClose = vi.fn();
    function Example() {
      const [open, setOpen] = React.useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Open dialog
          </button>
          <Harness open={open} onClose={() => { onClose(); setOpen(false); }}>
            <button type="button">Inside</button>
          </Harness>
        </>
      );
    }
    await act(async () => root.render(<Example />));
    const trigger = container.querySelector('button')!;
    trigger.focus();
    await act(async () => trigger.click());
    expect(container.querySelector('[role="dialog"]')).not.toBeNull();
    expect(document.body.style.overflow).toBe('hidden');

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    });
    expect(document.activeElement).toBe(trigger);
    expect(document.body.style.overflow).not.toBe('hidden');
  });

  it('traps Tab focus within the topmost dialog', async () => {
    await act(async () =>
      root.render(
        <Harness open onClose={() => {}}>
          <button type="button">First</button>
          <button type="button">Last</button>
        </Harness>
      )
    );
    const buttons = container.querySelectorAll('button');
    const first = buttons[0] as HTMLButtonElement;
    const last = buttons[1] as HTMLButtonElement;
    last.focus();
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    });
    expect(document.activeElement).toBe(first);
    first.focus();
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true }));
    });
    expect(document.activeElement).toBe(last);
  });

  it('skips controls inside hidden or inert dialog sections', async () => {
    await act(async () =>
      root.render(
        <Harness open onClose={() => {}}>
          <div hidden>
            <button type="button">Hidden action</button>
          </div>
          <button type="button">Visible action</button>
        </Harness>
      )
    );

    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    });
    expect(document.activeElement?.textContent).toBe('Visible action');
  });

  it('provides tablist semantics and arrow-key tab selection', async () => {
    const onChange = vi.fn();
    await act(async () =>
      root.render(
        <Tabs
          ariaLabel="Lesson views"
          tabs={[{ id: 'notes', label: 'Notes' }, { id: 'quiz', label: 'Quiz' }]}
          activeTab="notes"
          onChange={onChange}
        />
      )
    );
    expect(container.querySelector('[role="tablist"]')?.getAttribute('aria-label')).toBe('Lesson views');
    const tabs = container.querySelectorAll('[role="tab"]');
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(tabs[1].getAttribute('tabindex')).toBe('-1');
    await act(async () => {
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(onChange).toHaveBeenCalledWith('quiz');
  });

  it('associates field errors and progress values with their controls', async () => {
    await act(async () =>
      root.render(
        <>
          <Input label="Email address" error="Enter a valid email" />
          <Textarea label="Study notes" helperText="Markdown is supported" />
          <Progress value={42} aria-label="Course completion" />
          <Button isLoading>Save</Button>
        </>
      )
    );
    const input = container.querySelector('input')!;
    const error = document.getElementById(input.getAttribute('aria-describedby')!);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(error?.textContent).toBe('Enter a valid email');
    expect(error?.getAttribute('role')).toBe('alert');

    const textarea = container.querySelector('textarea')!;
    const helper = document.getElementById(textarea.getAttribute('aria-describedby')!);
    expect(helper?.textContent).toBe('Markdown is supported');

    const progress = container.querySelector('[role="progressbar"]')!;
    expect(progress.getAttribute('aria-label')).toBe('Course completion');
    expect(progress.getAttribute('aria-valuenow')).toBe('42');
    expect(progress.getAttribute('aria-valuetext')).toBe('42%');

    const button = container.querySelector('button')!;
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.disabled).toBe(true);
  });
});
