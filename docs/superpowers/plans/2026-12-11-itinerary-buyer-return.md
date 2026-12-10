# Itinerary Buyer Return Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** An unpaid live buyer can add a requested detail or ask for a fresh, expired offer from the same private request, without losing booked constraints or risking a second payment.

**Architecture:** Use existing owner authorization, order version, state and queue. On a valid transition reset to submitted; keep the original brief, attach clarification question/answer, discard only unpaid expired terms. The independent intake queue sees returned work; no extra email, scheduler, schema, flags, user data movement or third-party calls. Existing/possibly-created checkout is never reset by this action. Do not change public aliases, other services or canonical Preview.

**Tech Stack:** Next/React form, existing Postgres worker contract, PGlite and Vitest synthetic acceptance.

- [x] Write production-shaped same-owner return and expiry regressions, and UI acceptance in current itinerary page; confirm red prior to edits.
- [x] Implement live-only authenticated transition with CAS and no existing checkout/payment; UI save/link/review and provider reconcile direction; keep report semantics and original trip intact.
- [ ] Run targeted tests, lint, TS changed-file check; compare known unchanged baseline if full suite fails; build exact candidate without promotion.
