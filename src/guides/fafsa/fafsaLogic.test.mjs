// Run: node --experimental-strip-types fafsaLogic.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as L from "./fafsaLogic.ts";

const base = () => ({ ...L.DEFAULT_ANSWERS, selectedSchoolCodes: ["001335"] });
const ms = (over = {}) => ({ ...L.DEFAULT_MILESTONES, ...over });

// ---------------- Wizard branches ----------------

test("default answers route to FAFSA, dependent, VVC 001335", () => {
  const map = L.buildAnswerMap(base());
  assert.equal(map.route, "FAFSA");
  assert.equal(map.dependency, "dependent");
  assert.deepEqual(map.schools.map((s) => s.code), ["001335"]);
  assert.ok(map.cards.some((c) => c.copyValue === "001335"));
  assert.ok(map.cards.some((c) => c.id === "dependency-dependent"));
});

test("24+ is independent_auto", () => {
  const map = L.buildAnswerMap({ ...base(), age24Plus: true, housingSinceJuly2025: "unhoused_or_couchsurfing" });
  assert.equal(map.dependency, "independent_auto");
  assert.ok(map.cards.some((c) => c.id === "dependency-auto"));
});

test("married/veteran/dependents is independent_auto", () => {
  const map = L.buildAnswerMap({ ...base(), autoIndependent: true });
  assert.equal(map.dependency, "independent_auto");
});

test("under-24 unhoused -> homeless provisional, Yes then None of these apply", () => {
  const map = L.buildAnswerMap({ ...base(), housingSinceJuly2025: "unhoused_or_couchsurfing" });
  assert.equal(map.dependency, "independent_homeless_provisional");
  const yes = map.cards.find((c) => c.id === "homeless-yes");
  const none = map.cards.find((c) => c.id === "homeless-determination");
  assert.ok(yes && /"Yes"/.test(yes.click));
  assert.equal(yes.screen, "Student Homelessness");
  assert.ok(none && /None of these apply/.test(none.click));
  assert.equal(none.url, "https://studentaid.gov/help/unaccompanied-homeless");
});

test("under-24 unusual circumstances -> unusual provisional, Yes", () => {
  const map = L.buildAnswerMap({ ...base(), housingSinceJuly2025: "unsafe_or_no_parent_contact" });
  assert.equal(map.dependency, "independent_unusual_provisional");
  const c = map.cards.find((x) => x.id === "unusual-yes");
  assert.ok(c && c.screen === "Student Unusual Circumstances" && /"Yes"/.test(c.click));
});

test("no-SSN CA resident routes to CADAA with dream.csac.ca.gov links", () => {
  const map = L.buildAnswerMap({ ...base(), ssnStatus: "no_ssn_ca_dreamer" });
  assert.equal(map.route, "CADAA");
  assert.ok(map.cards.some((c) => c.url === "https://dream.csac.ca.gov/"));
  assert.ok(!map.cards.some((c) => c.id === "irs-consent"));
  assert.ok(!map.cards.some((c) => c.copyValue), "CADAA cards should not offer federal code copy buttons");
});

test("mailing address plans produce matching cards", () => {
  for (const plan of ["own", "friend_or_relative", "college_address"]) {
    const map = L.buildAnswerMap({ ...base(), mailingAddressPlan: plan });
    const c = map.cards.find((x) => x.id === "mailing-address");
    assert.ok(c);
    assert.equal(c.url, "https://studentaid.gov/help/mailing-address");
  }
  const college = L.buildAnswerMap({ ...base(), mailingAddressPlan: "college_address" });
  assert.match(college.cards.find((x) => x.id === "mailing-address").click, /college address/);
});

test("school codes are verified, deduped, and fall back to VVC", () => {
  const map = L.buildAnswerMap({ ...base(), selectedSchoolCodes: ["001119", "001119", "999999", "001142"] });
  assert.deepEqual(map.schools.map((s) => s.code), ["001119", "001142"]);
  const empty = L.buildAnswerMap({ ...base(), selectedSchoolCodes: [] });
  assert.deepEqual(empty.schools.map((s) => s.code), ["001335"]);
  const expected = {
    "001335": "https://www.vvc.edu/2026-2027-fafsa",
    "001119": "https://www.barstow.edu/admissions-aid/financial-aid/fafsa",
    "001163": "https://www.chaffey.edu/financialaid/how-to-apply.php",
    "001272": "https://www.valleycollege.edu/financial-aid/documents/worksheets/4-steps-to-fafsa-application-flyer.pdf",
    "001142": "https://www.csusb.edu/financial-aid",
  };
  assert.equal(L.VERIFIED_SCHOOLS.length, 5);
  for (const s of L.VERIFIED_SCHOOLS) {
    assert.equal(s.sourceUrl, expected[s.code]);
    assert.match(s.code, /^\d{6}$/);
  }
});

