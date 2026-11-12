import defaultTheme from 'tailwindcss/defaultTheme';
import forms from '@tailwindcss/forms';

/** @type {import('tailwindcss').Config} */
export default {
    content: [
        './index.html',
        './resources/js/**/*.{js,jsx}',
    ],

    theme: {
        extend: {
            fontFamily: {
                sans: ['Inter', 'Figtree', ...defaultTheme.fontFamily.sans],
                mono: ['JetBrains Mono', 'Fira Code', ...defaultTheme.fontFamily.mono],
            },
            colors: {
                neon: {
                    DEFAULT: '#39ff14',
                    dark: '#0a1a0a',
                    light: '#ccffcc',
                    accent: '#00ff00',
                },
                cyber: {
                    black: '#050510',
                    gray: '#1a1a2e',
                },
                matrix: {
                    black: '#000000',
                    green: '#22c55e',
                    'green-dim': '#14532d',
                    'green-bright': '#4ade80',
                    red: '#ef4444',
                    yellow: '#eab308',
                },
            },
            boxShadow: {
                neon: '0 0 10px #39ff14, 0 0 20px #39ff14',
                'neon-strong': '0 0 20px #39ff14, 0 0 40px #39ff14',
            },
            animation: {
                'pulse-fast': 'pulse 1s cubic-bezier(0.4, 0, 0.6, 1) infinite',
                glow: 'glow 2s ease-in-out infinite alternate',
            },
            keyframes: {
                glow: {
                    '0%': { boxShadow: '0 0 5px #39ff14' },
                    '100%': { boxShadow: '0 0 20px #39ff14, 0 0 10px #39ff14' },
                },
            },
        },
    },

    plugins: [forms],
};
