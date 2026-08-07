/**
 * Global test setup for Vitest + React Testing Library.
 *
 * - Loads jest-dom matchers (toBeInTheDocument, toHaveClass, etc.)
 * - Mocks @inertiajs/react (usePage, Link, Head, router)
 * - Mocks laravel-echo
 * - Stubs window.matchMedia & localStorage
 */

import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

// ── Mock @inertiajs/react ───────────────────────────────────────────────
vi.mock('@inertiajs/react', () => ({
    usePage: () => ({
        props: {
            auth: { user: null },
            ziggy: { url: 'http://localhost', port: null },
        },
    }),
    Link: ({ children, href, ...props }) => {
        const React = require('react');
        return React.createElement('a', { href, ...props }, children);
    },
    Head: ({ title, children }) => {
        const React = require('react');
        return React.createElement('title', null, title);
    },
    router: {
        visit: vi.fn(),
        get: vi.fn(),
        post: vi.fn(),
        put: vi.fn(),
        patch: vi.fn(),
        delete: vi.fn(),
        reload: vi.fn(),
    },
}));

// ── Mock route() helper (Ziggy) ─────────────────────────────────────────
globalThis.route = vi.fn((name) => `/${name.replace(/\./g, '/')}`);

// ── Mock laravel-echo ───────────────────────────────────────────────────
vi.mock('@/echo', () => ({
    default: null,
}));

// ── Stub window.matchMedia ──────────────────────────────────────────────
Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation(query => ({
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

// ── Stub localStorage ───────────────────────────────────────────────────
const localStorageMock = (() => {
    let store = {};
    return {
        getItem: vi.fn(key => store[key] ?? null),
        setItem: vi.fn((key, value) => { store[key] = String(value); }),
        removeItem: vi.fn(key => { delete store[key]; }),
        clear: vi.fn(() => { store = {}; }),
        get length() { return Object.keys(store).length; },
        key: vi.fn(i => Object.keys(store)[i] ?? null),
    };
})();
Object.defineProperty(window, 'localStorage', { value: localStorageMock });

// ── Stub ResizeObserver (used by recharts) ──────────────────────────────
globalThis.ResizeObserver = class ResizeObserver {
    constructor(cb) { this._cb = cb; }
    observe() { }
    unobserve() { }
    disconnect() { }
};

// ── Stub IntersectionObserver (used by headlessui) ──────────────────────
globalThis.IntersectionObserver = class IntersectionObserver {
    constructor(cb) { this._cb = cb; }
    observe() { }
    unobserve() { }
    disconnect() { }
    takeRecords() { return []; }
    get root() { return null; }
    get rootMargin() { return ''; }
    get thresholds() { return []; }
};

// ── Stub fetch ──────────────────────────────────────────────────────────
globalThis.fetch = vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({}) }));
