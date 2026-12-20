# Scope: DayStackUp web

The web app helps people track habits, plan daily tasks, focus, and understand their progress.

**Build approach:** Tracer Bullet (prove a complete working path through the app and its existing services before expanding it).
**Workflow:** Alpha (run verification after building). This is the default for web features.

## At a glance

| # | Feature | Phase | Status |
|---|---|---|---|
| 1 | Google authentication | Authentication | in-progress |

## Authentication

### 1. Google authentication · in-progress · Beta

Let new and returning users sign in with Google from the login and signup pages, while keeping email and password sign in available.
**Done when:** users can sign in or create an account with Google, return safely to the page they requested, and recover from provider or local setup errors.
- [x] Design it (spec): `/architect Google authentication`
- [ ] Build it: `/develop Google authentication`
  - [ ] Configure the provider and complete the sign in callback with the existing session and safe return path (AC-1, AC-2, AC-4, AC-7)
  - [ ] Preserve verified account linking and request identity permissions only (AC-3, AC-7)
  - [x] Handle provider errors and local bootstrap retry (AC-5, AC-6)
  - [x] Add focused tests and setup documentation (AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7)
- [ ] Verify it: `/check verify Google authentication`
- [ ] Test it: `/test Google authentication`
Spec [0001](../../specs/web/0001-google-authentication/index.md) · code in `apps/web/src/`