test("every card URL is on the official allow-list", () => {
  const allowed = new Set(Object.values(L.URLS));
  const variants = [
    base(),
    { ...base(), age24Plus: true },
    { ...base(), housingSinceJuly2025: "unhoused_or_couchsurfing" },
    { ...base(), housingSinceJuly2025: "unsafe_or_no_parent_contact" },
    { ...base(), ssnStatus: "no_ssn_ca_dreamer" },
  ];
  for (const v of variants) {
    for (const c of L.buildAnswerMap(v).cards) assert.ok(allowed.has(c.url), c.url);
  }
});

// ---------------- Date math ----------------

test("addCalendarDays crosses months, years, and leap day", () => {
  assert.equal(L.addCalendarDays("2026-12-30", 3), "2027-01-02");
  assert.equal(L.addCalendarDays("2028-02-28", 1), "2028-02-29");
  assert.equal(L.addCalendarDays("2027-03-01", -1), "2027-02-28");
});

test("addBusinessDays skips weekends", () => {
  // 2026-12-25 is a Friday
  assert.equal(L.addBusinessDays("2026-12-25", 1), "2026-12-28");
  assert.equal(L.addBusinessDays("2026-12-25", 10), "2027-01-08");
  // Saturday start
  assert.equal(L.addBusinessDays("2026-12-26", 1), "2026-12-28");
  // Thursday + 2 = Monday
  assert.equal(L.addBusinessDays("2026-12-24", 2), "2026-12-28");
  assert.equal(L.addBusinessDays("2026-12-28", 0), "2026-12-28");
  // Monday minus 1 business day = previous Friday
  assert.equal(L.addBusinessDays("2026-12-28", -1), "2026-12-25");
});

test("isIsoDate rejects impossible dates", () => {
  assert.ok(L.isIsoDate("2027-03-02"));
  assert.ok(!L.isIsoDate("2027-02-30"));
  assert.ok(!L.isIsoDate("03/02/2027"));
  assert.ok(!L.isIsoDate(20270302));
});

// ---------------- Timeline ----------------

const find = (tl, id) => tl.find((t) => t.id === id);

test("SSA verification scheduled +3 calendar days after FSA ID, only before submission", () => {
  const tl = L.buildFollowUpTimeline(ms({ fsaIdCreated: "2026-12-25" }), base(), "2026-12-26");
  const ssa = find(tl, "ssa-verification");
  assert.ok(ssa);
  assert.equal(ssa.date, "2026-12-28");
  assert.equal(ssa.status, "due_soon"); // 2 days out
  const after = L.buildFollowUpTimeline(
    ms({ fsaIdCreated: "2026-12-25", fafsaSubmitted: "2026-12-27" }),
    base(),
    "2026-12-28",
  );
  assert.equal(find(after, "ssa-verification").status, "completed");
});

test("CADAA route does not schedule the SSA account check", () => {
  const tl = L.buildFollowUpTimeline(ms({ fsaIdCreated: "2026-12-25" }), { ...base(), ssnStatus: "no_ssn_ca_dreamer" }, "2026-12-26");
  assert.equal(find(tl, "ssa-verification"), undefined);
});

test("submission schedules SAI +3 calendar days and MyVVC +10 business days", () => {
  const tl = L.buildFollowUpTimeline(ms({ fafsaSubmitted: "2026-12-25" }), base(), "2026-12-26");
  assert.equal(find(tl, "sai-check").date, "2026-12-28");
  assert.equal(find(tl, "myvvc-check").date, "2027-01-08");
  assert.equal(find(tl, "myvvc-check").title, "Check MyVVC → Self Service SaaS → Financial Aid");
});

