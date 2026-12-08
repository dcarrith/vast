import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, 'resources/js'),
        },
    },
    build: {
        outDir: 'dist',
        emptyOutDir: true,
        assetsDir: 'assets',
        sourcemap: false,
        chunkSizeWarningLimit: 350,
        rollupOptions: {
            output: {
                manualChunks(id) {
                    const norm = id.replace(/\\/g, '/');
                    if (norm.includes('/node_modules/')) {
                        return 'vendor';
                    }
                    if (
                        norm.includes('/resources/js/lib/') ||
                        norm.includes('/resources/js/Contexts/')
                    ) {
                        return 'vast-core';
                    }
                    if (
                        norm.includes('/resources/js/views/AgentSwarmView') ||
                        norm.includes('/resources/js/Components/DualLoopAgentArchitectureSvg') ||
                        norm.includes('/resources/js/Components/SovereignStackWorkbench') ||
                        norm.includes('/resources/js/Components/AutonomicAutoHealWorkbench')
                    ) {
                        return 'vast-sovereign-agents';
                    }
                    if (norm.includes('/resources/js/Components/')) {
                        return 'vast-ui-primitives';
                    }
                    if (norm.includes('/resources/js/views/')) {
                        return 'vast-pool-views';
                    }
                    return undefined;
                },
            },
        },
    },
});
