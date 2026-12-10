# GoEast home by travel need Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Make both distinct paid offers and free airport guides discoverable without a wizard or login.
**Architecture:** A server-rendered hero links to the existing arrival flow and an independent sample page. The hotel sample component is shared with the staff gallery.
**Tech Stack:** Next.js App Router, React, Tailwind, Vitest.
**Spec:** docs/superpowers/specs/2026-12-10-home-by-travel-need-design.md

## Constraints and review focus
- Branch off current develop, preserve the working Preview payment setup and the live production alias.
- No calls or forms for hotel purchase from the hero or sample. Arrival retains the existing page, price, event, and free sample.
- Check rendered link destinations, closed-arrival fallback, five free cities, keyboard access, and overflow at mobile widths.

## Task: Homepage selection and no-login worked sample
- [ ] Add failing behavior tests in components/__tests__/arrival-home-hero.test.tsx for the two customer questions, their destinations and prices, distinct free guide path, and fallback when arrival orders are closed.
- [ ] Observe the failure on the existing component.
- [ ] Update components/ArrivalHomeHero.tsx and the existing analytics link label. Extract hotel sample in app/china-travel-cards/hotel-decision-sample.tsx and share it from a new app/china-travel-cards/hotel/sample/page.tsx and the gallery.
- [ ] Run focused tests, lint and production build. Render desktop/mobile and click each path without creating orders.
- [ ] Push the isolated branch, deploy to Preview, verify the preview URL and confirm the production alias did not move.