test("MyVVC check schedules required documents +5 calendar days", () => {
  const tl = L.buildFollowUpTimeline(
    ms({ fafsaSubmitted: "2026-12-01", saiReceived: "2026-12-03", myVvcChecked: "2026-12-15" }),
    base(),
    "2026-12-18",
  );
  const docs = find(tl, "verification-docs");
  assert.equal(docs.date, "2026-12-20");
  assert.equal(docs.status, "due_soon");
  assert.equal(find(tl, "sai-check").status, "completed");
  assert.equal(find(tl, "myvvc-check").status, "completed");
});

test("statuses: overdue, due_soon, upcoming", () => {
  const tl = L.buildFollowUpTimeline(ms({ fafsaSubmitted: "2026-12-01" }), base(), "2026-12-10");
  assert.equal(find(tl, "sai-check").status, "overdue"); // due 12-04
  assert.equal(find(tl, "myvvc-check").date, "2026-12-15");
  assert.equal(find(tl, "myvvc-check").status, "due_soon"); // 5 days out
  const tl2 = L.buildFollowUpTimeline(ms({ fafsaSubmitted: "2026-12-01" }), base(), "2026-12-12");
  assert.equal(find(tl2, "myvvc-check").date, "2026-12-15");
  assert.equal(find(tl2, "myvvc-check").status, "due_soon");
});

test("Cal Grant deadlines and renewal dates are always present", () => {
  const tl = L.buildFollowUpTimeline(ms(), base(), "2026-12-25");
  assert.equal(find(tl, "cal-grant-main").date, "2027-03-02");
  assert.equal(find(tl, "cal-grant-ccc").date, "2027-09-02");
  assert.ok(find(tl, "sap-check"));
  assert.match(find(tl, "sap-check").detail, /2\.0 GPA/);
  assert.match(find(tl, "sap-check").detail, /67%/);
  assert.match(find(tl, "sap-check").detail, /60%/);
  // today after 2026-10-01: 2027-28 renewal shown at its open date, plus 2028-29 on 2027-10-01
  assert.equal(find(tl, "renewal").date, "2026-10-01");
  assert.equal(find(tl, "renewal-next").date, "2027-10-01");

  const early = L.buildFollowUpTimeline(ms(), base(), "2026-09-15");
  assert.equal(find(early, "renewal").date, "2026-10-01");
  assert.equal(find(early, "renewal").status, "upcoming");
  assert.equal(find(early, "renewal-next"), undefined);

  const late = L.buildFollowUpTimeline(ms(), base(), "2027-10-05");
  assert.equal(find(late, "renewal-next").date, "2027-10-01");
});

test("timeline is sorted by date", () => {
  const tl = L.buildFollowUpTimeline(ms({ fsaIdCreated: "2026-12-20", fafsaSubmitted: "2026-12-25" }), base(), "2026-12-26");
  for (let i = 1; i < tl.length; i++) assert.ok(tl[i - 1].date <= tl[i].date);
});

// ---------------- ICS ----------------

test("generateIcsCalendar produces RFC 5545 all-day events with CRLF", () => {
  const tl = L.buildFollowUpTimeline(ms({ fafsaSubmitted: "2026-12-25" }), base(), "2026-12-26");
  // Submitted before Mar 2, so the main Cal Grant item is done and left out of the calendar.
  assert.equal(find(tl, "cal-grant-main").status, "completed");
  const ics = L.generateIcsCalendar(L.timelineToCalendarEvents(tl), new Date(Date.UTC(2026, 11, 26, 6, 0, 0)));
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.ok(ics.includes("VERSION:2.0\r\n"));
  assert.ok(ics.includes("DTSTART;VALUE=DATE:20270108\r\n"));
  assert.ok(ics.includes("DTEND;VALUE=DATE:20270109\r\n"));
  assert.ok(ics.includes("DTSTART;VALUE=DATE:20261228\r\n")); // SAI check
  assert.ok(ics.includes("BEGIN:VALARM\r\n"));
  assert.ok(ics.includes("TRIGGER:PT9H\r\n"));
  assert.ok(ics.includes("DTSTAMP:20261226T060000Z\r\n"));
  // no bare LF
  assert.ok(!/[^\r]\n/.test(ics));
  const events = ics.split("BEGIN:VEVENT").length - 1;
  assert.equal(events, tl.filter((t) => t.status !== "completed").length);
  assert.equal(ics.split("UID:").length - 1, events);
  // folded lines never exceed 75 octets
  for (const line of ics.split("\r\n")) assert.ok(Buffer.byteLength(line, "utf8") <= 75, line);
});

