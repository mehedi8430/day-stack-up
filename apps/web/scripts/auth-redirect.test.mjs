import assert from "node:assert/strict";
import path from "node:path";
import { registerHooks } from "node:module";
import { pathToFileURL, fileURLToPath } from "node:url";
import { test } from "node:test";

const ROOT = path.resolve(fileURLToPath(new URL(".", import.meta.url)), "..");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (!specifier.startsWith("@/")) {
      return nextResolve(specifier, context);
    }
    const target = path.join(ROOT, "src", specifier.slice(2));
    return { url: `${pathToFileURL(target).href}.ts`, shortCircuit: true };
  },
});

const {
  getAuthPagePath,
  getGoogleAuthErrorMessage,
  getGoogleCallbackUrl,
  getSafeReturnPath,
} = await import("../src/lib/auth-redirect.ts");

test("keeps local paths and their query strings", () => {
  assert.equal(
    getSafeReturnPath("/planner?date=2026-12-20&view=week"),
    "/planner?date=2026-12-20&view=week",
  );
});

test("rejects absolute and protocol relative return destinations", () => {
  for (const value of [
    "https://attacker.example",
    "//attacker.example",
    "/\\attacker.example",
  ]) {
    assert.equal(getSafeReturnPath(value), "/");
  }
});

test("uses the home page for missing or malformed destinations", () => {
  assert.equal(getSafeReturnPath(null), "/");
  assert.equal(getSafeReturnPath("planner"), "/");
});

test("builds a callback URL with the originating page and safe destination", () => {
  const callback = new URL(
    getGoogleCallbackUrl(
      "https://daystackup.vercel.app",
      "signup",
      "/calendar?from=2026-12-20",
    ),
  );

  assert.equal(callback.origin, "https://daystackup.vercel.app");
  assert.equal(callback.pathname, "/auth/callback");
  assert.equal(callback.searchParams.get("from"), "signup");
  assert.equal(callback.searchParams.get("next"), "/calendar?from=2026-12-20");
});

test("maps only the known callback error to a safe message", () => {
  assert.match(getGoogleAuthErrorMessage("google"), /try again/);
  assert.equal(getGoogleAuthErrorMessage("provider-secret"), null);
});

test("defaults an unknown origin page to login", () => {
  assert.equal(getAuthPagePath("signup"), "/signup");
  assert.equal(getAuthPagePath("other"), "/login");
});
