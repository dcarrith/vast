import React, { createContext, useContext, useState, useEffect } from 'react';
import { Layers, Zap, Trees, Box, Activity, Cpu } from 'lucide-react';

export const themes = {
    neon: {
        bg: 'bg-black',
        text: 'text-neon',
        textDim: 'text-neon/70',
        accent: 'border-neon shadow-neon',
        chartColor: '#39ff14',
        gradientFrom: '#39ff14',
        gradientTo: '#000000',
        cardBg: 'bg-gray-900/80',
        title: 'NEON PROTOCOL',
        icon: Zap,
        // Hex values for non-Tailwind usage (e.g. charts)
        colors: {
            primary: '#39ff14',
            background: '#0a0a0a',
        }
    },
    forest: {
        bg: 'bg-slate-900',
        text: 'text-emerald-400',
        textDim: 'text-emerald-600',
        accent: 'border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.5)]',
        chartColor: '#34d399',
        gradientFrom: '#10b981',
        gradientTo: '#064e3b',
        cardBg: 'bg-slate-800/90',
        title: 'DEEP FOREST',
        icon: Trees,
        colors: {
            primary: '#34d399',
            background: '#0f172a', // slate-900
        }
    },
    matrix: {
        bg: 'bg-[#0D0D0D]',
        text: 'text-green-500',
        textDim: 'text-green-700',
        accent: 'border-green-600 shadow-[0_0_10px_rgba(34,197,94,0.3)]',
        chartColor: '#22c55e',
        gradientFrom: '#22c55e',
        gradientTo: '#000000',
        cardBg: 'border border-green-900 bg-black',
        title: 'HOLOGRAPHIC MATRIX',
        icon: Cpu,
        colors: {
            primary: '#22c55e',
            background: '#0d0d0d',
        }
    }
};

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
    const [theme, setTheme] = useState(() => {
        // Persist theme preference
        if (typeof window !== 'undefined') {
            return localStorage.getItem('vast_theme') || 'neon';
        }
        return 'neon';
    });

    useEffect(() => {
        if (typeof window !== 'undefined') {
            localStorage.setItem('vast_theme', theme);

            // Optional: update body class/style if needed globally
            // document.body.className = themes[theme].bg; 
        }
    }, [theme]);

    const value = {
        theme,
        setTheme,
        currentTheme: themes[theme],
        themes
    };

    return (
        <ThemeContext.Provider value={value}>
            {children}
        </ThemeContext.Provider>
    );
}

export function useTheme() {
    const context = useContext(ThemeContext);
    if (context === undefined) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
}
