# College Launchpad — 2-Mode Mobile-First Information Architecture & Layout Spec

**Status:** Design spec for the mobile-first organization of College Launchpad.
**Audience:** A California student starting from zero resources (no savings, possibly unhoused, possibly no car), anchored in Victorville / Hesperia and Victor Valley College (VVC).
**Goal:** Tie the 6-page spoken onboarding intro, the Page 6 decision gate, the 9-step Zero-Resource Checklist (with its future step pages), and the interactive calculators together without overwhelming a first-time student.

---

## Design principles

1. **One thing per screen.** Each screen has one job and one primary action.
2. **Plain language, large tap targets.** Minimum 44 px touch targets, body text 16 px or larger, high contrast.
3. **Phone first.** Designed for a 360–430 px wide phone screen. Wider screens center the same column (max ~720 px).
4. **Never lose progress.** Everything the student enters is saved on the device (`localStorage`) per student profile, with JSON export/import.
5. **No sensitive data.** The app never asks for or stores an SSN, date of birth, passwords, or tax records. Official steps link out to `studentaid.gov`, `dream.csac.ca.gov`, and college portals.
6. **Always a way back.** Every guide and step page has a back control that returns to where the student came from.

---

## Two modes

The app has exactly two modes:

| Mode | When it shows | What it is |
| --- | --- | --- |
| **Mode 1 — Spoken intro** | First launch for a profile, and any time the student taps "Replay intro" | Full-screen, page-by-page spoken introduction (Pages 1–6) ending in the Page 6 decision gate |
| **Mode 2 — Main app** | After the decision gate, and on every later launch | 4-tab bottom bar: **My Plan**, **Money**, **Explore**, **Guides** |

A profile that has passed the decision gate skips Mode 1 on later visits and opens straight into **My Plan**.

---

## Mode 1: Full-screen spoken intro flow

**Layout (top to bottom):**

1. **Top bar:** app name "College Launchpad" on the left; **read-aloud toggle** (speaker icon, on/off) on the right.
2. **Progress pills:** six numeric pills `1 2 3 4 5 6`. The current page is filled; finished pages are marked done; tapping a pill jumps to that page.
3. **Page body:** page title plus the spoken script text, large and readable, scrollable if needed.
4. **Bottom controls:** **Back** (hidden on Page 1) and **Next** (primary). On Page 6 the controls are replaced by the decision gate.

**Pages (script text from `docs/introduction-and-checklist.md`, Section 1):**

| Page | Title |
| --- | --- |
| 1 | You Can Start from Zero (What College Actually Is) |
| 2 | California's Four Lanes (Cost & Outcomes) |
| 3 | The Zero-Dollar Path (How You Survive in School) |
| 4 | 5-Year & 10-Year Pay Snapshots |
| 5 | Debt & Bad Credit, Straight Up |
| 6 | Decision Point |

**Read-aloud toggle:**
- Uses the browser's built-in speech synthesis. No account, no network call, no cost.
- When on, each page is read aloud as it opens; turning it off stops speech immediately.
- The setting is remembered per device.
- If speech synthesis is unavailable, the toggle is hidden and the text still works.

**Page 6 decision gate:**
- Shows: "Are you ready to change your life? Based on what we've discussed, would you like to hear the plan?"
- **Yes, show me the plan** (primary) → marks the intro complete for this profile and opens **My Plan** at Step 1.
- **I want to see the money first** (secondary) → marks the intro complete and opens **Money**.
- **Read it again** (text link) → returns to Page 1.

---

## Mode 2: 4-tab mobile bottom bar

**Top bar:** app name on the left; **profile switcher pill** on the top-right (see Multi-Student Profiles).

**Bottom bar (fixed, 4 tabs, icon + label):**

| Tab | Route | Contents |
| --- | --- | --- |
| **My Plan** | `/plan` | The merged 9-step Zero-Resource Checklist, progress, and links into step guides |
| **Money** | `/money` | 2026–27 Financial Aid & Living Budget Calculator, aid estimates, SAI-to-Aid preview |
| **Explore** | `/explore` | Two segments: **Careers & Pay** and **Schools & Commute** |
| **Guides** | `/guides` | Index of dedicated guide pages |

