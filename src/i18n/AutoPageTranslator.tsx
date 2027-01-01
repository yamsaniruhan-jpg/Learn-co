import { useEffect, useRef } from 'react';
import { apiFetch } from '../utils/csrf';

const DOM_CACHE_PREFIX = 'learnco_dom_i18n_v1:';
const MAX_CACHE_ENTRIES = 1_500;
const BATCH_SIZE = 50;
const MAX_BATCHES_PER_PASS = 4;
const OBSERVER_DEBOUNCE_MS = 450;
const RATE_LIMIT_COOLDOWN_MS = 60_000;

const TRANSLATABLE_ATTRS = ['placeholder', 'aria-label', 'title'] as const;
type TranslatableAttr = (typeof TRANSLATABLE_ATTRS)[number];

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'TEXTAREA',
  'CODE',
  'PRE',
  'KBD',
  'MATH',
  'OPTION',
]);

const SKIP_SELECTOR = '[data-no-translate], .font-mono, [contenteditable="true"], [contenteditable=""]';
const HAS_LETTER_RE = /\p{L}/u;
const URL_RE = /^(?:https?:\/\/|www\.)\S+$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SHORTCUT_RE = /^(?:[⌘⇧⌥⌃]+\s*[A-Z0-9]|(?:Ctrl|Cmd|Alt|Shift)\s*\+\s*\S+)$/i;
const BRAND_ONLY_RE = /^(?:LearnCo|AMI|AI|XP|PDF|DOCX|PPTX|TXT|MD|CSV|JSON|WAV|MP3|URL|YouTube|Google|GitHub|Firestore|API)$/i;

interface AutoPageTranslatorProps {
  languageCode: string;
  languageName: string;
  onBusyChange?: (busy: boolean) => void;
}

function loadCache(code: string): Map<string, string> {
  const map = new Map<string, string>();
  try {
    const raw = localStorage.getItem(`${DOM_CACHE_PREFIX}${code}`);
    if (!raw) return map;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof k === 'string' && typeof v === 'string' && v.trim()) {
          map.set(k, v);
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return map;
}

function saveCache(code: string, cache: Map<string, string>) {
  try {
    while (cache.size > MAX_CACHE_ENTRIES) {
      const oldest = cache.keys().next().value;
      if (oldest === undefined) break;
      cache.delete(oldest);
    }
    const obj: Record<string, string> = {};
    cache.forEach((v, k) => {
      obj[k] = v;
    });
    localStorage.setItem(`${DOM_CACHE_PREFIX}${code}`, JSON.stringify(obj));
  } catch {
    // ignore quota errors
  }
}

function shouldSkipElement(el: Element | null): boolean {
  if (!el) return true;
  if (SKIP_TAGS.has(el.tagName)) return true;
  if (el.closest('svg')) return true;
  if (el.closest(SKIP_SELECTOR)) return true;
  return false;
}

function shouldSkipText(trimmed: string): boolean {
  if (trimmed.length < 2 || trimmed.length > 320) return true;
  if (!HAS_LETTER_RE.test(trimmed)) return true;
  if (URL_RE.test(trimmed)) return true;
  if (EMAIL_RE.test(trimmed)) return true;
  if (SHORTCUT_RE.test(trimmed)) return true;
  if (BRAND_ONLY_RE.test(trimmed)) return true;
  return false;
}

function splitWhitespace(raw: string): { lead: string; core: string; trail: string } {
  const match = raw.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!match) return { lead: '', core: raw.trim(), trail: '' };
  return { lead: match[1] || '', core: match[2] || '', trail: match[3] || '' };
}

