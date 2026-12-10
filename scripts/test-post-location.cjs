const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");
const ts = require("typescript");

function loadModule(file, dependencies = {}, globals = {}) {
  const output = ts.transpileModule(readFileSync(path.join(__dirname, "..", file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  vm.runInNewContext(output, {
    exports,
    require: (name) => {
      assert.ok(name in dependencies, `Unexpected dependency: ${name}`);
      return dependencies[name];
    },
    FormData, AbortController, setTimeout, clearTimeout, ...globals,
  }, { filename: file });
  return exports;
}

const location = loadModule("src/lib/post-location.ts");
const { filterPosts, emptyFilters } = loadModule("src/lib/post-filters.ts");
const pin = { location: "Campus", latitude: 39.168, longitude: -86.523 };
const makePost = (id, fields = {}) => ({
  id, isDraft: false, ...pin, content: "A moment", createdAt: "2026-12-07T12:00:00Z",
  author: { id: 1 }, media: [], weather: "", ...fields,
});

test("zero coordinates are valid; missing, non-finite and out-of-range coordinates are excluded", () => {
  assert.equal(location.hasCoordinates({ latitude: 0, longitude: 0 }), true);
  for (const value of [
    {}, { latitude: null, longitude: null }, { latitude: 0 },
    { latitude: 91, longitude: 0 }, { latitude: 0, longitude: -181 },
    { latitude: NaN, longitude: 0 }, { latitude: 0, longitude: Infinity },
  ]) assert.equal(location.hasCoordinates(value), false);
});

test("old posts load as empty locations and valid pins survive editing", () => {
  assert.equal(JSON.stringify(location.getPostLocation({})), JSON.stringify(location.emptyLocation));
  assert.equal(JSON.stringify(location.getPostLocation(pin)), JSON.stringify(pin));
});

test("map groups overlapping posts in display order and excludes drafts and posts without coordinates", () => {
  const groups = location.groupPostsByLocation([
    makePost(3), makePost(2), makePost(1, { latitude: 0, longitude: 0 }),
    makePost(4, { latitude: null, longitude: null }), makePost(5, { isDraft: true }),
  ]);
  assert.equal(groups.length, 2);
  assert.equal(JSON.stringify(groups[0].posts.map((post) => post.id)), "[3,2]");
  assert.equal(groups[1].posts[0].id, 1);
});

test("group filters restrict the posts available at each map location", () => {
  const filtered = filterPosts([makePost(1), makePost(2, { author: { id: 2 } })], { ...emptyFilters, authorId: 2 });
  const groups = location.groupPostsByLocation(filtered);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].posts.length, 1);
  assert.equal(groups[0].posts[0].id, 2);
});

function apiClient() {
  const requests = [];
  const api = loadModule("src/lib/auth-api.ts", {
    "@/constants/api": { API_URL: "https://example.test" },
    "expo-file-system": { File: class {} },
    "@/lib/post-location": location,
    "@/lib/auth-session": loadModule("src/lib/auth-session.ts"),
    "@/lib/group-theme-store": loadModule("src/lib/group-theme-store.ts"),
  }, { fetch: async (url, options) => {
    requests.push({ url, ...options });
    return { ok: true, status: 200, json: async () => ({ id: 1 }) };
  } });
  return { api, requests };
}

test("create sends a map location alongside existing caption, tags, time, link and weather", async () => {
  const { api, requests } = apiClient();
  await api.createPost("token", 12, { content: "A moment", createdAt: "2026-12-07T12:00:00Z" }, [], "https://example.com", false, "sunny", [4], pin);
  const request = requests[0];
  assert.equal(request.url, "https://example.test/api/groups/12/posts/");
  assert.equal(request.headers.Authorization, "Token token");
  for (const [field, value] of Object.entries(pin)) assert.equal(request.body.get(field), String(value));
  assert.equal(request.body.get("tagIds"), "[4]");
  assert.equal(request.body.get("weather"), "sunny");
  assert.equal(request.body.get("link"), "https://example.com");
});

test("clearing a location sends both empty coordinates; older callers preserve existing locations", async () => {
  const { api, requests } = apiClient();
  await api.updatePost("token", 1, "A moment", "2026-12-07T12:00:00Z", [], [], undefined, undefined, undefined, undefined, location.emptyLocation);
  assert.equal(requests[0].body.get("location"), "");
  assert.equal(requests[0].body.get("latitude"), "");
  assert.equal(requests[0].body.get("longitude"), "");
  await api.updatePost("token", 1, "New caption", "2026-12-07T12:00:00Z");
  assert.equal(requests[1].body.has("latitude"), false);
  assert.equal(requests[1].body.has("location"), false);
});

function locationHook(nativeLocation, autoFill = true) {
  const slots = [];
  let cursor = 0;
  const effects = [];
  const sameDependencies = (a, b) => a && a.length === b.length && a.every((value, index) => Object.is(value, b[index]));
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [slots[index], (value) => { slots[index] = typeof value === "function" ? value(slots[index]) : value; }];
    },
    useRef(initial) {
      const index = cursor++;
      return slots[index] ??= { current: initial };
    },
    useCallback(callback, dependencies) {
      const index = cursor++;
      if (!sameDependencies(slots[index]?.dependencies, dependencies)) slots[index] = { callback, dependencies };
      return slots[index].callback;
    },
    useEffect(callback, dependencies) {
      const index = cursor++;
      if (!sameDependencies(slots[index]?.dependencies, dependencies)) {
        slots[index]?.cleanup?.();
        slots[index] = { dependencies };
        effects.push(() => { slots[index].cleanup = callback(); });
      }
    },
  };
  const { usePostLocation } = loadModule("src/hooks/use-post-location.ts", {
    react, "expo-location": nativeLocation, "@/lib/post-location": location,
  });
  const render = (enabled = autoFill) => {
    autoFill = enabled;
    cursor = 0;
    const result = usePostLocation(enabled);
    while (effects.length) effects.shift()();
    return result;
  };
  render();
  return render;
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

