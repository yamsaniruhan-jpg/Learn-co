import { useEffect, useRef } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

// Dialogs can be nested (for example AuthModal -> GoogleSignInDialog). Only the
// top-most dialog should trap focus and react to Escape.
const dialogStack: symbol[] = [];
let openModalCount = 0;
let bodyOverflowBeforeLock = '';

function isVisible(element: HTMLElement): boolean {
  // A focusable descendant is not usable when any ancestor is hidden, inert,
  // or removed from the accessibility tree.
  if (element.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
  const style = window.getComputedStyle(element);
  return style.display !== 'none' && style.visibility !== 'hidden' && style.visibility !== 'collapse';
}

function focusableWithin(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) => isVisible(element) && !element.hasAttribute('data-focus-trap-ignore')
  );
}

function schedule(callback: () => void): () => void {
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    const frame = window.requestAnimationFrame(callback);
    return () => window.cancelAnimationFrame(frame);
  }
  const timeout = setTimeout(callback, 0);
  return () => clearTimeout(timeout);
}

export interface DialogA11yOptions {
  closeOnEscape?: boolean;
  restoreFocus?: boolean;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
}

/**
 * Shared modal behavior: names the dialog, traps Tab focus, closes on Escape,
 * locks page scrolling, and restores focus to the control that opened it.
 * The returned ref must be attached to the dialog surface.
 */
export function useDialogA11y(
  isOpen: boolean,
  onClose: () => void,
  options: DialogA11yOptions = {}
): React.RefObject<HTMLDivElement | null> {
  const { closeOnEscape = true, restoreFocus = true, initialFocusRef } = options;
  const containerRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const closeOnEscapeRef = useRef(closeOnEscape);
  const restoreFocusRef = useRef(restoreFocus);
  const initialFocusRefOption = useRef(initialFocusRef);
  const dialogIdRef = useRef<symbol | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  if (!dialogIdRef.current) dialogIdRef.current = Symbol('dialog');
  onCloseRef.current = onClose;
  closeOnEscapeRef.current = closeOnEscape;
  restoreFocusRef.current = restoreFocus;
  initialFocusRefOption.current = initialFocusRef;

  // Capture the trigger during render: React's autoFocus may already have moved
  // focus by the time a passive effect runs.
  if (
    isOpen &&
    typeof document !== 'undefined' &&
    (!returnFocusRef.current || !document.body.contains(returnFocusRef.current))
  ) {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body) {
      returnFocusRef.current = active;
    }
  }

  useEffect(() => {
    if (!isOpen) return;

    const dialogId = dialogIdRef.current!;
    dialogStack.push(dialogId);
    openModalCount += 1;
    if (openModalCount === 1) {
      bodyOverflowBeforeLock = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }

    const cancelInitialFocus = schedule(() => {
      if (dialogStack[dialogStack.length - 1] !== dialogId) return;
      const container = containerRef.current;
      if (!container) return;
      if (container.contains(document.activeElement)) return;

      const requested = initialFocusRefOption.current?.current;
      const target = requested ?? container.querySelector<HTMLElement>('[data-autofocus]') ?? focusableWithin(container)[0] ?? container;
      target.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (dialogStack[dialogStack.length - 1] !== dialogId) return;

      if (event.key === 'Escape' && closeOnEscapeRef.current) {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key !== 'Tab') return;
      const container = containerRef.current;
      if (!container) return;
      const focusable = focusableWithin(container);
      if (focusable.length === 0) {
        event.preventDefault();
        container.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || !container.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    // Listen on window so synthetic host events and real browser key events are
    // both captured; the topmost-dialog check keeps nested modals correct.
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      cancelInitialFocus();
      window.removeEventListener('keydown', handleKeyDown, true);

      const stackIndex = dialogStack.indexOf(dialogId);
      if (stackIndex >= 0) dialogStack.splice(stackIndex, 1);
      openModalCount = Math.max(0, openModalCount - 1);

      if (openModalCount === 0) {
        document.body.style.overflow = bodyOverflowBeforeLock;
        if (restoreFocusRef.current) {
          const returnTarget = returnFocusRef.current;
          returnFocusRef.current = null;
          if (returnTarget?.isConnected) {
            // Restore after React has removed the dialog from the DOM.
            schedule(() => {
              if (returnTarget.isConnected) returnTarget.focus();
            });
          }
        }
      }
    };
  }, [isOpen]);

  return containerRef;
}