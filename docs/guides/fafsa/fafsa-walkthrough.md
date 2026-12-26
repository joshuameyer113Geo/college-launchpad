# FAFSA Answer-Map Wizard & End-to-End Tracker

**Route:** `/guides/fafsa` (linked from Step 1 of **My Plan** and from the **Guides** tab)
**Award year:** 2026–27
**Status:** staged locally on the box under `/workspace/college-launchpad/guides/fafsa/`. Not pushed to GitHub.

## Files

| File | Purpose |
| --- | --- |
| `fafsaLogic.ts` | Pure TypeScript logic. No React, DOM, or network. Runs directly under Node with `--experimental-strip-types`. |
| `FafsaWalkthroughPage.tsx` | Mobile-first React + Tailwind page with five tabs and a bottom tab bar. |
| `fafsaLogic.test.mjs` | Node test suite (`node --experimental-strip-types --test fafsaLogic.test.mjs`). |
| `fafsa-walkthrough.md` | This document. |

## Privacy model

- The app never asks for, stores, exports, or prints a Social Security number, date of birth, StudentAid.gov password, backup code, or tax record. Students enter those only on the official government sites.
- Saved data is limited to the six wizard answers, five milestone dates, the SAI number, planned units, the dependents toggle, prep checkmarks, and an optional nickname.
- The optional nickname is scrubbed of digits and symbols, so a number sequence cannot be saved through it.
- `exportBackupJson` and `parseBackupJson` rebuild state from a fixed schema, so unknown fields (including anything sensitive someone adds by hand) are dropped. Restore rejects invalid JSON, backups from another app, and backups from a newer version.
- Progress is saved in `localStorage` under `college_launchpad_fafsa_tracker_v1`. The earlier walkthrough used `college_launchpad_fafsa_guide_v1`; that old key is left untouched.

## The five modules

1. **6-question Answer-Map Wizard** (`buildAnswerMap`)
   - Questions: 24 or older; married/veteran/dependents; housing since July 1, 2025 (`stable`, `unhoused_or_couchsurfing`, `unsafe_or_no_parent_contact`); SSN status (`has_ssn_eligible`, `no_ssn_ca_dreamer`); mailing address plan (`own`, `friend_or_relative`, `college_address`); schools.
   - Route: `FAFSA`, or `CADAA` when the student is a California resident without an SSN (banner links to dream.csac.ca.gov).
   - Dependency: `independent_auto`, `independent_homeless_provisional` (click "Yes", then "None of these apply" if no determination letter), `independent_unusual_provisional` (Unusual Circumstances "Yes"), or `dependent`.
   - Output: screen-by-screen "Click Exactly This" cards with the screen name, the option to click, why it matters, and the official URL. School cards have one-tap copy buttons for verified federal codes (FAFSA route only). **Print / Save Prep Sheet** uses `window.print()` with a print-only layout.
2. **Guided Launch & Return Tracker**
   - Deep links to the official pages, then date pickers (with a "Today" button) for: FSA ID created, FAFSA/CADAA submitted, SAI received, MyVVC checked, verification documents done.
   - Auto-saves to `localStorage`. **Download JSON Backup** and **Restore JSON Backup** move progress between phones.
3. **Automatic Follow-Up Timeline + .ics export** (`buildFollowUpTimeline`, `generateIcsCalendar`)
   - FSA ID created and not yet submitted: SSA Account Verification Check at +3 calendar days (FAFSA route only).
   - Submitted and SAI not received: Submission Summary & SAI check at +3 calendar days.
   - Submitted and MyVVC not checked: MyVVC → Self Service SaaS → Financial Aid at +10 business days.
   - MyVVC checked and documents not done: Complete Required Documents (Student Forms) at +5 calendar days.
   - Always: Cal Grant Main Deadline 2027-03-02, CA Community College Cal Grant Deadline 2027-09-02, Mid-Term SAP Check-In (planning reminder: 2.0 GPA, 67% completion, avoid dropping everything before 60% of the term), and next-year renewal.
   - Renewal rule: before 2026-10-01 the 2027–28 renewal shows on 2026-10-01. From 2026-10-01 until 2027-10-01 both the 2027–28 renewal (opened 2026-10-01) and the 2028–29 renewal (2027-10-01) show. From 2027-10-01 the 2028–29 renewal shows.
   - Status badges: Overdue (date passed), Due Soon (today through 7 days out), Upcoming, Done.
   - `.ics` file: RFC 5545, CRLF line endings, all-day `VALUE=DATE` events, `UID`, `SUMMARY`, `DESCRIPTION`, 75-octet line folding, and a `VALARM` with `TRIGGER:PT9H` (9:00 AM on the day). Completed items are left out. Opens in iPhone, Google Calendar, and Outlook with no login.
