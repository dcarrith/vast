import path from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, 'resources/js'),
        },
    },
    test: {
        environment: 'jsdom',
        globals: true,
        setupFiles: ['./resources/js/test/setup.js'],
        include: ['resources/js/v3-tests/**/*.test.{js,jsx}'],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'html', 'json-summary'],
            reportsDirectory: 'public/frontend-coverage',
            include: [
                'resources/js/lib/**/*.{js,jsx}',
                'resources/js/Components/modern/**/*.{js,jsx}',
                'resources/js/views/**/*.{js,jsx}',
                'resources/js/V3App.jsx',
            ],
        },
    },
});
