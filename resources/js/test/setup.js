/**
 * Global test setup for Vitest + React Testing Library (`Vast.Farm` v3).
 *
 * - Loads jest-dom matchers (`toBeInTheDocument`, `toHaveClass`, etc.)
 * - Stubs `window.matchMedia`, `localStorage`, `ResizeObserver`, `IntersectionObserver`, and `fetch`
 */

import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
    })),
});

const localStorageMock = (() => {
    let store = {};
    return {
        getItem: vi.fn((key) => store[key] ?? null),
        setItem: vi.fn((key, value) => {
            store[key] = String(value);
        }),
        removeItem: vi.fn((key) => {
            delete store[key];
        }),
        clear: vi.fn(() => {
            store = {};
        }),
        get length() {
            return Object.keys(store).length;
        },
        key: vi.fn((i) => Object.keys(store)[i] ?? null),
    };
})();
Object.defineProperty(window, 'localStorage', { value: localStorageMock });

globalThis.ResizeObserver = class ResizeObserver {
    constructor(cb) {
        this._cb = cb;
    }
    observe() {}
    unobserve() {}
    disconnect() {}
};

globalThis.IntersectionObserver = class IntersectionObserver {
    constructor(cb) {
        this._cb = cb;
    }
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
        return [];
    }
    get root() {
        return null;
    }
    get rootMargin() {
        return '';
    }
    get thresholds() {
        return [];
    }
};

globalThis.fetch = vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({}) }));
