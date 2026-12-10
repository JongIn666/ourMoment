const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');

function loadModule(file, dependencies = {}, globals = {}) {
  const source = ts.transpileModule(readFileSync(path.join(__dirname, '..', file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  vm.runInNewContext(source, {
    exports,
    require: (name) => {
      assert.ok(name in dependencies, `Unexpected dependency: ${name}`);
      return dependencies[name];
    },
    FormData, AbortController, setTimeout, clearTimeout, console, ...globals,
  }, { filename: file });
  return exports;
}

const flush = () => new Promise((resolve) => setImmediate(resolve));
function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

function hookHarness() {
  const slots = [];
  let cursor = 0;
  const effects = [];
  const same = (a, b) => a && b && a.length === b.length && a.every((value, index) => Object.is(value, b[index]));
  const memo = (factory, dependencies) => {
    const index = cursor++;
    if (!same(slots[index]?.dependencies, dependencies)) slots[index] = { value: factory(), dependencies };
    return slots[index].value;
  };
  const react = {
    createContext: () => ({ Provider: 'provider' }),
    useContext: () => null,
    useState(initial) {
      const index = cursor++;
      slots[index] ??= { value: typeof initial === 'function' ? initial() : initial };
      return [slots[index].value, (value) => {
        slots[index].value = typeof value === 'function' ? value(slots[index].value) : value;
      }];
    },
    useRef(initial) {
      const index = cursor++;
      slots[index] ??= { current: initial };
      return slots[index];
    },
    useMemo: memo,
    useCallback: (callback, dependencies) => memo(() => callback, dependencies),
    useEffect(callback, dependencies) {
      const index = cursor++;
      if (same(slots[index]?.dependencies, dependencies)) return;
      const previous = slots[index];
      slots[index] = { dependencies };
      effects.push(() => {
        previous?.cleanup?.();
        slots[index].cleanup = callback();
      });
    },
  };
  return {
    react,
    render(callback) {
      cursor = 0;
      const result = callback();
      while (effects.length) effects.shift()();
      return result;
    },
    unmount() { for (const slot of slots) slot?.cleanup?.(); },
  };
}

function apiClient(fetch) {
  const sessions = loadModule('src/lib/auth-session.ts');
  const api = loadModule('src/lib/auth-api.ts', {
    '@/constants/api': { API_URL: 'https://example.test' },
    '@/lib/auth-session': sessions,
    '@/lib/group-theme-store': loadModule('src/lib/group-theme-store.ts'),
    '@/lib/post-location': {},
    'expo-file-system': { File: class {} },
  }, { fetch });
  return { api, sessions };
}

test('a rejected token is reported once and no longer makes network requests', async () => {
  let requests = 0;
  const { api, sessions } = apiClient(async () => {
    requests++;
    return { status: 401, ok: false, json: async () => ({ detail: 'Invalid token.' }) };
  });
  const invalidated = [];
  sessions.subscribeToInvalidSession((token) => invalidated.push(token));
  await assert.rejects(api.getProfile('old'), sessions.isUnauthorizedError);
  await assert.rejects(api.getGroups('old'), sessions.isUnauthorizedError);
  assert.equal(requests, 1);
  assert.deepEqual(invalidated, ['old']);
});

test('bad credentials and group permission errors do not invalidate an authenticated session', async () => {
  let status = 400;
  const { api, sessions } = apiClient(async () => ({
    status, ok: false, json: async () => ({ detail: 'Rejected.' }),
  }));
  const invalidated = [];
  sessions.subscribeToInvalidSession((token) => invalidated.push(token));
  await assert.rejects(api.login('member', 'wrong'), (error) => error.status === 400);
  status = 403;
  await assert.rejects(api.getGroup('valid', 1), (error) => error.status === 403);
  assert.deepEqual(invalidated, []);
});

test('an old request returning 401 does not block a newer token', async () => {
  const oldResponse = deferred();
  const { api, sessions } = apiClient(async (url, options) => {
    if (options.headers.Authorization === 'Token old') return oldResponse.promise;
    return { status: 200, ok: true, json: async () => ({ username: 'member' }) };
  });
  const old = assert.rejects(api.getProfile('old'), sessions.isUnauthorizedError);
  await api.getProfile('new');
  oldResponse.resolve({ status: 401, ok: false });
  await old;
  assert.equal((await api.getProfile('new')).username, 'member');
});

test('a delayed clear of an old credential preserves the new stored credential', async () => {
  let stored = 'old';
  const storage = loadModule('src/lib/token-storage.ts', {
    'react-native': { Platform: { OS: 'ios' } },
    'expo-secure-store': {
      getItemAsync: async () => stored,
      setItemAsync: async (key, value) => { stored = value; },
      deleteItemAsync: async () => { stored = null; },
    },
  });
  await Promise.all([storage.setStoredToken('new'), storage.clearStoredToken('old')]);
  assert.equal(await storage.getStoredToken(), 'new');
  await storage.clearStoredToken('new');
  assert.equal(await storage.getStoredToken(), null);
});

function nativeNotifications(os = 'ios', permission = { granted: true, canAskAgain: false }) {
  const scheduled = [];
  const removed = [];
  const channels = [];
  let handler;
  let prompts = 0;
  let schedule = async () => undefined;
  const native = {
    AndroidImportance: { HIGH: 4 },
    setNotificationHandler: (value) => { handler = value; },
    setNotificationChannelAsync: async (id, options) => { channels.push({ id, ...options }); },
    getPermissionsAsync: async () => permission,
    requestPermissionsAsync: async () => { prompts++; return permission; },
    scheduleNotificationAsync: async (request) => { scheduled.push(request); await schedule(); return request.identifier; },
    cancelScheduledNotificationAsync: async (id) => { removed.push(id); },
    dismissNotificationAsync: async () => {},
  };
  const { createJoinDeviceNotifications } = loadModule('src/lib/join-device-notifications.ts', {
    'react-native': { Platform: { OS: os } }, 'expo-notifications': native,
  });
  return {
    createJoinDeviceNotifications, native, scheduled, removed, channels,
    prompts: () => prompts,
    behavior: (identifier) => handler.handleNotification({ request: { identifier } }),
    delayScheduling: (promise) => { schedule = () => promise; },
  };
}

const join = { id: 4, message: 'Alex joined Our group' };

test('iOS uses an immediate device notification with the simple join message and no push token', async () => {
  const environment = nativeNotifications();
  const delivery = environment.createJoinDeviceNotifications(() => true);
  assert.equal(await delivery.show(join), true);
  const request = environment.scheduled[0];
  assert.equal(request.content.body, 'Alex joined Our group');
  assert.equal(request.trigger, null);
  assert.equal(request.content.sound, 'default');
  assert.equal((await environment.behavior(request.identifier)).shouldShowBanner, true);
  await delivery.show(join);
  assert.equal(environment.scheduled.length, 1);
  delivery.stop();
  assert.equal((await environment.behavior(request.identifier)).shouldShowBanner, false);
});

test('Android creates a high importance channel for native banners', async () => {
  const environment = nativeNotifications('android');
  await environment.createJoinDeviceNotifications(() => true).show(join);
  assert.equal(environment.channels[0].importance, 4);
  assert.equal(environment.scheduled[0].trigger.channelId, environment.channels[0].id);
});

test('permission is requested when available; denial and web use the existing in-app fallback', async () => {
  const environment = nativeNotifications('ios', { granted: false, canAskAgain: true });
  assert.equal(await environment.createJoinDeviceNotifications(() => true).show(join), false);
  assert.equal(environment.prompts(), 1);
  assert.equal(environment.scheduled.length, 0);
  const web = nativeNotifications('web');
  assert.equal(await web.createJoinDeviceNotifications(() => true).show(join), false);
  assert.equal(web.scheduled.length, 0);
});

test('an in-flight native notification is cancelled if logout happens while it is scheduling', async () => {
  const environment = nativeNotifications();
  const pending = deferred();
  environment.delayScheduling(pending.promise);
  const delivery = environment.createJoinDeviceNotifications(() => true);
  const result = delivery.show(join);
  await flush();
  delivery.stop();
  pending.resolve();
  await result;
  const identifier = environment.scheduled[0].identifier;
  assert.ok(environment.removed.includes(identifier));
  assert.equal((await environment.behavior(identifier)).shouldShowBanner, false);
});

test('notifications are suppressed when a request becomes stale or the app leaves the foreground', async () => {
  const environment = nativeNotifications();
  const pending = deferred();
  environment.native.getPermissionsAsync = () => pending.promise;
  let active = true;
  const delivery = environment.createJoinDeviceNotifications(() => active);
  const result = delivery.show(join);
  await flush();
  active = false;
  pending.resolve({ granted: true });
  await result;
  assert.equal(environment.scheduled.length, 0);
});

function notificationHook(getFeed) {
  const harness = hookHarness();
  const sessions = loadModule('src/lib/auth-session.ts');
  const timers = new Map();
  const calls = [];
  const shown = [];
  let listener;
  let state = 'active';
  let deliveryStops = 0;
  const appState = { currentState: state, addEventListener: (event, callback) => {
    listener = callback;
    return { remove: () => { listener = null; } };
  } };
  const { useJoinNotifications } = loadModule('src/hooks/use-join-notifications.ts', {
    react: harness.react,
    'expo-constants': { default: { expoConfig: { extra: {} } } },
    'react-native': { AppState: appState },
    '@/lib/auth-session': sessions,
    '@/lib/auth-api': { getJoinNotifications: async (token, cursor, signal) => {
      calls.push({ token, cursor, signal });
      return getFeed(calls.length, sessions);
    } },
    '@/lib/join-device-notifications': { createJoinDeviceNotifications: (isActive) => ({
      prepare: async () => true, clear: () => {}, stop: () => { deliveryStops++; },
      show: async (item) => { if (isActive()) shown.push(item); return true; },
    }) },
  }, {
    setTimeout: (callback, delay) => { const id = {}; timers.set(id, { callback, delay }); return id; },
    clearTimeout: (id) => timers.delete(id),
  });
  return {
    render: (token = 'token') => harness.render(() => useJoinNotifications(token)),
    tick: () => { const [id, timer] = [...timers].find(([, value]) => value.delay === 5000) ?? []; if (timer) { timers.delete(id); return timer.callback(); } },
    changeState: (value) => { state = value; appState.currentState = value; listener?.(value); },
    calls, shown, timers, stops: () => deliveryStops, unmount: harness.unmount,
  };
}

test('polling stops on 401 instead of retrying every five seconds', async () => {
  const hook = notificationHook(async (count, sessions) => { throw new sessions.ApiError('Invalid token.', 401); });
  hook.render();
  await flush();
  assert.equal(hook.calls.length, 1);
  assert.equal(hook.timers.size, 0);
  assert.equal(hook.stops(), 1);
  hook.unmount();
});

test('polling retries transient errors and sends received joins to the native delivery path', async () => {
  const hook = notificationHook(async (count) => {
    if (count === 1) throw new Error('Offline');
    return { notifications: [join], cursor: join.id };
  });
  hook.render();
  await flush();
  await hook.tick();
  assert.equal(hook.shown[0].message, join.message);
  hook.unmount();
});

test('backgrounding aborts polling and resuming baselines the feed to skip background joins', async () => {
  const hook = notificationHook(async () => ({ notifications: [], cursor: 9 }));
  hook.render();
  await flush();
  await hook.tick();
  assert.equal(hook.calls[1].cursor, 9);
  hook.changeState('background');
  assert.equal(hook.timers.size, 0);
  hook.changeState('active');
  await flush();
  assert.equal(hook.calls[2].cursor, undefined);
  hook.unmount();
});

test('logout cancels an in-flight feed and never displays its late response', async () => {
  const pending = deferred();
  const hook = notificationHook(() => pending.promise);
  const session = hook.render();
  session.stopJoinNotifications();
  assert.equal(hook.calls[0].signal.aborted, true);
  pending.resolve({ notifications: [join], cursor: join.id });
  await flush();
  assert.equal(hook.shown.length, 0);
  assert.equal(hook.timers.size, 0);
  hook.unmount();
});

function authProvider(bootstrap = Promise.resolve({ id: 1 }), login = Promise.resolve({ token: 'new', user: { id: 2 } })) {
  const harness = hookHarness();
  const sessions = loadModule('src/lib/auth-session.ts');
  const routes = [];
  const cleared = [];
  let stored = 'old';
  const stop = () => {};
  const stopRemote = async () => {};
  const router = { replace: (route) => routes.push(route) };
  const { AuthProvider } = loadModule('src/context/auth.tsx', {
    react: harness.react,
    'react/jsx-runtime': { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) },
    'expo-router': { useRouter: () => router },
    '@/lib/auth-session': sessions,
    '@/lib/auth-api': { getCurrentUser: () => bootstrap, login: () => login, logout: async () => {} },
    '@/lib/token-storage': {
      getStoredToken: async () => stored,
      setStoredToken: async (token) => { stored = token; },
      clearStoredToken: async (expected) => { cleared.push(expected); if (expected === undefined || expected === stored) stored = null; },
    },
    '@/components/join-notification-banner': { JoinNotificationBanner: 'banner' },
    '@/hooks/use-join-notifications': { useJoinNotifications: () => ({ notification: null, dismissNotification: stop, stopJoinNotifications: stop }) },
    '@/hooks/use-notifications': { useNotifications: () => stopRemote },
  });
  return {
    render: () => harness.render(() => AuthProvider({ children: null })).props.value,
    sessions, routes, cleared, stored: () => stored, unmount: harness.unmount,
  };
}

test('a rejected current session clears authentication and returns to login', async () => {
  const provider = authProvider();
  provider.render();
  await flush();
  assert.equal(provider.render().token, 'old');
  provider.sessions.invalidateSession('old');
  await flush();
  assert.equal(provider.render().token, null);
  assert.equal(provider.stored(), null);
  assert.deepEqual(provider.routes, ['/login']);
  provider.unmount();
});

test('a late 401 from the previous session cannot clear a newer login', async () => {
  const provider = authProvider();
  provider.render();
  await flush();
  await provider.render().signIn('member', 'password');
  provider.sessions.invalidateSession('old');
  assert.equal(provider.render().token, 'new');
  assert.equal(provider.stored(), 'new');
  assert.deepEqual(provider.routes, []);
  provider.unmount();
});

test('a late bootstrap response cannot overwrite a new login', async () => {
  const bootstrap = deferred();
  const provider = authProvider(bootstrap.promise);
  provider.render();
  await flush();
  await provider.render().signIn('member', 'password');
  bootstrap.resolve({ id: 1 });
  await flush();
  assert.equal(provider.render().token, 'new');
  assert.equal(provider.render().user.id, 2);
  provider.unmount();
});

test('logging out while login is pending prevents that response from restoring the session', async () => {
  const login = deferred();
  const provider = authProvider(Promise.resolve({ id: 1 }), login.promise);
  provider.render();
  await flush();
  const pending = assert.rejects(provider.render().signIn('member', 'password'), /cancelled/);
  await provider.render().signOut();
  login.resolve({ token: 'late', user: { id: 2 } });
  await pending;
  assert.equal(provider.render().token, null);
  assert.equal(provider.stored(), null);
  provider.unmount();
});
