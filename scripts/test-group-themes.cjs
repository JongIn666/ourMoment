const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

const jsx = (type, props) => ({ type, props });
const jsxRuntime = { jsx, jsxs: jsx };
const native = {
  StyleSheet: { create: (styles) => styles }, Platform: { OS: 'ios' },
  ...Object.fromEntries(['View', 'Text', 'Pressable', 'Modal', 'ScrollView', 'KeyboardAvoidingView', 'ActivityIndicator'].map((name) => [name, name])),
};

function loadModule(file, dependencies = {}, globals = {}) {
  const output = ts.transpileModule(readFileSync(path.join(__dirname, '..', file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: false },
  }).outputText;
  const exports = {};
  vm.runInNewContext(output, {
    exports,
    Error,
    FormData, AbortController, setTimeout, clearTimeout, ...globals,
    require: (name) => {
      assert.ok(name in dependencies, `Unexpected dependency: ${name}`);
      return dependencies[name];
    },
  }, { filename: file });
  return exports;
}

const themes = loadModule('src/constants/theme.ts', { '@/global.css': {} });
const context = loadModule('src/context/group-theme.tsx', {
  react: React, 'react/jsx-runtime': require('react/jsx-runtime'), '@/constants/theme': themes,
});
const { useTheme } = loadModule('src/hooks/use-theme.ts', {
  '@/constants/theme': themes, '@/context/group-theme': context,
});

test('group palettes are scoped to their provider and the app keeps Minty Memories outside groups', () => {
  const values = [];
  function Probe() { values.push(useTheme().background); return null; }
  renderToStaticMarkup(React.createElement(React.Fragment, null,
    React.createElement(Probe),
    React.createElement(context.GroupThemeProvider, { theme: 'sonicSpeed' },
      React.createElement(Probe),
      React.createElement(context.GroupThemeProvider, { theme: 'strikingSunset' }, React.createElement(Probe)),
      React.createElement(Probe)),
    React.createElement(context.GroupThemeProvider, { theme: 'invalid' }, React.createElement(Probe)),
    React.createElement(Probe)));
  assert.deepEqual(values, ['#E6F0D0', '#0047AB', '#FFC15E', '#0047AB', '#E6F0D0', '#E6F0D0']);
});

function nodes(tree) {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (!tree || typeof tree !== 'object') return [];
  return [tree, ...nodes(tree.props?.children)];
}

const { GroupThemePicker } = loadModule('src/components/group-theme-picker.tsx', {
  'react-native': native, 'react/jsx-runtime': jsxRuntime,
  '@/constants/theme': themes, '@/hooks/use-theme': { useTheme: () => themes.Colors.mintyMemories },
});

test('picker offers six named palettes, selects one, and excludes the test palette', () => {
  const changes = [];
  const tree = GroupThemePicker({ value: 'mintyMemories', onChange: (theme) => changes.push(theme) });
  const buttons = nodes(tree).filter((node) => node.type === 'Pressable');
  assert.equal(buttons.length, 6);
  assert.deepEqual(buttons.map((button) => button.props.accessibilityLabel), [
    'Minty Memories', 'Striking Sunset', 'Sonic Speed', 'Christmas Cheer', 'Rainbow of the Sky', 'Dwelling Darkness',
  ]);
  assert.equal(buttons.filter((button) => button.props.accessibilityState.selected).length, 1);
  buttons[0].props.onPress();
  buttons[2].props.onPress();
  assert.deepEqual(changes, ['sonicSpeed']);
  const disabled = nodes(GroupThemePicker({ value: 'sonicSpeed', onChange: () => {}, disabled: true }));
  assert.ok(disabled.filter((node) => node.type === 'Pressable').every((node) => node.props.disabled));
});

