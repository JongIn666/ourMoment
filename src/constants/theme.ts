import '@/global.css';

/* Color palettes */

const mintyMemoriesPalette = {
    lightLime: '#E6F0D0',
    midLightLime: '#DDF690',
    midLime: '#90C400',
    darkLime: '#5E8000',
    veryDarkLimeTranslucent: 'rgba(45, 62, 0, 0.5)',
    white: '#fff',
    lightGray: '#E6E6E6',
    midLightGray: '#D9D9D9',
    midDarkGray: '#A1A1A1',
    darkGray: '#949494',
    veryDarkGray: '#202020',
    midRed: '#e61919',
    darkRed: '#940404',
    black: '#000'
};

const testPalette = {
    red: '#FF0000',
    lightRed: '#ff8080',
    green: '#00FF00',
    lightGreen: '#b3ffb3',
    blue: '#0000FF',
    lightBlue: '#b3b3ff'
}

const strikingSunsetPalette = {
    white: '#fff',
    black: '#000',
    midOrange: '#FFC15E',
    orangeRed: '#FF253B',
    darkRed: '#800004',
    midLightPink: '#FFD3EE',
    lightGold: '#FFFAE8',
    midGold: '#C3A56D',
    darkGold: '#9D7100',
    darkGold2: '#7B6304',
    darkBlueTranslucent: 'rgba(5, 0, 62, 0.5)',
    veryDarkIndigo: '#13111e',
    midDarkIndigo: '#4b3bb1',
}

const sonicSpeedPalette = {
    white: '#fff',
    black: '#000',
    blue: '#0047AB',
    blueGray: '#7681D0',
    bitDarkBlueGray: '#646A94',
    red: '#E60000',
    darkRed: '#8f0000',
    paleOrangeRed: '#FFDACE',
    gold: '#FDCF00',
    goldBrown: '#9F6500',
    veryDarkBlueTranslucent: 'rgba(2, 0, 40, 0.5)',
    veryDarkRed: '#511010',
    midDarkRed: '#851515'
}

const christmasCheerPalette = {
    white: '#fff',
    black: '#000',
    midRed: '#DF0000',
    darkGreen: '#2D7B00',
    green: '#48D900',
    goldYellow: '#FFD900',
    gold: '#CFAD31',
    darkGold: '#9F7800',
    midBrown: '#A35A12',
    veryDarkGreenTranslucent: 'rgba(22, 50, 0, 0.5)',
    darkGray: '#151414',
    midDarkGray: '#282525'
}

const rainbowOfTheSkyPalette = {
    white: '#fff',
    black: '#000',
    skyBlue: '#A9DDFD',
    deepSkyBlue: '#5D93FF',
    radiantRed: '#FF2E4D',
    vibrantOrange: '#ff6a00',
    warmBrown: '#943400',
    sunYellow: '#FFE500',
    forestGreen: '#3C9A02',
    darkPurple: '#250096',
    muskyYellowTranslucent: 'rgba(72, 71, 0, 0.5)'
}

const dwellingDarknessPalette = {
    white: '#fff',
    black: '#000',
    lightGray: '#D7D7D7',
    gray: '#939393',
    bitDarkGray: '#6A6A6A',
    darkGray: '#484848',
    blackTranslucent: 'rgba(0, 0, 0, 0.5)'
}

/* Color themes themselves */

