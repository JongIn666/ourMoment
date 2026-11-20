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

export const Colors = {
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
    }
} as const;