function nativeLocation(granted) {
  let permissionRequests = 0;
  return {
    Accuracy: { Balanced: 3 },
    getForegroundPermissionsAsync: async () => ({ granted }),
    requestForegroundPermissionsAsync: async () => { permissionRequests += 1; return { granted }; },
    getCurrentPositionAsync: async () => ({ coords: pin }),
    reverseGeocodeAsync: async () => [{ name: "Campus", city: "Bloomington" }],
    requests: () => permissionRequests,
  };
}

test("opening a post without location permission leaves it blank and does not prompt", async () => {
  const native = nativeLocation(false);
  const render = locationHook(native);
  await flush();
  assert.equal(render().location.location, "");
  assert.equal(render().location.latitude, null);
  assert.equal(native.requests(), 0);
});

test("existing permission autofills the current location without requesting permission again", async () => {
  const native = nativeLocation(true);
  const render = locationHook(native);
  await flush();
  assert.equal(render().location.location, "Campus, Bloomington");
  assert.equal(render().location.latitude, pin.latitude);
  assert.equal(render().isLocating, false);
  assert.equal(native.requests(), 0);
});

test("explicit current-location action requests permission and handles denial without blocking manual choice", async () => {
  const native = nativeLocation(false);
  const render = locationHook(native, false);
  await render().useCurrentLocation();
  assert.equal(native.requests(), 1);
  assert.equal(render().location.latitude, null);
  assert.ok(render().locationError.includes("choose a spot"));
  render().setLocation(pin);
  assert.equal(render().location.latitude, pin.latitude);
  assert.equal(render().locationError, null);
});

test("an in-flight current-location lookup cannot overwrite a manual pin", async () => {
  const native = nativeLocation(true);
  let resolvePosition;
  native.getCurrentPositionAsync = () => new Promise((resolve) => { resolvePosition = resolve; });
  const render = locationHook(native);
  await flush();
  const manual = { location: "Chosen spot", latitude: 0, longitude: 0 };
  render().setLocation(manual);
  resolvePosition({ coords: pin });
  await flush();
  assert.equal(JSON.stringify(render().location), JSON.stringify(manual));
  assert.equal(render().isLocating, false);
});

test("clearing a location remains cleared when the create-post modal reopens", async () => {
  const native = nativeLocation(true);
  const render = locationHook(native);
  await flush();
  render().setLocation(location.emptyLocation);
  render(false);
  render(true);
  await flush();
  assert.equal(render().location.latitude, null);
  assert.equal(render().location.location, "");
});
