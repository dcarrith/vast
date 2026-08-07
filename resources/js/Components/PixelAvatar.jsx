/**
 * PixelAvatar — Deterministic retro pixel-art SVG avatar.
 *
 * Renders one of 8 unique 5×5 pixel characters based on md5(farmerId) % 8.
 * Each character type has a distinct color palette inspired by 1980s/90s RPG sprites.
 */

const CHARACTERS = [
    { // 0: Warrior — red/orange armor
        name: 'Warrior',
        colors: { skin: '#F5CFA0', primary: '#E63946', secondary: '#FF6B35', accent: '#FFD700', bg: '#1A1A2E' },
        grid: [
            [0, 0, 2, 0, 0],
            [0, 2, 3, 2, 0],
            [1, 2, 'S', 2, 1],
            [0, 1, 1, 1, 0],
            [0, 1, 0, 1, 0],
        ],
    },
    { // 1: Wizard — purple/blue robes
        name: 'Wizard',
        colors: { skin: '#F5CFA0', primary: '#7B2D8E', secondary: '#3A0CA3', accent: '#F72585', bg: '#0F0E17' },
        grid: [
            [0, 2, 3, 0, 0],
            [0, 2, 1, 0, 0],
            [0, 1, 'S', 1, 0],
            [1, 1, 1, 1, 1],
            [0, 1, 0, 1, 0],
        ],
    },
    { // 2: Ranger — green/brown forest garb
        name: 'Ranger',
        colors: { skin: '#D4A574', primary: '#2D6A4F', secondary: '#40916C', accent: '#95D5B2', bg: '#1B2A1B' },
        grid: [
            [0, 2, 2, 2, 0],
            [0, 1, 'S', 1, 0],
            [3, 1, 1, 1, 0],
            [0, 1, 2, 1, 0],
            [0, 1, 0, 1, 0],
        ],
    },
    { // 3: Knight — silver/steel armor
        name: 'Knight',
        colors: { skin: '#F5CFA0', primary: '#ADB5BD', secondary: '#6C757D', accent: '#E9ECEF', bg: '#16213E' },
        grid: [
            [0, 3, 3, 3, 0],
            [0, 1, 'S', 1, 0],
            [2, 1, 1, 1, 2],
            [0, 1, 1, 1, 0],
            [0, 2, 0, 2, 0],
        ],
    },
    { // 4: Thief — dark/teal stealthy look
        name: 'Thief',
        colors: { skin: '#E0C097', primary: '#264653', secondary: '#2A9D8F', accent: '#E9C46A', bg: '#0A0A0A' },
        grid: [
            [0, 1, 1, 1, 0],
            [0, 1, 'S', 1, 0],
            [0, 2, 2, 2, 3],
            [0, 1, 1, 1, 0],
            [0, 1, 0, 1, 0],
        ],
    },
    { // 5: Monk — orange/saffron robes
        name: 'Monk',
        colors: { skin: '#C68642', primary: '#E76F51', secondary: '#F4A261', accent: '#FFFFFF', bg: '#1A120B' },
        grid: [
            [0, 0, 'S', 0, 0],
            [0, 'S', 'S', 'S', 0],
            [0, 1, 1, 1, 0],
            [1, 1, 2, 1, 1],
            [0, 1, 0, 1, 0],
        ],
    },
    { // 6: Cleric — white/gold holy vestments
        name: 'Cleric',
        colors: { skin: '#F5CFA0', primary: '#F8F9FA', secondary: '#DEE2E6', accent: '#FFD700', bg: '#1C1C3A' },
        grid: [
            [0, 3, 3, 3, 0],
            [0, 1, 'S', 1, 0],
            [0, 1, 3, 1, 0],
            [1, 1, 1, 1, 1],
            [0, 2, 0, 2, 0],
        ],
    },
    { // 7: Hacker — neon green cyber look
        name: 'Hacker',
        colors: { skin: '#B8D4CE', primary: '#22C55E', secondary: '#15803D', accent: '#38FF14', bg: '#0D0D0D' },
        grid: [
            [0, 1, 1, 1, 0],
            [0, 3, 'S', 3, 0],
            [0, 2, 'S', 2, 0],
            [0, 1, 1, 1, 0],
            [0, 1, 0, 1, 0],
        ],
    },
];

function hashToIndex(farmerId) {
    // Simple hash: sum char codes, mod 8
    let hash = 0;
    for (let i = 0; i < farmerId.length; i++) {
        hash = (hash * 31 + farmerId.charCodeAt(i)) & 0xFFFFFFFF;
    }
    return Math.abs(hash) % CHARACTERS.length;
}

function getCellColor(cell, colors) {
    switch (cell) {
        case 'S': return colors.skin;
        case 1: return colors.primary;
        case 2: return colors.secondary;
        case 3: return colors.accent;
        default: return 'transparent';
    }
}

export default function PixelAvatar({ farmerId, size = 40, className = '' }) {
    const index = hashToIndex(farmerId || 'default');
    const character = CHARACTERS[index];
    const pixelSize = size / 5;

    return (
        <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className={className}
            role="img"
            aria-label={`${character.name} avatar`}
        >
            <rect width={size} height={size} fill={character.colors.bg} rx={size * 0.15} />
            {character.grid.map((row, y) =>
                row.map((cell, x) => {
                    const color = getCellColor(cell, character.colors);
                    if (color === 'transparent') return null;
                    return (
                        <rect
                            key={`${x}-${y}`}
                            x={x * pixelSize}
                            y={y * pixelSize}
                            width={pixelSize}
                            height={pixelSize}
                            fill={color}
                        />
                    );
                })
            )}
        </svg>
    );
}
