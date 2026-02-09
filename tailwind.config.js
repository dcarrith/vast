import defaultTheme from 'tailwindcss/defaultTheme';
import forms from '@tailwindcss/forms';

/** @type {import('tailwindcss').Config} */
export default {
    content: [
        './vendor/laravel/framework/src/Illuminate/Pagination/resources/views/*.blade.php',
        './storage/framework/views/*.php',
        './resources/views/**/*.blade.php',
        './resources/js/**/*.jsx',
    ],

    theme: {
        extend: {
            fontFamily: {
                sans: ['Figtree', ...defaultTheme.fontFamily.sans],
            },
            colors: {
                neon: {
                    DEFAULT: '#39ff14', // Neon Green
                    dark: '#0a1a0a',   // Dark Green/Black
                    light: '#ccffcc',
                    accent: '#00ff00',
                },
                cyber: {
                    black: '#050510',
                    gray: '#1a1a2e',
                },
            },
            boxShadow: {
                'neon': '0 0 10px #39ff14, 0 0 20px #39ff14',
                'neon-strong': '0 0 20px #39ff14, 0 0 40px #39ff14',
            },
            animation: {
                'pulse-fast': 'pulse 1s cubic-bezier(0.4, 0, 0.6, 1) infinite',
                'glow': 'glow 2s ease-in-out infinite alternate',
            },
            keyframes: {
                glow: {
                    '0%': { boxShadow: '0 0 5px #39ff14' },
                    '100%': { boxShadow: '0 0 20px #39ff14, 0 0 10px #39ff14' },
                }
            }
        },
    },

    plugins: [forms],
};