function editor({ owner = 1, failSave = false, cachedTheme, initialTheme } = {}) {
  const slots = [];
  const effects = [];
  const updates = [];
  let cursor = 0;
  let backs = 0;
  let initialized = false;
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial;
      return [slots[index], (value) => { slots[index] = typeof value === 'function' ? value(slots[index]) : value; }];
    },
    useEffect(callback) { if (!initialized) effects.push(callback); },
  };
  const stubs = Object.fromEntries([
    ['back-button-view', 'BackButtonView'], ['group-notifications', 'GroupNotifications'],
    ['group-theme-picker', 'GroupThemePicker'], ['login-button', 'LoginButton'],
    ['safe-area-themed', 'SafeAreaViewThemed'], ['text-input-themed', 'TextInputThemed'],
  ].map(([file, name]) => [`@/components/${file}`, { [name]: name }]));
  const group = { id: 1, owner, name: 'Our group', description: 'Our memories', theme: 'sonicSpeed', reactionEmojis: ['❤️'] };
  const { default: EditGroup } = loadModule('src/app/edit-group.tsx', {
    ...stubs, react, 'react/jsx-runtime': jsxRuntime, 'react-native': native,
    'react-native-safe-area-context': { SafeAreaProvider: 'SafeAreaProvider' },
    'expo-router': { useLocalSearchParams: () => ({ groupId: '1', theme: initialTheme }), useRouter: () => ({ back: () => { backs++; } }) },
    '@/constants/theme': themes,
    '@/context/group-theme': { GroupThemeProvider: 'GroupThemeProvider' },
    '@/hooks/use-saved-group-theme': { useSavedGroupTheme: (id, fallback) => cachedTheme ?? (themes.isGroupThemeName(fallback) ? fallback : 'mintyMemories') },
    '@/context/auth': { useAuth: () => ({ token: 'session', user: { id: 1 } }) },
    '@/lib/auth-api': {
      getGroup: async () => group,
      updateGroup: async (token, id, update) => {
        if (failSave) throw new Error('Unable to save group.');
        updates.push({ token, id, ...update });
        return { ...group, ...update };
      },
      updateGroupReactionEmojis: async () => ({ reactionEmojis: group.reactionEmojis }),
    },
  });
  const render = () => {
    cursor = 0;
    const tree = EditGroup();
    initialized = true;
    while (effects.length) effects.shift()();
    return tree;
  };
  render();
  return { render, updates, backs: () => backs };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));
const picker = (tree) => nodes(tree).find((node) => node.type === 'GroupThemePicker');
const save = (tree) => nodes(tree).find((node) => node.type === 'LoginButton' && node.props.text === 'Save changes').props.onPress();

test('edit group loads the saved theme, previews locally, and saves it with existing group details', async () => {
  const screen = editor();
  await flush();
  assert.equal(picker(screen.render()).props.value, 'sonicSpeed');
  picker(screen.render()).props.onChange('strikingSunset');
  assert.equal(screen.render().props.theme, 'strikingSunset');
  assert.equal(screen.updates.length, 0);
  await save(screen.render());
  assert.deepEqual(JSON.parse(JSON.stringify(screen.updates)), [{
    token: 'session', id: 1, name: 'Our group', description: 'Our memories', theme: 'strikingSunset',
  }]);
  assert.equal(screen.backs(), 1);
});

test('non-owners retain the existing editor without attempting a restricted theme update', async () => {
  const screen = editor({ owner: 2 });
  await flush();
  assert.equal(picker(screen.render()), undefined);
  await save(screen.render());
  assert.equal('theme' in screen.updates[0], false);
});

test('a failed theme save stays in the editor and keeps the selected palette for retrying', async () => {
  const screen = editor({ failSave: true });
  await flush();
  picker(screen.render()).props.onChange('dwellingDarkness');
  await save(screen.render());
  const tree = screen.render();
  assert.equal(tree.props.theme, 'dwellingDarkness');
  assert.equal(screen.backs(), 0);
  assert.ok(nodes(tree).some((node) => node.props?.children === 'Unable to save group.'));
});

test('editor uses the saved theme on its first render instead of stale route or screen data', async () => {
  const screen = editor({ cachedTheme: 'dwellingDarkness', initialTheme: 'mintyMemories' });
  assert.equal(screen.render().props.theme, 'dwellingDarkness');
  await flush();
  assert.equal(screen.render().props.theme, 'dwellingDarkness');
});

function cachedApi(fetch) {
  const store = loadModule('src/lib/group-theme-store.ts');
  const api = loadModule('src/lib/auth-api.ts', {
    '@/constants/api': { API_URL: 'https://example.test' },
    '@/lib/auth-session': loadModule('src/lib/auth-session.ts'),
    '@/lib/group-theme-store': store,
    '@/lib/post-location': {},
    'expo-file-system': { File: class {} },
  }, { fetch });
  return { store, api };
}

const response = (data, status = 200) => ({ status, ok: status < 400, json: async () => data });
function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

