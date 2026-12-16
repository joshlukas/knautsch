/**
 * Copyright 2026 The Knautsch Authors.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/**
 * Interface languages.
 *
 * The components are written in English. Other languages are applied to what
 * is rendered: every text node and every title/alt/aria-label/placeholder is
 * looked up in a dictionary and swapped, and changes to the page are followed
 * with a MutationObserver. That keeps the editor components taken over from
 * Squoosh untouched, and a new language is one dictionary file.
 *
 * Text inside an element with the attribute `data-i18n-skip` (file names, for
 * instance) is left alone.
 */
import { exact as deExact, patterns as dePatterns } from './de';

export type Lang = 'en' | 'de';

export const languages: { id: Lang; label: string; name: string }[] = [
  { id: 'de', label: 'DE', name: 'Deutsch' },
  { id: 'en', label: 'EN', name: 'English' },
];

export type Pattern = [RegExp, (match: RegExpMatchArray) => string];

interface Dictionary {
  exact: { [english: string]: string };
  patterns: Pattern[];
}

const dictionaries: { [lang in Exclude<Lang, 'en'>]: Dictionary } = {
  de: { exact: deExact, patterns: dePatterns },
};

const storageKey = 'knautsch-lang';
const attributes = ['title', 'alt', 'aria-label', 'placeholder'];
const skippedTags = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'NOSCRIPT']);

function initialLang(): Lang {
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored === 'en' || stored === 'de') return stored;
  } catch (err) {
    // No storage: fall through to the browser language.
  }
  const preferred = navigator.languages || [navigator.language];
  for (const tag of preferred) {
    const base = String(tag).toLowerCase().split('-')[0];
    if (base === 'de' || base === 'en') return base;
  }
  return 'en';
}

let lang: Lang = initialLang();
let observer: MutationObserver | undefined;

/** English text of each text node, and what was last written into it. */
const textOriginal = new WeakMap<Text, string>();
const textWritten = new WeakMap<Text, string>();
/** The same per element and attribute. */
const attrOriginal = new WeakMap<Element, Map<string, string>>();
const attrWritten = new WeakMap<Element, Map<string, string>>();

export function getLang(): Lang {
  return lang;
}

/** Translates one string. Returns it unchanged if there is no translation. */
export function translate(text: string, to: Lang = lang): string {
  if (to === 'en') return text;
  const dictionary = dictionaries[to];
  // Whitespace around the text belongs to the layout, not to the phrase.
  const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(text)!;
  const core = match[2];
  if (!core) return text;

  let result: string | undefined;
  if (Object.prototype.hasOwnProperty.call(dictionary.exact, core)) {
    result = dictionary.exact[core];
  } else {
    for (const [pattern, replace] of dictionary.patterns) {
      const found = core.match(pattern);
      if (found) {
        result = replace(found);
        break;
      }
    }
  }
  return result === undefined ? text : match[1] + result + match[3];
}

function isSkipped(element: Element | null): boolean {
  if (!element) return true;
  if (skippedTags.has(element.tagName)) return true;
  return !!element.closest('[data-i18n-skip]');
}

function processText(node: Text): void {
  if (isSkipped(node.parentElement)) return;
  const current = node.data;
  // Anything other than what was written last is new text from the app.
  if (textWritten.get(node) !== current) textOriginal.set(node, current);
  const wanted = translate(textOriginal.get(node)!);
  textWritten.set(node, wanted);
  if (wanted !== current) node.data = wanted;
}

function processAttributes(element: Element): void {
  if (isSkipped(element)) return;
  for (const name of attributes) {
    const current = element.getAttribute(name);
    if (current === null) continue;

    let originals = attrOriginal.get(element);
    let written = attrWritten.get(element);
    if (!originals || !written) {
      originals = new Map();
      written = new Map();
      attrOriginal.set(element, originals);
      attrWritten.set(element, written);
    }
    if (written.get(name) !== current) originals.set(name, current);
    const wanted = translate(originals.get(name)!);
    written.set(name, wanted);
    if (wanted !== current) element.setAttribute(name, wanted);
  }
}

function processTree(root: Node): void {
  if (root.nodeType === Node.TEXT_NODE) {
    processText(root as Text);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE) return;

  processAttributes(root as Element);
  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
  );
  let node: Node | null;
  while ((node = walker.nextNode())) {
    if (node.nodeType === Node.TEXT_NODE) processText(node as Text);
    else processAttributes(node as Element);
  }
}

function onMutations(mutations: MutationRecord[]): void {
  for (const mutation of mutations) {
    if (mutation.type === 'characterData') {
      if (mutation.target.nodeType === Node.TEXT_NODE) {
        processText(mutation.target as Text);
      }
    } else if (mutation.type === 'attributes') {
      processAttributes(mutation.target as Element);
    } else {
      mutation.addedNodes.forEach(processTree);
    }
  }
}

/** Applies the current language to the page and keeps doing so. */
export function start(): void {
  document.documentElement.lang = lang;
  processTree(document.body);
  if (observer) return;
  observer = new MutationObserver(onMutations);
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: attributes,
  });
}

/** Switches the interface language and remembers the choice. */
export function setLang(newLang: Lang): void {
  if (newLang === lang) return;
  lang = newLang;
  try {
    localStorage.setItem(storageKey, newLang);
  } catch (err) {
    // Not remembered, but it still applies to this visit.
  }
  document.documentElement.lang = lang;
  processTree(document.body);
}