test("ICS escapes commas, semicolons and newlines, and skips invalid dates", () => {
  const ics = L.generateIcsCalendar([
    { title: "Call VVC; ask, confirm", date: "2027-01-08", description: "Line 1\nLine 2" },
    { title: "bad", date: "not-a-date" },
  ]);
  assert.ok(ics.includes("SUMMARY:Call VVC\\; ask\\, confirm"));
  assert.ok(ics.includes("DESCRIPTION:Line 1\\nLine 2"));
  assert.equal(ics.split("BEGIN:VEVENT").length - 1, 1);
});

// ---------------- Aid estimator ----------------

const line = (est, id) => est.breakdown.find((b) => b.id === id);

test("SAI <= 0 at 12 units: cash $5,819.50/sem", () => {
  const est = L.estimateAidFromSai({ sai: 0, units: 12, hasDependentsUnder18: false, route: "FAFSA" });
  assert.equal(line(est, "pell").perSemester, 3697.5);
  assert.equal(line(est, "cal_grant_b").perSemester, 824);
  assert.equal(line(est, "sscg").perSemester, 1298);
  assert.equal(line(est, "ccpg").perSemester, 552);
  assert.equal(est.cashPerSemester, 5819.5);
  assert.equal(est.cashAnnual, 11639);
  assert.equal(est.totalValuePerSemester, 6371.5);
  const neg = L.estimateAidFromSai({ sai: -1500, units: 12, hasDependentsUnder18: false, route: "FAFSA" });
  assert.equal(neg.cashPerSemester, 5819.5);
});

test("SAI <= 0 at 15 units: cash $8,521.50/sem, +$2,702 jump", () => {
  const est = L.estimateAidFromSai({ sai: -1500, units: 15, hasDependentsUnder18: false, route: "FAFSA" });
  assert.equal(line(est, "sscg").perSemester, 4000);
  assert.equal(est.cashPerSemester, 8521.5);
  assert.equal(est.sscgJump12to15, 2702);
  const twelve = L.estimateAidFromSai({ sai: -1500, units: 12, hasDependentsUnder18: false, route: "FAFSA" });
  assert.equal(Math.round((est.cashPerSemester - twelve.cashPerSemester) * 100) / 100, 2702);
});

test("dependents under 18: Cal Grant B $3,000/sem at 12+ units", () => {
  const est = L.estimateAidFromSai({ sai: 0, units: 12, hasDependentsUnder18: true, route: "FAFSA" });
  assert.equal(line(est, "cal_grant_b").perSemester, 3000);
  assert.equal(line(est, "cal_grant_b").annual, 6000);
  assert.equal(est.cashPerSemester, 3697.5 + 3000 + 1298);
});

test("part-time proration: 6 units 50%, 9 units 75%, no SSCG below 12", () => {
  const six = L.estimateAidFromSai({ sai: 0, units: 6, hasDependentsUnder18: false, route: "FAFSA" });
  assert.equal(line(six, "pell").annual, 3697.5);
  assert.equal(line(six, "cal_grant_b").perSemester, 412);
  assert.equal(line(six, "sscg").perSemester, 0);
  assert.equal(line(six, "ccpg").perSemester, 276);
  const nine = L.estimateAidFromSai({ sai: 0, units: 9, hasDependentsUnder18: false, route: "FAFSA" });
  assert.equal(line(nine, "pell").annual, 5546.25);
  assert.equal(line(nine, "cal_grant_b").perSemester, 618);
  assert.equal(line(nine, "sscg").perSemester, 0);
});

test("CADAA: $0 Pell, full CA grants", () => {
  const est = L.estimateAidFromSai({ sai: 0, units: 12, hasDependentsUnder18: false, route: "CADAA" });
  assert.equal(line(est, "pell").perSemester, 0);
  assert.equal(line(est, "cal_grant_b").perSemester, 824);
  assert.equal(line(est, "sscg").perSemester, 1298);
  assert.equal(line(est, "ccpg").perSemester, 552);
  assert.equal(est.cashPerSemester, 2122);
});

