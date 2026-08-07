import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            '@': resolve(__dirname, 'resources/js'),
        },
    },
    test: {
        globals: true,
        environment: 'jsdom',
        testTimeout: 60000,
        hookTimeout: 60000,
        poolOptions: {
            forks: {
                minForks: 1,
                maxForks: 1,
            }
        },
        setupFiles: ['resources/js/test/setup.js'],
        include: ['resources/js/test/**/*.test.{js,jsx}'],
        reporters: ['default', ['junit', { outputFile: 'public/reports/frontend-test-results.xml' }]],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'html', 'json-summary'],
            reportsDirectory: 'public/frontend-coverage',
            include: [
                'resources/js/Components/**',
                'resources/js/Contexts/**',
                'resources/js/hooks/**',
                'resources/js/Layouts/**',
            ],
            exclude: [
                'resources/js/test/**',
                'node_modules/**',
            ],
        },
    },
});
