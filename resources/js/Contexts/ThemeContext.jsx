import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { Cpu, Zap, Orbit } from 'lucide-react';

export const themes = {
    matrix: {
        bg: 'bg-[#0D0D0D]',
        text: 'text-green-500',
        textDim: 'text-green-700',
        textBright: 'text-green-400',
        textMuted: 'text-green-800',
        textFaint: 'text-green-900',
        textSubtle: 'text-green-300',
        accent: 'border-green-600 shadow-[0_0_10px_rgba(34,197,94,0.3)]',
        chartColor: '#22c55e',
        gradientFrom: '#22c55e',
        gradientTo: '#000000',
        cardBg: 'bg-black border border-green-800',
        cardBorder: 'border-green-600',
        title: 'VAST.FARM // TERMINAL',
        icon: Cpu,
        font: 'font-mono',
        progressBar: 'bg-green-500',
        // Additional text shades
        text600: 'text-green-600',
        text300: 'text-green-300',
        // Background hover with primary
        bg500_10: 'bg-green-500/10',
        bgHover500: 'hover:bg-green-500/10',
        // Tailwind-compatible token classes for systematic replacement
        border500: 'border-green-500',
        border600: 'border-green-600',
        border800: 'border-green-800',
        border900: 'border-green-900',
        borderDim: 'border-green-900/30',
        borderMuted: 'border-green-900/50',
        bg500: 'bg-green-500',
        bg600: 'bg-green-600',
        bg900_10: 'bg-green-900/10',
        bg900_20: 'bg-green-900/20',
        bg900_30: 'bg-green-900/30',
        bgHover: 'hover:bg-green-900/20',
        textHover: 'hover:text-green-400',
        hoverBorder: 'hover:border-green-800',
        hoverText500: 'hover:text-green-500',
        shadow: 'shadow-[0_0_10px_#22c55e]',
        shadowGlow: 'shadow-[0_0_8px_rgba(34,197,94,0.3)]',
        selection: 'selection:bg-green-900 selection:text-white',
        focusRing: 'focus:ring-green-500 focus:border-green-500',
        focusBorder: 'focus:border-green-500',
        placeholder: 'placeholder-green-800',
        // Badge/label tokens
        disabledBorder: 'border-green-900/30',
        disabledText: 'text-green-900',
        activeBorder: 'border-green-500',
        activeText: 'text-green-400',
        activeBg: 'bg-green-900/30',
        activeShadow: 'shadow-[0_0_8px_rgba(34,197,94,0.3)]',
        inactiveBorder: 'border-green-900/50',
        inactiveText: 'text-green-700',
        // Link / nav
        link: 'text-green-500 hover:text-green-400',
        linkDim: 'text-green-700 hover:text-green-500',
        // Table
        tableHeaderBg: 'bg-green-900/10',
        tableHeaderText: 'text-green-700',
        tableBorder: 'border-green-900',
        tableRowHover: 'hover:bg-green-900/10',
        tableRowBorder: 'border-green-900/30',
        // Input
        inputBorder: 'border-green-800',
        inputBg: 'bg-green-900/10',
        inputText: 'text-green-400',
        inputFocus: 'focus:ring-green-500/30 focus:border-green-500',
        // Pulsing dot
        dotBg: 'bg-green-500',
        dotShadow: 'shadow-[0_0_10px_#22c55e]',
        // Severity colors (these are semantic, not theme)
        colors: {
            primary: '#22c55e',
            primaryDim: '#15803d',
            background: '#0d0d0d',
            border: '#166534',
            glow: 'rgba(34,197,94,0.3)',
        }
    },
    plasma: {
        bg: 'bg-[#0B0E17]',
        text: 'text-[#A855F7]',
        textDim: 'text-[#7C3AED]',
        textBright: 'text-[#C084FC]',
        textMuted: 'text-[#581C87]',
        textFaint: 'text-[#3B0764]',
        textSubtle: 'text-[#D8B4FE]',
        accent: 'border-[#A855F7] shadow-[0_0_12px_rgba(168,85,247,0.3)]',
        chartColor: '#06B6D4',
        gradientFrom: '#A855F7',
        gradientTo: '#0B0E17',
        cardBg: 'bg-[#0F1120] border border-[#7C3AED]/40',
        cardBorder: 'border-[#A855F7]',
        title: 'VAST.FARM // PLASMA',
        icon: Zap,
        font: 'font-mono',
        progressBar: 'bg-[#06B6D4]',
        text600: 'text-[#9333EA]',
        text300: 'text-[#D8B4FE]',
        bg500_10: 'bg-[#A855F7]/10',
        bgHover500: 'hover:bg-[#A855F7]/10',
        border500: 'border-[#A855F7]',
        border600: 'border-[#9333EA]',
        border800: 'border-[#581C87]',
        border900: 'border-[#3B0764]',
        borderDim: 'border-[#3B0764]/30',
        borderMuted: 'border-[#3B0764]/50',
        bg500: 'bg-[#A855F7]',
        bg600: 'bg-[#9333EA]',
        bg900_10: 'bg-[#3B0764]/10',
        bg900_20: 'bg-[#3B0764]/20',
        bg900_30: 'bg-[#3B0764]/30',
        bgHover: 'hover:bg-[#3B0764]/20',
        textHover: 'hover:text-[#C084FC]',
        hoverBorder: 'hover:border-[#581C87]',
        hoverText500: 'hover:text-[#A855F7]',
        shadow: 'shadow-[0_0_10px_#A855F7]',
        shadowGlow: 'shadow-[0_0_8px_rgba(168,85,247,0.3)]',
        selection: 'selection:bg-[#3B0764] selection:text-white',
        focusRing: 'focus:ring-[#A855F7] focus:border-[#A855F7]',
        focusBorder: 'focus:border-[#A855F7]',
        placeholder: 'placeholder-[#581C87]',
        disabledBorder: 'border-[#3B0764]/30',
        disabledText: 'text-[#3B0764]',
        activeBorder: 'border-[#A855F7]',
        activeText: 'text-[#C084FC]',
        activeBg: 'bg-[#3B0764]/30',
        activeShadow: 'shadow-[0_0_8px_rgba(168,85,247,0.3)]',
        inactiveBorder: 'border-[#3B0764]/50',
        inactiveText: 'text-[#7C3AED]',
        link: 'text-[#A855F7] hover:text-[#C084FC]',
        linkDim: 'text-[#7C3AED] hover:text-[#A855F7]',
        tableHeaderBg: 'bg-[#3B0764]/10',
        tableHeaderText: 'text-[#7C3AED]',
        tableBorder: 'border-[#3B0764]',
        tableRowHover: 'hover:bg-[#3B0764]/10',
        tableRowBorder: 'border-[#3B0764]/30',
        inputBorder: 'border-[#581C87]',
        inputBg: 'bg-[#3B0764]/10',
        inputText: 'text-[#C084FC]',
        inputFocus: 'focus:ring-[#A855F7]/30 focus:border-[#A855F7]',
        dotBg: 'bg-[#A855F7]',
        dotShadow: 'shadow-[0_0_10px_#A855F7]',
        colors: {
            primary: '#A855F7',
            primaryDim: '#7C3AED',
            background: '#0B0E17',
            border: '#5B21B6',
            glow: 'rgba(168,85,247,0.3)',
        }
    },
    void: {
        bg: 'bg-[#09090B]',
        text: 'text-amber-400',
        textDim: 'text-amber-600',
        textBright: 'text-amber-300',
        textMuted: 'text-amber-800',
        textFaint: 'text-amber-900',
        textSubtle: 'text-amber-200',
        accent: 'border-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.25)]',
        chartColor: '#EA580C',
        gradientFrom: '#F59E0B',
        gradientTo: '#09090B',
        cardBg: 'bg-[#0C0C0E] border border-amber-800/50',
        cardBorder: 'border-amber-500',
        title: 'VAST.FARM // VOID',
        icon: Orbit,
        font: 'font-mono',
        progressBar: 'bg-amber-500',
        text600: 'text-amber-600',
        text300: 'text-amber-300',
        bg500_10: 'bg-amber-500/10',
        bgHover500: 'hover:bg-amber-500/10',
        border500: 'border-amber-500',
        border600: 'border-amber-600',
        border800: 'border-amber-800',
        border900: 'border-amber-900',
        borderDim: 'border-amber-900/30',
        borderMuted: 'border-amber-900/50',
        bg500: 'bg-amber-500',
        bg600: 'bg-amber-600',
        bg900_10: 'bg-amber-900/10',
        bg900_20: 'bg-amber-900/20',
        bg900_30: 'bg-amber-900/30',
        bgHover: 'hover:bg-amber-900/20',
        textHover: 'hover:text-amber-300',
        hoverBorder: 'hover:border-amber-800',
        hoverText500: 'hover:text-amber-400',
        shadow: 'shadow-[0_0_10px_#F59E0B]',
        shadowGlow: 'shadow-[0_0_8px_rgba(245,158,11,0.25)]',
        selection: 'selection:bg-amber-900 selection:text-white',
        focusRing: 'focus:ring-amber-500 focus:border-amber-500',
        focusBorder: 'focus:border-amber-500',
        placeholder: 'placeholder-amber-800',
        disabledBorder: 'border-amber-900/30',
        disabledText: 'text-amber-900',
        activeBorder: 'border-amber-500',
        activeText: 'text-amber-300',
        activeBg: 'bg-amber-900/30',
        activeShadow: 'shadow-[0_0_8px_rgba(245,158,11,0.25)]',
        inactiveBorder: 'border-amber-900/50',
        inactiveText: 'text-amber-600',
        link: 'text-amber-400 hover:text-amber-300',
        linkDim: 'text-amber-600 hover:text-amber-400',
        tableHeaderBg: 'bg-amber-900/10',
        tableHeaderText: 'text-amber-600',
        tableBorder: 'border-amber-900',
        tableRowHover: 'hover:bg-amber-900/10',
        tableRowBorder: 'border-amber-900/30',
        inputBorder: 'border-amber-800',
        inputBg: 'bg-amber-900/10',
        inputText: 'text-amber-300',
        inputFocus: 'focus:ring-amber-500/30 focus:border-amber-500',
        dotBg: 'bg-amber-400',
        dotShadow: 'shadow-[0_0_10px_#F59E0B]',
        colors: {
            primary: '#F59E0B',
            primaryDim: '#B45309',
            background: '#09090B',
            border: '#92400E',
            glow: 'rgba(245,158,11,0.25)',
        }
    },
};

const ThemeContext = createContext();

export function ThemeProvider({ children, initialTheme }) {
    const [theme, setThemeState] = useState(() => {
        if (initialTheme && themes[initialTheme]) return initialTheme;
        /* v8 ignore start */
        if (typeof window !== 'undefined') {
            const stored = localStorage.getItem('vast_theme');
            if (stored && themes[stored]) return stored;
        }
        /* v8 ignore stop */
        return 'matrix';
    });

    // Persist to server when theme changes
    const setTheme = useCallback((newTheme) => {
        if (!themes[newTheme]) return;
        setThemeState(newTheme);

        /* v8 ignore start */
        if (typeof window !== 'undefined') {
            localStorage.setItem('vast_theme', newTheme);
        }
        /* v8 ignore stop */

        fetch('/profile/theme', {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                'Accept': 'application/json',
            },
            body: JSON.stringify({ theme: newTheme }),
        }).catch(() => { });
    }, []);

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
