import { useTheme } from '@/Contexts/ThemeContext';

export default function StatCard({ label, value, sub, subColor, icon: Icon, className = '', glowClass = '' }) {
    const { currentTheme, theme } = useTheme();

    return (
        <div className={`p-6 flex flex-col gap-1 transition-all rounded-sm border ${currentTheme.accent} border-opacity-20 bg-black/40 backdrop-blur-md hover:border-opacity-100 group ${className}`}>
            <div className="flex justify-between items-start">
                <span className="text-[10px] text-white/50 uppercase tracking-[0.2em] font-bold">{label}</span>
                {Icon && <Icon className={`w-4 h-4 ${currentTheme.text} opacity-50 group-hover:opacity-100 transition-opacity`} />}
            </div>
            <div className="flex items-baseline gap-2 mt-2">
                <p className={`text-3xl font-black ${currentTheme.text} ${glowClass}`}>{value}</p>
                {sub && <span className={`text-xs font-mono tracking-tighter ${subColor || currentTheme.textDim}`}>{sub}</span>}
            </div>
            {/* Progress Bar decoration */}
            <div className="w-full h-1 bg-white/5 mt-4 overflow-hidden rounded-full">
                <div className={`h-full ${currentTheme.progressBar} w-2/3 shadow-[0_0_10px_currentColor]`}></div>
            </div>
        </div>
    );
}