test("Pell phases out linearly between SAI 0 and 14,790", () => {
  const mid = L.estimateAidFromSai({ sai: 7395, units: 12, hasDependentsUnder18: false, route: "FAFSA" });
  assert.equal(line(mid, "pell").annual, 3697.5);
  const top = L.estimateAidFromSai({ sai: 14790, units: 12, hasDependentsUnder18: false, route: "FAFSA" });
  assert.equal(line(top, "pell").annual, 0);
  const over = L.estimateAidFromSai({ sai: 30000, units: 15, hasDependentsUnder18: false, route: "FAFSA" });
  assert.equal(line(over, "pell").annual, 0);
  const q = L.estimateAidFromSai({ sai: 3697.5, units: 6, hasDependentsUnder18: false, route: "FAFSA" });
  assert.equal(line(q, "pell").annual, Math.round(7395 * 0.75 * 0.5 * 100) / 100);
});

test("aid disclaimer text", () => {
  const est = L.estimateAidFromSai({ sai: 0, units: 12, hasDependentsUnder18: false, route: "FAFSA" });
  assert.equal(
    est.disclaimer,
    "Estimate based on published 2026–27 federal & CA rules — official award comes from VVC Financial Aid.",
  );
});

// ---------------- Script & mentor report ----------------

const PII_KEYS = /(^|_)(ssn|social|dob|birth|password|passwd|backup_?code|tax|agi)(_|$)/i;

function collectKeys(obj, out = []) {
  if (Array.isArray(obj)) obj.forEach((v) => collectKeys(v, out));
  else if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) {
      out.push(k);
      collectKeys(v, out);
    }
  }
  return out;
}

test("financial aid script is personalized with dates, status, and VVC contacts", () => {
  const answers = { ...base(), housingSinceJuly2025: "unhoused_or_couchsurfing", mailingAddressPlan: "college_address" };
  const m = ms({ fafsaSubmitted: "2026-12-10", myVvcChecked: "2026-12-22", studentFirstName: "Sam" });
  const s = L.buildFinancialAidScript(answers, m);
  assert.match(s, /Sam/);
  assert.match(s, /Dec 10, 2026/);
  assert.match(s, /Unaccompanied Homeless Youth determination/);
  assert.match(s, /college address/);
  assert.match(s, /Dec 22, 2026/);
  assert.match(s, /Building 23 \(Upper Campus One-Stop\)/);
  assert.match(s, /\(760\) 245-4271 ext\. 2917/);
  assert.match(s, /financialaid@vvc\.edu/);
  assert.match(s, /Mon–Thu 8:00 AM–7:00 PM, Fri 8:00 AM–4:30 PM/);

  const unusual = L.buildFinancialAidScript({ ...base(), housingSinceJuly2025: "unsafe_or_no_parent_contact" }, ms());
  assert.match(unusual, /Unusual Circumstances review/);
  const cadaa = L.buildFinancialAidScript({ ...base(), ssnStatus: "no_ssn_ca_dreamer" }, ms({ fafsaSubmitted: "2026-12-10" }));
  assert.match(cadaa, /California Dream Act Application/);
});

test("nickname is scrubbed of digits so numbers cannot be smuggled in", () => {
  assert.equal(L.sanitizeNickname("Sam 123-45-6789"), "Sam --");
  const m = L.normalizeMilestones({ studentFirstName: "Jo 01011990" });
  assert.ok(!/\d/.test(m.studentFirstName || ""));
});

test("mentor report shows route, dependency, milestones, overdue items, aid; no PII fields", () => {
  const answers = { ...base(), housingSinceJuly2025: "unhoused_or_couchsurfing" };
  const m = ms({ fsaIdCreated: "2026-11-20", fafsaSubmitted: "2026-12-01", saiValue: -1500 });
  const tl = L.buildFollowUpTimeline(m, answers, "2026-12-25");
  const aid = L.estimateAidFromSai({ sai: -1500, units: 12, hasDependentsUnder18: false, route: "FAFSA" });
  const rep = L.buildMentorProgressReport(answers, m, tl, aid);
  assert.match(rep.text, /Route: Free Application for Federal Student Aid/);
  assert.match(rep.text, /unaccompanied homeless youth/);
  assert.match(rep.text, /FAFSA \/ CADAA submitted: Dec 1, 2026/);
  assert.match(rep.text, /Overdue \/ stuck:/);
  assert.match(rep.text, /Check FAFSA Submission Summary & SAI \(was due Dec 4, 2026\)/);
  assert.match(rep.text, /\$5,819\.50\/semester/);
  assert.equal(rep.json.route, "FAFSA");
  assert.equal(rep.json.dependency, "independent_homeless_provisional");
  assert.ok(rep.json.overdue.length >= 1);
  for (const k of collectKeys(rep.json)) assert.ok(!PII_KEYS.test(k), "unexpected key " + k);
});

