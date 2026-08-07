import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { useTheme } from '@/Contexts/ThemeContext';

export default forwardRef(function TextInput(
    { type = 'text', className = '', isFocused = false, ...props },
    ref,
) {
    const { currentTheme } = useTheme();
    const localRef = useRef(null);

    useImperativeHandle(ref, () => ({
        focus: () => localRef.current?.focus(),
    }));

    useEffect(() => {
        if (isFocused) {
            localRef.current?.focus();
        }
    }, [isFocused]);

    return (
        <input
            {...props}
            type={type}
            className={
                `rounded-none ${currentTheme.inputBorder} bg-black ${currentTheme.text} ${currentTheme.placeholder} shadow-sm ${currentTheme.inputFocus} ` +
                className
            }
            ref={localRef}
        />
    );
});