export function AutoPageTranslator({ languageCode, languageName, onBusyChange }: AutoPageTranslatorProps) {
  const originalTextRef = useRef(new WeakMap<Text, string>());
  const lastAppliedTextRef = useRef(new WeakMap<Text, string>());
  const originalAttrsRef = useRef(new WeakMap<Element, Partial<Record<TranslatableAttr, string>>>());
  const lastAppliedAttrsRef = useRef(new WeakMap<Element, Partial<Record<TranslatableAttr, string>>>());

  const trackedTextsRef = useRef(new Set<Text>());
  const trackedElsRef = useRef(new Set<Element>());

  const cacheRef = useRef(new Map<string, string>());
  const isApplyingRef = useRef(false);
  const inFlightRef = useRef(false);
  const disabledForSessionRef = useRef(false);
  const rateLimitedUntilRef = useRef(0);
  const pendingSetRef = useRef(new Set<string>());
  const debounceTimerRef = useRef<number | null>(null);
  const runIdRef = useRef(0);

  useEffect(() => {
    if (typeof document === 'undefined') return;

    const currentRunId = ++runIdRef.current;
    const isEnglish =
      !languageCode ||
      languageCode.toLowerCase() === 'en' ||
      languageName.toLowerCase() === 'english';

    const restoreOriginals = () => {
      isApplyingRef.current = true;
      try {
        trackedTextsRef.current.forEach((node) => {
          if (!node.isConnected) {
            trackedTextsRef.current.delete(node);
            return;
          }
          const orig = originalTextRef.current.get(node);
          if (orig !== undefined) {
            node.nodeValue = orig;
            lastAppliedTextRef.current.delete(node);
          }
        });
        trackedElsRef.current.forEach((el) => {
          if (!el.isConnected) {
            trackedElsRef.current.delete(el);
            return;
          }
          const origMap = originalAttrsRef.current.get(el);
          if (origMap) {
            for (const attr of TRANSLATABLE_ATTRS) {
              const orig = origMap[attr];
              if (orig !== undefined) {
                el.setAttribute(attr, orig);
              }
            }
            lastAppliedAttrsRef.current.delete(el);
          }
        });
      } finally {
        isApplyingRef.current = false;
      }
    };

    if (isEnglish) {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      restoreOriginals();
      onBusyChange?.(false);
      return;
    }

    // Load cache for the newly selected language and clear in-flight strings.
    cacheRef.current = loadCache(languageCode);
    pendingSetRef.current.clear();

    const collectAndApply = (): string[] => {
      const missing = new Set<string>();
      const cache = cacheRef.current;

      isApplyingRef.current = true;
      try {
        // 1. Visible text nodes
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let current: Node | null;
        while ((current = walker.nextNode())) {
          const textNode = current as Text;
          const parent = textNode.parentElement;
          if (!parent || shouldSkipElement(parent)) continue;

          const currentValue = textNode.nodeValue ?? '';
          const lastApplied = lastAppliedTextRef.current.get(textNode);

          // If React updated this node's text since we last touched it, refresh its English source.
          let sourceRaw = originalTextRef.current.get(textNode);
          if (sourceRaw === undefined || (lastApplied !== undefined && currentValue !== lastApplied)) {
            sourceRaw = currentValue;
            originalTextRef.current.set(textNode, sourceRaw);
            lastAppliedTextRef.current.delete(textNode);
          }

          const { lead, core, trail } = splitWhitespace(sourceRaw);
          if (shouldSkipText(core)) continue;

          trackedTextsRef.current.add(textNode);
          const hit = cache.get(core);
          if (hit) {
            const nextValue = `${lead}${hit}${trail}`;
            if (textNode.nodeValue !== nextValue) {
              textNode.nodeValue = nextValue;
            }
            lastAppliedTextRef.current.set(textNode, nextValue);
          } else {
            // If switching between non-English languages, show original briefly until new translation arrives
            if (lastApplied !== undefined && textNode.nodeValue !== sourceRaw) {
              textNode.nodeValue = sourceRaw;
              lastAppliedTextRef.current.delete(textNode);
            }
            if (!pendingSetRef.current.has(core)) {
              missing.add(core);
            }
          }
        }

        // 2. Translatable attributes (placeholder, aria-label, title)
        const elements = document.body.querySelectorAll('[placeholder], [aria-label], [title]');
        elements.forEach((el) => {
          if (shouldSkipElement(el)) return;
          let origMap = originalAttrsRef.current.get(el);
          let lastMap = lastAppliedAttrsRef.current.get(el);

          for (const attr of TRANSLATABLE_ATTRS) {
            const currentAttr = el.getAttribute(attr);
            if (currentAttr === null) continue;

            const lastVal = lastMap?.[attr];
            if (!origMap) {
              origMap = {};
              originalAttrsRef.current.set(el, origMap);
            }
            if (origMap[attr] === undefined || (lastVal !== undefined && currentAttr !== lastVal)) {
              origMap[attr] = currentAttr;
              if (lastMap) delete lastMap[attr];
            }

            const trimmed = origMap[attr]!.trim();
            if (shouldSkipText(trimmed)) continue;

            trackedElsRef.current.add(el);
            const hit = cache.get(trimmed);
            if (hit) {
              if (el.getAttribute(attr) !== hit) {
                el.setAttribute(attr, hit);
              }
              if (!lastMap) {
                lastMap = {};
                lastAppliedAttrsRef.current.set(el, lastMap);
              }
              lastMap[attr] = hit;
            } else {
              if (lastMap?.[attr] !== undefined && el.getAttribute(attr) !== origMap[attr]!) {
                el.setAttribute(attr, origMap[attr]!);
                delete lastMap[attr];
              }
              if (!pendingSetRef.current.has(trimmed)) {
                missing.add(trimmed);
              }
            }
          }
        });
      } finally {
        isApplyingRef.current = false;
      }

      return Array.from(missing);
    };

    const runPass = async (force = false) => {
      if (runIdRef.current !== currentRunId) return;
      if (force) {
        rateLimitedUntilRef.current = 0;
        disabledForSessionRef.current = false;
      }

      const missing = collectAndApply();
      if (missing.length === 0) return;
      if (inFlightRef.current) return;
      if (disabledForSessionRef.current) return;
      if (Date.now() < rateLimitedUntilRef.current) return;

      inFlightRef.current = true;
      onBusyChange?.(true);
      try {
        let queue = missing;
        let batches = 0;
        while (queue.length > 0 && batches < MAX_BATCHES_PER_PASS) {
          if (runIdRef.current !== currentRunId) break;
          if (disabledForSessionRef.current || Date.now() < rateLimitedUntilRef.current) break;

          const chunk = queue.slice(0, BATCH_SIZE);
          queue = queue.slice(BATCH_SIZE);
          batches += 1;

          const payload: Record<string, string> = {};
          chunk.forEach((phrase, idx) => {
            payload[`s${idx}`] = phrase;
            pendingSetRef.current.add(phrase);
          });

          try {
            const res = await apiFetch('/api/i18n/translate', {
              method: 'POST',
              body: JSON.stringify({
                targetLanguage: languageName,
                strings: payload,
              }),
            });

            if (runIdRef.current !== currentRunId) break;

            if (res.status === 503) {
              disabledForSessionRef.current = true;
              break;
            }
            if (res.status === 429) {
              rateLimitedUntilRef.current = Date.now() + RATE_LIMIT_COOLDOWN_MS;
              break;
            }

            if (res.ok) {
              const data = await res.json().catch(() => null);
              const translations = data?.translations;
              if (translations && typeof translations === 'object') {
                let updated = false;
                chunk.forEach((phrase, idx) => {
                  const translated = translations[`s${idx}`];
                  if (typeof translated === 'string' && translated.trim()) {
                    cacheRef.current.set(phrase, translated.trim());
                    updated = true;
                  }
                });
                if (updated) {
                  saveCache(languageCode, cacheRef.current);
                  collectAndApply();
                }
              }
            }
          } catch {
            // Network offline or transient error; stop this pass quietly.
            break;
          } finally {
            chunk.forEach((phrase) => pendingSetRef.current.delete(phrase));
          }
        }
      } finally {
        inFlightRef.current = false;
        if (runIdRef.current === currentRunId) {
          onBusyChange?.(false);
        }
      }
    };

    const schedulePass = (force = false) => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        void runPass(force);
      }, force ? 20 : OBSERVER_DEBOUNCE_MS);
    };

    // Initial immediate apply + translate
    void runPass(false);

    const observer = new MutationObserver(() => {
      if (isApplyingRef.current) return;
      schedulePass(false);
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    const onForce = () => {
      schedulePass(true);
    };
    window.addEventListener('learnco:force-translate', onForce);

    return () => {
      observer.disconnect();
      window.removeEventListener('learnco:force-translate', onForce);
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [languageCode, languageName, onBusyChange]);

  return null;
}