### My Plan

- Merges the earlier **4-phase Enrollment Checklist** (Apply → Financial Aid → Register → Start Classes) into the **9-step Zero-Resource Checklist**, so the student sees one list, not two.
- Each of the 9 steps is a card: step number, title, one-line summary, a done checkbox, and (where a guide exists) an "Open guide" link.
- Enrollment tasks from the 4 phases are attached under the step where they happen (for example, the CCCApply application sits with the school-choice step, and registration/orientation sit with the final steps), rather than shown as a separate checklist.
- **Pinned amber For-Profit Warning** sits **between Step 7 and Step 8**, exactly where the draft places it. It stays visible (amber background, warning icon) and cannot be dismissed permanently; it can be collapsed.
- Step 1 links to `/guides/fafsa`.
- Progress shows "X of 9 done" at the top.

### Money

- 2026–27 Financial Aid & Living Budget Calculator from the first build.
- Aid preview: Pell, California College Promise Grant, Cal Grant B, Student Success Completion Grant.
- Links to `/guides/fafsa` and `/guides/financial-aid-script`.

### Explore

Segmented control at the top with two segments:

- **Careers & Pay** — 2026 Major & Career Explorer (pay snapshots, job outlook). Links to `/guides/picking-a-major`.
- **Schools & Commute** — School & Pathway Matcher plus the Synced Commute Planner. Links to the college decision guide (in-person vs. online).

The selected segment is remembered per profile.

### Guides

Index list of dedicated guide pages:

| Route | Guide | Status |
| --- | --- | --- |
| `/guides/fafsa` | FAFSA Account Creation & Filing Walkthrough + Answer-Map Wizard & Tracker | Staged: `docs/guides/fafsa/`, `src/guides/fafsa/` |
| `/guides/financial-aid-script` | Financial aid office call/visit script (including unhoused independent verification) | Planned |
| `/guides/fee-waivers` | Application fee waiver & reimbursement guide | Planned |
| `/guides/picking-a-major` | Picking a Major: Guide & Decision Framework | Written: `docs/guides/picking-a-major-guide.md` |
| `/guides/choose-your-college` | Choose Your College: In-Person vs. Online | Written: `docs/guides/college-decision-guide.md` |

Planned routes show a "Coming soon" card rather than a broken link.

---

## Multi-Student Profiles

- Lives in the **top-right profile switcher pill** in Mode 2 (shows the current profile name, opens a sheet).
- The sheet lists profiles, lets the student switch, add, rename, and remove a profile, and export/import a profile as JSON.
- Starter profiles use Victorville / Hesperia defaults.
- Each profile keeps its own intro completion, checklist progress, calculator inputs, and guide progress.
- Switching profiles never mixes data between students.

---

## Navigation map

```
Launch
 ├─ profile has not passed decision gate → Mode 1 (Pages 1–6)
 │    └─ Page 6 decision gate
 │         ├─ "Yes, show me the plan"      → /plan
 │         └─ "I want to see the money first" → /money
 └─ profile passed decision gate → /plan

Mode 2 bottom bar: /plan | /money | /explore (Careers & Pay | Schools & Commute) | /guides
 /plan  Step 1 → /guides/fafsa
 /guides → /guides/fafsa, /guides/financial-aid-script, /guides/fee-waivers,
           /guides/picking-a-major, /guides/choose-your-college
 Replay intro (profile sheet) → Mode 1 Page 1
```

---

## Relationship to the first build

The first working build used six top tabs: Start, Majors, Schools, Aid & budget, Commute, Checklist. This spec reorganizes those into the two modes:

| First build tab | New location |
| --- | --- |
| Start (profiles, quick setup) | Profile switcher pill (top-right); intro moves to Mode 1 |
| Majors | Explore → Careers & Pay |
| Schools | Explore → Schools & Commute |
| Aid & budget | Money |
| Commute | Explore → Schools & Commute |
| Checklist | My Plan (merged into the 9-step checklist) |
