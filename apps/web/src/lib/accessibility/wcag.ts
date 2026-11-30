/**
 * Phase 17: WCAG 2.1 AA Accessibility Utilities
 * Helper functions and components for accessibility compliance
 */

// Color contrast utilities
export function getLuminance(r: number, g: number, b: number): number {
  const srgb = [r, g, b].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2];
}

export function getContrastRatio(color1: string, color2: string): number {
  const rgb1 = parseColor(color1);
  const rgb2 = parseColor(color2);

  if (!rgb1 || !rgb2) return 0;

  const lum1 = getLuminance(rgb1.r, rgb1.g, rgb1.b);
  const lum2 = getLuminance(rgb2.r, rgb2.g, rgb2.b);

  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);

  return (lighter + 0.05) / (darker + 0.05);
}

function parseColor(color: string): { r: number; g: number; b: number } | null {
  // Hex
  const hexMatch = color.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  if (hexMatch) {
    return {
      r: parseInt(hexMatch[1], 16),
      g: parseInt(hexMatch[2], 16),
      b: parseInt(hexMatch[3], 16),
    };
  }

  // RGB
  const rgbMatch = color.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
  if (rgbMatch) {
    return {
      r: parseInt(rgbMatch[1], 10),
      g: parseInt(rgbMatch[2], 10),
      b: parseInt(rgbMatch[3], 10),
    };
  }

  // RGBA
  const rgbaMatch = color.match(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*[\d.]+\)/);
  if (rgbaMatch) {
    return {
      r: parseInt(rgbaMatch[1], 10),
      g: parseInt(rgbaMatch[2], 10),
      b: parseInt(rgbaMatch[3], 10),
    };
  }

  return null;
}

export function meetsContrastAA(foreground: string, background: string, largeText = false): boolean {
  const ratio = getContrastRatio(foreground, background);
  return largeText ? ratio >= 3 : ratio >= 4.5;
}

export function meetsContrastAAA(foreground: string, background: string, largeText = false): boolean {
  const ratio = getContrastRatio(foreground, background);
  return largeText ? ratio >= 4.5 : ratio >= 7;
}

// Focus management
export function trapFocus(element: HTMLElement): () => void {
  const focusableElements = element.querySelectorAll<HTMLElement>(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );

  const firstElement = focusableElements[0];
  const lastElement = focusableElements[focusableElements.length - 1];

  function handleTab(e: KeyboardEvent): void {
    if (e.key !== 'Tab') return;

    if (e.shiftKey) {
      if (document.activeElement === firstElement) {
        e.preventDefault();
        lastElement?.focus();
      }
    } else {
      if (document.activeElement === lastElement) {
        e.preventDefault();
        firstElement?.focus();
      }
    }
  }

  element.addEventListener('keydown', handleTab);
  firstElement?.focus();

  return () => {
    element.removeEventListener('keydown', handleTab);
  };
}

export function saveFocus(): HTMLElement | null {
  return document.activeElement as HTMLElement | null;
}

export function restoreFocus(element: HTMLElement | null): void {
  element?.focus();
}

// ARIA utilities
export function generateId(prefix = 'a11y'): string {
  return `${prefix}-${Math.random().toString(36).substr(2, 9)}`;
}

export function announceToScreenReader(message: string, priority: 'polite' | 'assertive' = 'polite'): void {
  const announcer = document.getElementById('a11y-announcer') || createAnnouncer();
  announcer.setAttribute('aria-live', priority);
  announcer.textContent = message;

  // Clear after announcement
  setTimeout(() => {
    announcer.textContent = '';
  }, 1000);
}

function createAnnouncer(): HTMLElement {
  const announcer = document.createElement('div');
  announcer.id = 'a11y-announcer';
  announcer.setAttribute('role', 'status');
  announcer.setAttribute('aria-live', 'polite');
  announcer.setAttribute('aria-atomic', 'true');
  announcer.style.position = 'absolute';
  announcer.style.left = '-10000px';
  announcer.style.width = '1px';
  announcer.style.height = '1px';
  announcer.style.overflow = 'hidden';
  document.body.appendChild(announcer);
  return announcer;
}

// Keyboard navigation
export function isFocusable(element: Element): boolean {
  if (element.hasAttribute('tabindex')) {
    const tabindex = parseInt(element.getAttribute('tabindex') || '0', 10);
    return tabindex >= 0;
  }

  const tagName = element.tagName.toLowerCase();
  const focusableTags = ['button', 'a', 'input', 'select', 'textarea'];
  return focusableTags.includes(tagName) && !element.hasAttribute('disabled');
}

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  )).filter(isFocusable);
}

// Form accessibility
export function associateLabelWithInput(labelId: string, inputId: string): void {
  const label = document.getElementById(labelId);
  const input = document.getElementById(inputId);

  if (label && input) {
    label.setAttribute('for', inputId);
    input.setAttribute('id', inputId);
  }
}

export function setInputError(inputId: string, errorId: string, message: string): void {
  const input = document.getElementById(inputId);
  const error = document.getElementById(errorId);

  if (input) {
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', errorId);
  }

  if (error) {
    error.textContent = message;
    error.setAttribute('role', 'alert');
    error.setAttribute('aria-live', 'polite');
  }
}

export function clearInputError(inputId: string, errorId: string): void {
  const input = document.getElementById(inputId);
  const error = document.getElementById(errorId);

  if (input) {
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
  }

  if (error) {
    error.textContent = '';
    error.removeAttribute('role');
    error.removeAttribute('aria-live');
  }
}

