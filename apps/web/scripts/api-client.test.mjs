import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { registerHooks } from "node:module";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const webRoot = path.resolve(fileURLToPath(new URL(".", import.meta.url)), "..");

async function listSourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listSourceFiles(entryPath)));
    } else if (/\.tsx?$/.test(entry.name)) {
      files.push(entryPath);
    }
  }
  return files;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      specifier.startsWith(".") &&
      context.parentURL?.startsWith("file:") &&
      context.parentURL.endsWith(".ts")
    ) {
      const target = new URL(specifier, context.parentURL);
      return { url: `${target.href}.ts`, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const { apiPaths, ApiError, createApiClient } = await import(
  "../src/lib/api/client.ts"
);

test("api-client builds the endpoint paths used by every feature", () => {
  assert.equal(apiPaths.auth.me, "/auth/me");
  assert.equal(apiPaths.auth.localBootstrap, "/auth/local-bootstrap");
  assert.equal(apiPaths.habits.initialData, "/habits/initial-data");
  assert.equal(apiPaths.habits.update("habit 1"), "/habits/habit%201");
  assert.equal(
    apiPaths.habits.saveNotes("habit-1"),
    "/habits/habit-1/notes",
  );
  assert.equal(apiPaths.habits.archive("habit 1"), "/habits/habit%201/archive");
  assert.equal(apiPaths.habits.restore("habit 1"), "/habits/habit%201/restore");
  assert.equal(
    apiPaths.planner.tasks({
      from: "2026-01-01",
      to: "2026-01-31",
    }),
    "/planner/tasks?from=2026-01-01&to=2026-01-31",
  );
  assert.equal(
    apiPaths.planner.move("task-1"),
    "/planner/tasks/task-1/move",
  );
  assert.equal(
    apiPaths.milestones.forHabit("habit-1"),
    "/milestones/habits/habit-1",
  );
  assert.equal(apiPaths.milestones.update("milestone-1"), "/milestones/milestone-1");
  assert.equal(apiPaths.settings.workGoals, "/settings/work-goals");
  assert.equal(apiPaths.settings.avatar, "/settings/avatar");
  assert.equal(apiPaths.focus.getActive, "/focus/active");
  assert.equal(
    apiPaths.focus.finish("session-1"),
    "/focus/sessions/session-1/finish",
  );
  assert.equal(
    apiPaths.analytics.overview({
      from: "2026-01-01",
      to: "2026-12-31",
    }),
    "/analytics/overview?from=2026-01-01&to=2026-12-31",
  );
});

test("createApiClient forwards the bearer token and JSON body", async () => {
  const requests = [];
  const client = createApiClient({
    baseUrl: "http://api.test/api/",
    getToken: async () => "token-123",
    fetch: async (url, init) => {
      requests.push({ url, init });
      return new Response(
        JSON.stringify({ success: true, data: { success: true } }),
        {
          status: 200,
          headers: { "content-type": "application/json" },
        },
      );
    },
  });

  assert.equal(typeof client.habits.getInitialData, "function");
  assert.equal(typeof client.habits.archive, "function");
  assert.equal(typeof client.habits.restore, "function");
  assert.equal(typeof client.focus.getActive, "function");
  assert.equal(typeof client.planner.getTasks, "function");
  assert.equal(typeof client.milestones.getForHabit, "function");
  assert.equal(typeof client.settings.getWorkGoals, "function");
  assert.equal(typeof client.analytics.getOverview, "function");
  assert.equal(typeof client.auth.localBootstrap, "function");

  const input = { habitId: "habit-1", date: "2026-11-21" };
  const result = await client.habits.toggleCompletion(input);

  assert.deepEqual(result, { success: true });
  assert.equal(requests.length, 1);
  assert.equal(
    requests[0].url,
    "http://api.test/api/habits/completions/toggle",
  );
  assert.equal(requests[0].init.method, "POST");
  assert.equal(requests[0].init.headers.authorization, "Bearer token-123");
  assert.equal(requests[0].init.headers["content-type"], "application/json");
  assert.equal(requests[0].init.body, JSON.stringify(input));
});

test("analytics API returns the flat overview shape", async () => {
  const payload = {
    habits: [],
    completions: [],
    schedules: [],
    plannerTasks: [],
    workGoals: { dailyTargetMinutes: 480, workdaysPerWeek: 5 },
  };
  let requestedUrl;
  const client = createApiClient({
    baseUrl: "http://api.test/api",
    getToken: () => "token-123",
    fetch: async (url) => {
      requestedUrl = url;
      return new Response(JSON.stringify({ success: true, data: payload }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });

  const result = await client.analytics.getOverview(
    "2026-01-01",
    "2026-12-31",
  );

  assert.equal(
    requestedUrl,
    "http://api.test/api/analytics/overview?from=2026-01-01&to=2026-12-31",
  );
  assert.deepEqual(Object.keys(result).sort(), [
    "completions",
    "habits",
    "plannerTasks",
    "schedules",
    "workGoals",
  ]);
  assert.deepEqual(result.workGoals, payload.workGoals);
});

test("createApiClient unwraps the global success envelope", async () => {
  const settings = { dailyTargetMinutes: 480, workdaysPerWeek: 5 };
  const client = createApiClient({
    baseUrl: "http://api.test/api",
    fetch: async () =>
      new Response(JSON.stringify({ success: true, data: settings }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
  });

  assert.deepEqual(await client.settings.getWorkGoals(), settings);
});

test("createApiClient returns undefined for an enveloped empty response", async () => {
  const client = createApiClient({
    baseUrl: "http://api.test/api",
    fetch: async () =>
      new Response(JSON.stringify({ success: true }), {
        status: 201,
        headers: { "content-type": "application/json" },
      }),
  });

  assert.equal(await client.auth.localBootstrap(), undefined);
});

test("web source no longer imports server actions or Prisma", async () => {
  const forbidden = [
    /@\/app\/actions\//,
    /@\/lib\/prisma/,
    /@prisma\/(?:client|adapter-pg)/,
  ];
  const offenders = [];
  for (const file of await listSourceFiles(path.join(webRoot, "src"))) {
    const source = await readFile(file, "utf8");
    if (forbidden.some((pattern) => pattern.test(source))) {
      offenders.push(path.relative(webRoot, file));
    }
  }

  assert.deepEqual(offenders, []);
});

test("auth routes bootstrap through the API instead of the removed local helper", async () => {
  for (const file of [
    "src/app/api/auth/login/route.ts",
    "src/app/api/auth/signup/route.ts",
  ]) {
    const source = await readFile(path.join(webRoot, file), "utf8");
    assert.doesNotMatch(
      source,
      /ensureLocalAuthUser/,
      `${file} still imports the removed helper`,
    );
    assert.match(source, /serverApi\.auth\.localBootstrap\(\)/);
  }
});

test("web package no longer declares Prisma dependencies", async () => {
  const packageJson = JSON.parse(
    await readFile(path.join(webRoot, "package.json"), "utf8"),
  );

  assert.equal(packageJson.dependencies["@prisma/adapter-pg"], undefined);
  assert.equal(packageJson.devDependencies["@prisma/client"], undefined);
});

test("Docker Compose gives the API service the local auth bootstrap flag", async () => {
  const compose = await readFile(
    path.join(webRoot, "..", "..", "docker-compose.yml"),
    "utf8",
  );
  const apiStart = compose.search(/^  api:\s*$/m);
  const dbStart = compose.indexOf("\n  db:", apiStart);
  assert.notEqual(apiStart, -1);
  assert.notEqual(dbStart, -1);
  const apiService = compose.slice(apiStart, dbStart);

  assert.match(apiService, /LOCAL_AUTH_BOOTSTRAP:\s*["']?1/);
});

test("createApiClient throws ApiError with the server message", async () => {
  const client = createApiClient({
    baseUrl: "http://api.test/api",
    getToken: () => "token-123",
    fetch: async () =>
      new Response(JSON.stringify({ message: "Habit not found." }), {
        status: 404,
        headers: { "content-type": "application/json" },
      }),
  });

  await assert.rejects(
    () => client.planner.deleteTask("missing"),
    (error) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, 404);
      assert.equal(error.message, "Habit not found.");
      return true;
    },
  );
});

test("settings avatar upload sends multipart FormData without forcing JSON", async () => {
  const requests = [];
  const uploaded = {
    success: true,
    avatar: { mimeType: "image/png", updatedAt: "2026-12-17T10:00:00.000Z" },
  };
  const client = createApiClient({
    baseUrl: "http://api.test/api",
    getToken: async () => "token-123",
    fetch: async (url, init) => {
      requests.push({ url, init });
      return new Response(JSON.stringify({ success: true, data: uploaded }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });
  const file = new File(
    [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
    "avatar.png",
    { type: "image/png" },
  );

  const result = await client.settings.uploadAvatar(file);

  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, "http://api.test/api/settings/avatar");
  assert.equal(requests[0].init.method, "PUT");
  assert.equal(requests[0].init.headers.authorization, "Bearer token-123");
  assert.equal(requests[0].init.headers["content-type"], undefined);
  assert.ok(requests[0].init.body instanceof FormData);
  const formFile = requests[0].init.body.get("avatar");
  assert.equal(formFile.name, "avatar.png");
  assert.equal(formFile.type, "image/png");
  assert.deepEqual(
    new Uint8Array(await formFile.arrayBuffer()),
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  );
  assert.deepEqual(result, uploaded);
});

test("settings avatar download returns raw image bytes and errors as ApiError", async () => {
  const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
  let captured;
  const client = createApiClient({
    baseUrl: "http://api.test/api",
    getToken: async () => "token-123",
    fetch: async (url, init) => {
      captured = { url, init };
      return new Response(bytes, {
        status: 200,
        headers: { "content-type": "image/png" },
      });
    },
  });

  const result = await client.settings.getAvatar();

  assert.equal(captured.url, "http://api.test/api/settings/avatar");
  assert.equal(captured.init.method, "GET");
  assert.equal(captured.init.headers.authorization, "Bearer token-123");
  assert.equal(result.mimeType, "image/png");
  assert.deepEqual(new Uint8Array(result.data), bytes);

  const missingClient = createApiClient({
    baseUrl: "http://api.test/api",
    fetch: async () =>
      new Response(JSON.stringify({ message: "Profile picture not found" }), {
        status: 404,
        headers: { "content-type": "application/json" },
      }),
  });
  await assert.rejects(
    () => missingClient.settings.getAvatar(),
    (error) =>
      error instanceof ApiError &&
      error.status === 404 &&
      error.message === "Profile picture not found",
  );
});

test("settings avatar removal calls DELETE and unwraps the result", async () => {
  let captured;
  const client = createApiClient({
    baseUrl: "http://api.test/api",
    getToken: async () => "token-123",
    fetch: async (url, init) => {
      captured = { url, init };
      return new Response(
        JSON.stringify({ success: true, data: { success: true, avatar: null } }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    },
  });

  const result = await client.settings.deleteAvatar();

  assert.equal(captured.url, "http://api.test/api/settings/avatar");
  assert.equal(captured.init.method, "DELETE");
  assert.equal(captured.init.headers.authorization, "Bearer token-123");
  assert.deepEqual(result, { success: true, avatar: null });
});