test('loading the group list prepares each saved theme before navigation', async () => {
  const { api, store } = cachedApi(async () => response([
    { id: 7, theme: 'sonicSpeed' }, { id: 8, theme: 'christmasCheer' },
  ]));
  await api.getGroups('session');
  assert.equal(store.getSavedGroupTheme(7), 'sonicSpeed');
  assert.equal(store.getSavedGroupTheme(8), 'christmasCheer');
});

test('saving a theme publishes it to mounted pages before the save promise returns', async () => {
  const { api, store } = cachedApi(async () => response({ id: 7, theme: 'strikingSunset' }));
  const changes = [];
  const unsubscribe = store.subscribeToGroupThemes(() => changes.push(store.getSavedGroupTheme(7)));
  await api.updateGroup('session', 7, { theme: 'strikingSunset' });
  assert.deepEqual(changes, ['strikingSunset']);
  assert.equal(store.getSavedGroupTheme(7), 'strikingSunset');
  unsubscribe();
});

test('a delayed group request cannot restore the theme from before a successful save', async () => {
  const old = deferred();
  const { api, store } = cachedApi(async (url, options) => options.method === 'PATCH'
    ? response({ id: 7, theme: 'dwellingDarkness' })
    : old.promise);
  store.rememberGroupTheme({ id: 7, theme: 'mintyMemories' });
  const pending = api.getGroup('session', 7);
  await api.updateGroup('session', 7, { theme: 'dwellingDarkness' });
  old.resolve(response({ id: 7, theme: 'mintyMemories' }));
  assert.equal((await pending).theme, 'dwellingDarkness');
  assert.equal(store.getSavedGroupTheme(7), 'dwellingDarkness');
});

test('a delayed home group list preserves newer saved colors and keeps other groups separate', async () => {
  const old = deferred();
  const { api, store } = cachedApi(async (url, options) => options.method === 'PATCH'
    ? response({ id: 7, theme: 'sonicSpeed' })
    : old.promise);
  store.rememberGroupTheme({ id: 7, theme: 'mintyMemories' });
  store.rememberGroupTheme({ id: 8, theme: 'christmasCheer' });
  const pending = api.getGroups('session');
  await api.updateGroup('session', 7, { theme: 'sonicSpeed' });
  old.resolve(response([{ id: 7, theme: 'mintyMemories' }, { id: 8, theme: 'christmasCheer' }]));
  assert.equal((await pending)[0].theme, 'sonicSpeed');
  assert.equal(store.getSavedGroupTheme(8), 'christmasCheer');
});

test('a failed save preserves the last saved theme for other group pages', async () => {
  const { api, store } = cachedApi(async () => response({ detail: 'Could not save.' }, 500));
  store.rememberGroupTheme({ id: 7, theme: 'mintyMemories' });
  await assert.rejects(api.updateGroup('session', 7, { theme: 'sonicSpeed' }));
  assert.equal(store.getSavedGroupTheme(7), 'mintyMemories');
});

test('concurrent reads can refresh a remotely changed theme when no local save superseded them', async () => {
  const first = deferred();
  const second = deferred();
  let requests = 0;
  const { api, store } = cachedApi(async () => ++requests === 1 ? first.promise : second.promise);
  const detail = api.getGroup('session', 7);
  const list = api.getGroups('session');
  first.resolve(response({ id: 7, theme: 'mintyMemories' }));
  await detail;
  second.resolve(response([{ id: 7, theme: 'sonicSpeed' }]));
  await list;
  assert.equal(store.getSavedGroupTheme(7), 'sonicSpeed');
});

test('saved theme hook reads current colors immediately and does not reuse another groups theme', () => {
  const store = loadModule('src/lib/group-theme-store.ts');
  store.rememberGroupTheme({ id: 7, theme: 'dwellingDarkness' });
  store.rememberGroupTheme({ id: 8, theme: 'sonicSpeed' });
  const { useSavedGroupTheme } = loadModule('src/hooks/use-saved-group-theme.ts', {
    react: React, '@/constants/theme': themes, '@/lib/group-theme-store': store,
  });
  const values = [];
  function Probe({ id }) { values.push(useSavedGroupTheme(id, 'mintyMemories')); return null; }
  renderToStaticMarkup(React.createElement(React.Fragment, null,
    React.createElement(Probe, { id: 7 }), React.createElement(Probe, { id: 8 }),
    React.createElement(Probe, { id: undefined })));
  assert.deepEqual(values, ['dwellingDarkness', 'sonicSpeed', 'mintyMemories']);
});
