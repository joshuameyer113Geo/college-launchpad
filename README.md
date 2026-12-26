# College Launchpad

A zero-resource California college onboarding app for students, starting with Victor Valley College and the California Community Colleges. It walks a student who is starting from nothing through a spoken introduction, a step-by-step plan, financial aid, majors and careers, schools and commute, and dedicated guides.

## What's in this repo

| Path | What it is |
| --- | --- |
| `docs/introduction-and-checklist.md` | Markdown copy of the intro draft: 6-page spoken intro (Pages 1–6, ending in the Page 6 decision gate), the 9-step Zero-Resource California College Startup Checklist with the for-profit warning before Step 8, and the planned dedicated pages |
| `docs/source/College_Onboarding_App_-_Introduction_Draft.docx` | Original Word draft (added separately if present) |
| `docs/mobile-first-ia-spec.md` | 2-mode mobile-first information architecture and layout spec |
| `docs/guides/picking-a-major-guide.md` | Picking a Major: guide and decision framework (`/guides/picking-a-major`) |
| `docs/guides/college-decision-guide.md` | Choose Your College: in-person vs. online, with school research |
| `docs/guides/fafsa/fafsa-walkthrough.md` | FAFSA Answer-Map Wizard & End-to-End Tracker notes (`/guides/fafsa`) |
| `src/guides/fafsa/fafsaLogic.ts` | FAFSA wizard and tracker logic (pure TypeScript, client-side, no SSN/password fields) |
| `src/guides/fafsa/FafsaWalkthroughPage.tsx` | Mobile-first React + Tailwind FAFSA page |
| `src/guides/fafsa/fafsaLogic.test.mjs` | Node test suite for the FAFSA logic |
| `harness/` | Vendored copy of [joshuameyer113Geo/q-agent-harness](https://github.com/joshuameyer113Geo/q-agent-harness) |
| `AGENTS.md` | Working rules for agents in this repo |

## App code status

The first working College Launchpad build (multi-student profiles, Major & Career Explorer, School & Pathway Matcher, Financial Aid & Living Budget Calculator, Commute Planner, Enrollment Checklist) was built by a Cursor cloud agent on branch `cursor/college-launchpad-0e6f`. That source was not reachable from Cursor Origin when this repo was created, so it is **not yet included here**. It should be added in a follow-up commit once the source can be read.

## Layout (summary)

- **Mode 1:** full-screen spoken intro, Pages 1–6, read-aloud toggle, numeric pills, Page 6 decision gate leading to My Plan or Money.
- **Mode 2:** 4-tab bottom bar — **My Plan**, **Money**, **Explore** (Careers & Pay | Schools & Commute), **Guides** — with multi-student profiles in a top-right profile switcher pill. The 4-phase enrollment checklist is merged into the 9-step checklist, with the pinned amber for-profit warning between Steps 7 and 8.
- Dedicated routes: `/guides/fafsa`, `/guides/financial-aid-script`, `/guides/fee-waivers`.

See `docs/mobile-first-ia-spec.md` for details.

## Run the FAFSA tests

```bash
cd src/guides/fafsa
node --experimental-strip-types --test fafsaLogic.test.mjs
```

## Privacy

The app never asks for, stores, or exports a Social Security number, date of birth, StudentAid.gov password, backup code, or tax record. Students enter those only on official government sites.