const ThemePalettes = {
    /* Minty Memories */
    mintyMemories: {
        text: {
            normal: mintyMemoriesPalette.black,
            darkBG: mintyMemoriesPalette.white
        },
        background: mintyMemoriesPalette.lightLime,
        box: {
            background: mintyMemoriesPalette.white,
            border: mintyMemoriesPalette.lightGray
        },
        interface: {
            border: mintyMemoriesPalette.midDarkGray,
            text: mintyMemoriesPalette.darkGray,
            box: mintyMemoriesPalette.midLightGray
        },
        button: {
            primary: {
                color: mintyMemoriesPalette.midLime,
                border: mintyMemoriesPalette.darkLime,
                label: mintyMemoriesPalette.white
            },
            secondary: {
                color: mintyMemoriesPalette.lightLime,
                border: mintyMemoriesPalette.midLime,
                label: mintyMemoriesPalette.midLime
            },
            danger: {
                color: mintyMemoriesPalette.midRed,
                border: mintyMemoriesPalette.darkRed,
                label: mintyMemoriesPalette.white
            }
        },
        icon: {
            white: mintyMemoriesPalette.white,
            darkLime: mintyMemoriesPalette.darkLime
        },
        label: mintyMemoriesPalette.darkLime,
        heading: mintyMemoriesPalette.darkLime,
        timeLine: mintyMemoriesPalette.midLime,
        timeCircle: mintyMemoriesPalette.midLightLime,
        error: {
            normal: mintyMemoriesPalette.darkGray,
            urgent: mintyMemoriesPalette.darkRed
        },
        textLink: mintyMemoriesPalette.darkLime,
        modalBG: mintyMemoriesPalette.veryDarkLimeTranslucent,
        mediaTile: mintyMemoriesPalette.veryDarkGray,
        mediaBG: mintyMemoriesPalette.black
    },
    /* Test palette */
    testPalette: {
        text: {
            normal: mintyMemoriesPalette.black,
            darkBG: mintyMemoriesPalette.white
        },
        background: testPalette.lightBlue,
        box: {
            background: testPalette.red,
            border: testPalette.lightRed
        },
        interface: {
            border: testPalette.lightGreen,
            text: testPalette.green,
            box: testPalette.lightGreen
        },
        button: {
            primary: {
                color: testPalette.red,
                border: testPalette.lightRed,
                label: mintyMemoriesPalette.white
            },
            secondary: {
                color: testPalette.blue,
                border: testPalette.lightBlue,
                label: mintyMemoriesPalette.white
            },
            danger: {
                color: testPalette.green,
                border: testPalette.lightGreen,
                label: mintyMemoriesPalette.white
            }
        },
        icon: {
            white: mintyMemoriesPalette.white,
            darkLime: testPalette.green
        },
        label: testPalette.red,
        heading: testPalette.blue,
        timeLine: testPalette.blue,
        timeCircle: testPalette.lightBlue,
        error: {
            normal: mintyMemoriesPalette.darkGray,
            urgent: mintyMemoriesPalette.darkRed
        },
        textLink: mintyMemoriesPalette.darkLime,
        modalBG: mintyMemoriesPalette.veryDarkLimeTranslucent,
        mediaTile: mintyMemoriesPalette.veryDarkGray,
        mediaBG: mintyMemoriesPalette.black
    },
    /* Striking Sunset */
    strikingSunset: {
        text: {
            normal: strikingSunsetPalette.black,
            darkBG: strikingSunsetPalette.white
        },
        background: strikingSunsetPalette.midOrange,
        box: {
            background: strikingSunsetPalette.lightGold,
            border: strikingSunsetPalette.midGold
        },
        interface: {
            border: strikingSunsetPalette.darkGold,
            text: strikingSunsetPalette.darkGold2,
            box: strikingSunsetPalette.midGold
        },
        button: {
            primary: {
                color: strikingSunsetPalette.orangeRed,
                border: strikingSunsetPalette.darkRed,
                label: strikingSunsetPalette.white
            },
            secondary: {
                color: strikingSunsetPalette.midOrange,
                border: strikingSunsetPalette.orangeRed,
                label: strikingSunsetPalette.orangeRed
            },
            danger: {
                color: strikingSunsetPalette.veryDarkIndigo,
                border: strikingSunsetPalette.midDarkIndigo,
                label: strikingSunsetPalette.white
            }
        },
        icon: {
            white: strikingSunsetPalette.white,
            darkLime: strikingSunsetPalette.darkRed
        },
        label: strikingSunsetPalette.darkRed,
        heading: strikingSunsetPalette.darkRed,
        timeLine: strikingSunsetPalette.orangeRed,
        timeCircle: strikingSunsetPalette.midLightPink,
        error: {
            normal: strikingSunsetPalette.darkGold2,
            urgent: strikingSunsetPalette.darkRed
        },
        textLink: strikingSunsetPalette.darkRed,
        modalBG: strikingSunsetPalette.darkBlueTranslucent,
        mediaTile: mintyMemoriesPalette.veryDarkGray,
        mediaBG: strikingSunsetPalette.black
    },
    /* Sonic Speed */
    sonicSpeed: {
        text: {
            normal: sonicSpeedPalette.black,
            darkBG: sonicSpeedPalette.white
        },
        background: sonicSpeedPalette.blue,
        box: {
            background: sonicSpeedPalette.white,
            border: sonicSpeedPalette.blueGray
        },
        interface: {
            border: sonicSpeedPalette.blueGray,
            text: sonicSpeedPalette.bitDarkBlueGray,
            box: sonicSpeedPalette.gold
        },
        button: {
            primary: {
                color: sonicSpeedPalette.red,
                border: sonicSpeedPalette.darkRed,
                label: strikingSunsetPalette.white
            },
            secondary: {
                color: sonicSpeedPalette.blue,
                border: sonicSpeedPalette.red,
                label: sonicSpeedPalette.red,
            },
            danger: {
                color: sonicSpeedPalette.veryDarkRed,
                border: sonicSpeedPalette.midDarkRed,
                label: sonicSpeedPalette.white
            }
        },
        icon: {
            white: sonicSpeedPalette.white,
            darkLime: sonicSpeedPalette.gold
        },
        label: sonicSpeedPalette.gold,
        heading: sonicSpeedPalette.red,
        timeLine: sonicSpeedPalette.red,
        timeCircle: sonicSpeedPalette.paleOrangeRed,
        error: {
            normal: sonicSpeedPalette.bitDarkBlueGray,
            urgent: sonicSpeedPalette.veryDarkRed
        },
        textLink: sonicSpeedPalette.red,
        modalBG: sonicSpeedPalette.veryDarkBlueTranslucent,
        mediaTile: mintyMemoriesPalette.veryDarkGray,
        mediaBG: strikingSunsetPalette.black
    },
    /* Christmas Cheer */
    christmasCheer: {
        text: {
            normal: christmasCheerPalette.black,
            darkBG: christmasCheerPalette.white
        },
        background: christmasCheerPalette.midRed,
        box: {
            background: sonicSpeedPalette.white,
            border: christmasCheerPalette.darkGold
        },
        interface: {
            border: christmasCheerPalette.darkGold,
            text: christmasCheerPalette.midBrown,
            box: christmasCheerPalette.darkGold
        },
        button: {
            primary: {
                color: christmasCheerPalette.darkGreen,
                border: christmasCheerPalette.green,
                label: strikingSunsetPalette.white
            },
            secondary: {
                color: christmasCheerPalette.midRed,
                border: christmasCheerPalette.green,
                label: christmasCheerPalette.green,
            },
            danger: {
                color: christmasCheerPalette.darkGray,
                border: christmasCheerPalette.midDarkGray,
                label: sonicSpeedPalette.white
            }
        },
        icon: {
            white: sonicSpeedPalette.white,
            darkLime: christmasCheerPalette.darkGreen
        },
        label: christmasCheerPalette.green,
        heading: christmasCheerPalette.green,
        timeLine: christmasCheerPalette.darkGreen,
        timeCircle: christmasCheerPalette.goldYellow,
        error: {
            normal: christmasCheerPalette.midBrown,
            urgent: christmasCheerPalette.darkGray
        },
        textLink: christmasCheerPalette.darkGreen,
        modalBG: christmasCheerPalette.veryDarkGreenTranslucent,
        mediaTile: mintyMemoriesPalette.veryDarkGray,
        mediaBG: strikingSunsetPalette.black
    },
    /* Rainbow of the Sky */
    rainbowOfTheSky: {
        text: {
            normal: rainbowOfTheSkyPalette.black,
            darkBG: rainbowOfTheSkyPalette.white
        },
        background: rainbowOfTheSkyPalette.skyBlue,
        box: {
            background: rainbowOfTheSkyPalette.white,
            border: rainbowOfTheSkyPalette.deepSkyBlue
        },
        interface: {
            border: rainbowOfTheSkyPalette.deepSkyBlue,
            text: rainbowOfTheSkyPalette.darkPurple,
            box: rainbowOfTheSkyPalette.deepSkyBlue
        },
        button: {
            primary: {
                color: rainbowOfTheSkyPalette.radiantRed,
                border: rainbowOfTheSkyPalette.warmBrown,
                label: rainbowOfTheSkyPalette.white
            },
            secondary: {
                color: rainbowOfTheSkyPalette.skyBlue,
                border: rainbowOfTheSkyPalette.radiantRed,
                label: rainbowOfTheSkyPalette.radiantRed,
            },
            danger: {
                color: christmasCheerPalette.darkGray,
                border: christmasCheerPalette.midDarkGray,
                label: rainbowOfTheSkyPalette.white
            }
        },
        icon: {
            white: rainbowOfTheSkyPalette.white,
            darkLime: rainbowOfTheSkyPalette.forestGreen
        },
        label: rainbowOfTheSkyPalette.forestGreen,
        heading: rainbowOfTheSkyPalette.darkPurple,
        timeLine: rainbowOfTheSkyPalette.radiantRed,
        timeCircle: rainbowOfTheSkyPalette.sunYellow,
        error: {
            normal: rainbowOfTheSkyPalette.deepSkyBlue,
            urgent: christmasCheerPalette.darkGray
        },
        textLink: rainbowOfTheSkyPalette.forestGreen,
        modalBG: rainbowOfTheSkyPalette.muskyYellowTranslucent,
        mediaTile: mintyMemoriesPalette.veryDarkGray,
        mediaBG: rainbowOfTheSkyPalette.black
    },
    /* Dwelling Darkness */
    dwellingDarkness: {
        text: {
            normal: dwellingDarknessPalette.black,
            darkBG: dwellingDarknessPalette.white
        },
        background: dwellingDarknessPalette.black,
        box: {
            background: dwellingDarknessPalette.white,
            border: dwellingDarknessPalette.lightGray
        },
        interface: {
            border: dwellingDarknessPalette.bitDarkGray,
            text: dwellingDarknessPalette.darkGray,
            box: dwellingDarknessPalette.bitDarkGray
        },
        button: {
            primary: {
                color: dwellingDarknessPalette.bitDarkGray,
                border: dwellingDarknessPalette.white,
                label: dwellingDarknessPalette.white
            },
            secondary: {
                color: dwellingDarknessPalette.black,
                border: dwellingDarknessPalette.bitDarkGray,
                label: dwellingDarknessPalette.bitDarkGray,
            },
            danger: {
                color: sonicSpeedPalette.veryDarkRed,
                border: sonicSpeedPalette.red,
                label: dwellingDarknessPalette.white
            }
        },
        icon: {
            white: dwellingDarknessPalette.white,
            darkLime: dwellingDarknessPalette.white
        },
        label: dwellingDarknessPalette.bitDarkGray,
        heading: dwellingDarknessPalette.bitDarkGray,
        timeLine: dwellingDarknessPalette.bitDarkGray,
        timeCircle: dwellingDarknessPalette.lightGray,
        error: {
            normal: dwellingDarknessPalette.gray,
            urgent: sonicSpeedPalette.veryDarkRed
        },
        textLink: dwellingDarknessPalette.bitDarkGray,
        modalBG: dwellingDarknessPalette.blackTranslucent,
        mediaTile: mintyMemoriesPalette.veryDarkGray,
        mediaBG: dwellingDarknessPalette.black
    },
} as const;

// Keep the original single-palette fields available for components that still
// use static styles. Theme-aware screens use useTheme() to select a palette.
export const Colors = {
    ...ThemePalettes,
    ...ThemePalettes.mintyMemories,
};

export const GROUP_THEMES = {
    mintyMemories: { label: 'Minty Memories', colors: Colors.mintyMemories },
    strikingSunset: { label: 'Striking Sunset', colors: Colors.strikingSunset },
    sonicSpeed: { label: 'Sonic Speed', colors: Colors.sonicSpeed },
    christmasCheer: { label: 'Christmas Cheer', colors: Colors.christmasCheer },
    rainbowOfTheSky: { label: 'Rainbow of the Sky', colors: Colors.rainbowOfTheSky },
    dwellingDarkness: { label: 'Dwelling Darkness', colors: Colors.dwellingDarkness },
} as const;

export type GroupThemeName = keyof typeof GROUP_THEMES;

export function isGroupThemeName(theme: string | undefined): theme is GroupThemeName {
    return !!theme && Object.prototype.hasOwnProperty.call(GROUP_THEMES, theme);
}

export function getGroupThemeColors(theme: string | undefined) {
    return GROUP_THEMES[theme as GroupThemeName]?.colors ?? Colors.mintyMemories;
}