4. **SAI-to-Aid Preview** (`estimateAidFromSai`)
   - CCPG: $46/unit tuition waived, shown as savings.
   - Pell (FAFSA only, $0 on CADAA): $7,395/yr maximum at SAI 0 or below, linear phase-out from SAI 0 to 14,790, prorated by units (6 = 50%, 9 = 75%, 12+ = 100%).
   - Cal Grant B: $1,648/yr ($824/sem), or $6,000/yr ($3,000/sem) with dependent children under 18, prorated the same way.
   - SSCG: $1,298/sem at 12–14 units, $4,000/sem at 15+ units, $0 below 12. The page calls out the +$2,702/semester jump from 12 to 15 units.
   - Reference results at SAI 0 or below, no dependents: 12 units = $5,819.50/sem grant cash; 15 units = $8,521.50/sem grant cash. CCPG savings are shown separately.
   - Disclaimer: "Estimate based on published 2026–27 federal & CA rules — official award comes from VVC Financial Aid."
5. **VVC Financial Aid Office Script & Mentor Progress Export** (`buildFinancialAidScript`, `buildMentorProgressReport`)
   - Script uses the logged submission date, dependency/housing path (homeless youth determination or unusual circumstances review when under 24), mailing address plan, SAI if entered, and document status, plus the VVC contact details below. One-tap copy.
   - Mentor update: plain text plus a JSON object with route, dependency path, schools, milestones with dates, overdue items, next items, and estimated grant cash. One-tap copy or JSON download.

## Verified federal school codes

| School | Code | Verified on |
| --- | --- | --- |
| Victor Valley College | `001335` | https://www.vvc.edu/2026-2027-fafsa |
| Barstow Community College | `001119` | https://www.barstow.edu/admissions-aid/financial-aid/fafsa |
| Chaffey College | `001163` | https://www.chaffey.edu/financialaid/how-to-apply.php |
| San Bernardino Valley College | `001272` | https://www.valleycollege.edu/financial-aid/documents/worksheets/4-steps-to-fafsa-application-flyer.pdf |
| California State University, San Bernardino | `001142` | https://www.csusb.edu/financial-aid |

Only these codes can be saved. Unknown codes are dropped, and an empty list falls back to `001335`. On the CADAA route the cards tell students to search by school name and confirm any code on the CADAA site, because CADAA campus codes were not verified here.

## Official links used

- https://studentaid.gov/create-account
- https://studentaid.gov/h/apply-for-aid/fafsa
- https://studentaid.gov/help/unaccompanied-homeless
- https://studentaid.gov/help/mailing-address
- https://dream.csac.ca.gov/

**VVC Financial Aid Office:** Building 23 (Upper Campus One-Stop), (760) 245-4271 ext. 2917, financialaid@vvc.edu, Mon–Thu 8:00 AM–7:00 PM, Fri 8:00 AM–4:30 PM.

## Integration hooks for college-launchpad

- Mount `FafsaWalkthroughPage` at `/guides/fafsa`. It links back to `/plan`.
- Import logic from `./fafsaLogic`. Useful exports: `buildAnswerMap`, `buildFollowUpTimeline`, `generateIcsCalendar`, `timelineToCalendarEvents`, `estimateAidFromSai`, `buildFinancialAidScript`, `buildMentorProgressReport`, `exportBackupJson`, `parseBackupJson`, `VERIFIED_SCHOOLS`, `URLS`, `VVC_FINANCIAL_AID`.
- Tailwind classes are standard utility classes; no extra config is needed.
- Future pages (`/guides/financial-aid-script`, fee waiver guide) can reuse `buildFinancialAidScript` and the saved state from `STORAGE_KEY`.

## Tests

```bash
cd /workspace/college-launchpad/guides/fafsa
node --experimental-strip-types --test fafsaLogic.test.mjs
```

The suite covers every wizard branch, date math across weekends, timeline scheduling and statuses, ICS structure, aid math, script and mentor output, backup round-trip and rejection, and a scan for banned words.