// ---------------- Backup / restore ----------------

test("backup round-trip preserves state and strips unknown fields", () => {
  const state = {
    version: 1,
    answers: { ...base(), age24Plus: true, selectedSchoolCodes: ["001335", "001163"] },
    milestones: ms({ fafsaSubmitted: "2026-12-01", saiValue: 0, plannedUnits: 15, studentFirstName: "Sam" }),
    prep: { email: true },
    updatedAt: "2026-12-25T10:00:00.000Z",
    ssn: "should-not-survive",
  };
  state.milestones.dob = "2000-01-01";
  state.milestones.password = "hunter2";
  const json = L.exportBackupJson(state);
  assert.ok(!json.includes("should-not-survive"));
  assert.ok(!json.includes("hunter2"));
  assert.ok(!json.includes("2000-01-01"));
  // Restoring a file that still carries unknown fields reports them as removed.
  const dirty = L.parseBackupJson(
    JSON.stringify({ app: "college-launchpad-fafsa-tracker", version: 1, state }),
  );
  assert.equal(dirty.ok, true);
  assert.ok(dirty.warnings.some((w) => w.includes("ssn")));
  assert.ok(dirty.warnings.some((w) => w.includes("milestones.dob")));
  assert.ok(!JSON.stringify(dirty.state).includes("hunter2"));
  const parsed = L.parseBackupJson(json);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.state.answers.age24Plus, true);
  assert.deepEqual(parsed.state.answers.selectedSchoolCodes, ["001335", "001163"]);
  assert.equal(parsed.state.milestones.fafsaSubmitted, "2026-12-01");
  assert.equal(parsed.state.milestones.plannedUnits, 15);
  assert.equal(parsed.state.milestones.studentFirstName, "Sam");
  assert.equal(parsed.state.prep.email, true);
  assert.deepEqual(parsed.warnings, []);
  for (const k of collectKeys(parsed.state)) assert.ok(!PII_KEYS.test(k), "unexpected key " + k);
});

test("restore rejects invalid JSON and foreign backups", () => {
  assert.equal(L.parseBackupJson("{not json").ok, false);
  assert.equal(L.parseBackupJson("").ok, false);
  assert.equal(L.parseBackupJson("[1,2,3]").ok, false);
  assert.equal(L.parseBackupJson(JSON.stringify({ hello: "world" })).ok, false);
  assert.equal(L.parseBackupJson(JSON.stringify({ app: "other-app", version: 1, state: {} })).ok, false);
  assert.equal(
    L.parseBackupJson(JSON.stringify({ app: "college-launchpad-fafsa-tracker", version: 99, state: {} })).ok,
    false,
  );
});

test("restore sanitizes bad values", () => {
  const raw = JSON.stringify({
    app: "college-launchpad-fafsa-tracker",
    version: 1,
    state: {
      answers: { housingSinceJuly2025: "mars", ssnStatus: "nope", selectedSchoolCodes: ["123456"] },
      milestones: { fafsaSubmitted: "2026-02-30", plannedUnits: 7, saiValue: "abc" },
    },
  });
  const p = L.parseBackupJson(raw);
  assert.equal(p.ok, true);
  assert.equal(p.state.answers.housingSinceJuly2025, "stable");
  assert.equal(p.state.answers.ssnStatus, "has_ssn_eligible");
  assert.deepEqual(p.state.answers.selectedSchoolCodes, ["001335"]);
  assert.equal(p.state.milestones.fafsaSubmitted, null);
  assert.equal(p.state.milestones.plannedUnits, 12);
  assert.equal(p.state.milestones.saiValue, null);
});

// ---------------- Banned words & privacy scan ----------------

test("source files contain no banned words", async () => {
  const fs = await import("node:fs/promises");
  const path = await import("node:path");
  const dir = path.dirname(new URL(import.meta.url).pathname);
  const banned = ["mitsu" + "bishi", "cushen" + "bury", "ill" + "egal"];
  for (const f of await fs.readdir(dir)) {
    if (!/\.(ts|tsx|md|mjs)$/.test(f)) continue;
    const text = (await fs.readFile(path.join(dir, f), "utf8")).toLowerCase();
    for (const b of banned) assert.ok(!text.includes(b), f + " contains a banned word");
  }
});
