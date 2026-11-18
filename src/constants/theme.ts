import '@/global.css';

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
    midRed: '#e61919',
    darkRed: '#940404'
};

const testPalette = {
    red: '#FF0000',
    lightRed: '#ff8080'
}

export const Colors = {
    mintyMemories: {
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
        error: mintyMemoriesPalette.darkGray,
        textLink: mintyMemoriesPalette.darkLime,
        modalBG: mintyMemoriesPalette.veryDarkLimeTranslucent
    },
    testPalette: {
        background: mintyMemoriesPalette.lightLime,
        box: {
            background: testPalette.red,
            border: testPalette.lightRed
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
        error: mintyMemoriesPalette.darkGray,
        textLink: mintyMemoriesPalette.darkLime,
        modalBG: mintyMemoriesPalette.veryDarkLimeTranslucent
    }
} as const;