// Skip link
export function createSkipLink(targetId: string, text = 'Skip to main content'): HTMLAnchorElement {
  const link = document.createElement('a');
  link.href = `#${targetId}`;
  link.textContent = text;
  link.className = 'skip-link';
  link.style.cssText = `
    position: absolute;
    top: -100%;
    left: 50%;
    transform: translateX(-50%);
    padding: 1rem 2rem;
    background: var(--color-primary, #0066cc);
    color: white;
    text-decoration: none;
    border-radius: 0.5rem;
    z-index: 10000;
    transition: top 0.2s;
  `;

  link.addEventListener('focus', () => {
    link.style.top = '1rem';
  });

  link.addEventListener('blur', () => {
    link.style.top = '-100%';
  });

  return link;
}

// Reduced motion
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function respectReducedMotion<T>(animation: () => T, fallback: () => T): T {
  return prefersReducedMotion() ? fallback() : animation();
}

// High contrast mode
export function prefersHighContrast(): boolean {
  return window.matchMedia('(prefers-contrast: high)').matches;
}

// Screen reader detection (approximate)
export function isScreenReaderActive(): boolean {
  return (
    navigator.userAgent.includes('NVDA') ||
    navigator.userAgent.includes('JAWS') ||
    navigator.userAgent.includes('VoiceOver') ||
    navigator.userAgent.includes('TalkBack')
  );
}

// Touch target size (WCAG 2.5.5)
export const MIN_TOUCH_TARGET = 44; // pixels

export function checkTouchTarget(element: HTMLElement): boolean {
  const rect = element.getBoundingClientRect();
  return rect.width >= MIN_TOUCH_TARGET && rect.height >= MIN_TOUCH_TARGET;
}

// Text spacing (WCAG 1.4.12)
export function applyTextSpacing(element: HTMLElement): void {
  element.style.cssText += `
    line-height: 1.5 !important;
    letter-spacing: 0.12em !important;
    word-spacing: 0.16em !important;
  `;
}

// Language attributes
export function setPageLanguage(lang: string): void {
  document.documentElement.lang = lang;
}

export function setElementLanguage(element: HTMLElement, lang: string): void {
  element.lang = lang;
}

// Heading hierarchy validation
export function validateHeadingHierarchy(container: HTMLElement = document.body): string[] {
  const headings = Array.from(container.querySelectorAll('h1, h2, h3, h4, h5, h6'));
  const errors: string[] = [];

  let lastLevel = 0;
  for (const heading of headings) {
    const level = parseInt(heading.tagName.charAt(1), 10);

    if (level > lastLevel + 1) {
      errors.push(
        `Heading level jumped from h${lastLevel} to h${level} at: ${heading.textContent?.slice(0, 50)}`
      );
    }

    lastLevel = level;
  }

  // Check for missing h1
  const h1Count = headings.filter((h) => h.tagName === 'H1').length;
  if (h1Count === 0) {
    errors.push('Page is missing an h1 heading');
  } else if (h1Count > 1) {
    errors.push(`Page has ${h1Count} h1 headings (should have exactly 1)`);
  }

  return errors;
}

// Landmark validation
export function validateLandmarks(): string[] {
  const errors: string[] = [];
  const main = document.querySelector('main');
  const nav = document.querySelector('nav');
  const header = document.querySelector('header');
  const footer = document.querySelector('footer');

  if (!main) errors.push('Page is missing a main landmark');
  if (!nav) errors.push('Page is missing a nav landmark');
  if (!header) errors.push('Page is missing a header landmark');
  if (!footer) errors.push('Page is missing a footer landmark');

  return errors;
}

// Image alt text validation
export function validateImageAlts(container: HTMLElement = document.body): string[] {
  const images = Array.from(container.querySelectorAll('img'));
  const errors: string[] = [];

  for (const img of images) {
    if (!img.hasAttribute('alt')) {
      errors.push(`Image missing alt attribute: ${img.src}`);
    } else if (img.alt === '' && !img.hasAttribute('role') && img.role !== 'presentation') {
      // Empty alt is OK for decorative images
    }
  }

  return errors;
}

// Form validation
export function validateFormAccessibility(form: HTMLFormElement): string[] {
  const errors: string[] = [];
  const inputs = form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea');

  for (const input of inputs) {
    const id = input.id;
    const label = form.querySelector(`label[for="${id}"]`);

    if (!label && !input.getAttribute('aria-label') && !input.getAttribute('aria-labelledby')) {
      errors.push(`Input missing accessible name: ${input.name || input.type}`);
    }

    if (input.required && !input.hasAttribute('aria-required')) {
      input.setAttribute('aria-required', 'true');
    }
  }

  return errors;
}

// Export all as a11y namespace
export const a11y = {
  getLuminance,
  getContrastRatio,
  meetsContrastAA,
  meetsContrastAAA,
  trapFocus,
  saveFocus,
  restoreFocus,
  generateId,
  announceToScreenReader,
  isFocusable,
  getFocusableElements,
  associateLabelWithInput,
  setInputError,
  clearInputError,
  createSkipLink,
  prefersReducedMotion,
  respectReducedMotion,
  prefersHighContrast,
  isScreenReaderActive,
  MIN_TOUCH_TARGET,
  checkTouchTarget,
  applyTextSpacing,
  setPageLanguage,
  setElementLanguage,
  validateHeadingHierarchy,
  validateLandmarks,
  validateImageAlts,
  validateFormAccessibility,
};