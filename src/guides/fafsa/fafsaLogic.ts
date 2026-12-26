/**
 * College Launchpad — FAFSA Answer-Map Wizard & End-to-End Tracker logic.
 *
 * Pure TypeScript. No React, no DOM, no network. Safe to unit-test directly with
 * Node (node --experimental-strip-types) or after compiling to JS.
 *
 * Privacy model: nothing in this module asks for, stores, exports, or prints a
 * Social Security number, date of birth, StudentAid.gov password, backup code,
 * or tax record. The only optional personal text is a nickname the student may
 * choose to type, and it is scrubbed if it looks like a number sequence.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type HousingSinceJuly2025 =
  | "stable"
  | "unhoused_or_couchsurfing"
  | "unsafe_or_no_parent_contact";

export type SsnStatus = "has_ssn_eligible" | "no_ssn_ca_dreamer";

export type MailingAddressPlan = "own" | "friend_or_relative" | "college_address";

export type AidRoute = "FAFSA" | "CADAA";

export type DependencyClassification =
  | "independent_auto"
  | "independent_homeless_provisional"
  | "independent_unusual_provisional"
  | "dependent";

export type PlannedUnits = 6 | 9 | 12 | 15;

export interface FafsaWizardAnswers {
  /** Will the student be 24 or older by Jan 1 of the award year? */
  age24Plus: boolean;
  /** Married, veteran/active duty, or has dependents they support? */
  autoIndependent: boolean;
  housingSinceJuly2025: HousingSinceJuly2025;
  ssnStatus: SsnStatus;
  mailingAddressPlan: MailingAddressPlan;
  /** Verified federal school codes. Defaults to Victor Valley College. */
  selectedSchoolCodes: string[];
}

export interface FafsaMilestones {
  fsaIdCreated: string | null;
  fafsaSubmitted: string | null;
  saiReceived: string | null;
  myVvcChecked: string | null;
  verificationDocsDone: string | null;
  saiValue: number | null;
  plannedUnits: PlannedUnits;
  hasDependentsUnder18: boolean;
  /** Optional nickname only. Never a legal name requirement. */
  studentFirstName?: string;
}

export type MilestoneDateKey =
  | "fsaIdCreated"
  | "fafsaSubmitted"
  | "saiReceived"
  | "myVvcChecked"
  | "verificationDocsDone";

export interface VerifiedSchool {
  name: string;
  code: string;
  city: string;
  sourceUrl: string;
}

export interface ClickCard {
  id: string;
  screen: string;
  click: string;
  why: string;
  url: string;
  copyValue?: string;
  copyLabel?: string;
}

export interface AnswerMap {
  route: AidRoute;
  routeLabel: string;
  dependency: DependencyClassification;
  dependencyLabel: string;
  schools: VerifiedSchool[];
  cards: ClickCard[];
  notes: string[];
}

export type TimelineStatus = "overdue" | "due_soon" | "upcoming" | "completed";

export interface TimelineItem {
  id: string;
  title: string;
  date: string;
  status: TimelineStatus;
  detail: string;
  url?: string;
  completedOn?: string | null;
}

export interface CalendarEvent {
  uid?: string;
  title: string;
  date: string;
  description?: string;
  url?: string;
}

export interface AidEstimateInput {
  sai: number;
  units: PlannedUnits;
  hasDependentsUnder18: boolean;
  route: AidRoute;
}

export interface AidBreakdownLine {
  id: "ccpg" | "pell" | "cal_grant_b" | "sscg";
  label: string;
  perSemester: number;
  annual: number;
  kind: "tuition_waiver" | "cash_grant";
  note: string;
}

export interface AidEstimate {
  route: AidRoute;
  sai: number;
  units: PlannedUnits;
  enrollmentIntensity: number;
  breakdown: AidBreakdownLine[];
  /** Cash grants only (Pell + Cal Grant B + SSCG). */
  cashPerSemester: number;
  cashAnnual: number;
  /** CCPG tuition waived, shown as savings. */
  tuitionSavingsPerSemester: number;
  tuitionSavingsAnnual: number;
  /** Cash grants + tuition savings. */
  totalValuePerSemester: number;
  totalValueAnnual: number;
  sscgJump12to15: number;
  disclaimer: string;
}

export interface FafsaTrackerState {
  version: 1;
  answers: FafsaWizardAnswers;
  milestones: FafsaMilestones;
  prep: Record<string, boolean>;
  updatedAt: string | null;
}

export type BackupParseResult =
  | { ok: true; state: FafsaTrackerState; warnings: string[] }
  | { ok: false; error: string };

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const BACKUP_VERSION = 1 as const;
export const BACKUP_APP_ID = "college-launchpad-fafsa-tracker";
export const STORAGE_KEY = "college_launchpad_fafsa_tracker_v1";

export const URLS = {
  createAccount: "https://studentaid.gov/create-account",
  fafsa: "https://studentaid.gov/h/apply-for-aid/fafsa",
  unaccompaniedHomeless: "https://studentaid.gov/help/unaccompanied-homeless",
  mailingAddress: "https://studentaid.gov/help/mailing-address",
  cadaa: "https://dream.csac.ca.gov/",
} as const;

export const VVC_FINANCIAL_AID = {
  office: "VVC Financial Aid Office",
  building: "Building 23 (Upper Campus One-Stop)",
  phone: "(760) 245-4271 ext. 2917",
  email: "financialaid@vvc.edu",
  hours: "Mon–Thu 8:00 AM–7:00 PM, Fri 8:00 AM–4:30 PM",
} as const;

export const VVC_SCHOOL_CODE = "001335";

/** Every code below was checked against the college's own .edu page. */
export const VERIFIED_SCHOOLS: VerifiedSchool[] = [
  {
    name: "Victor Valley College",
    code: "001335",
    city: "Victorville",
    sourceUrl: "https://www.vvc.edu/2026-2027-fafsa",
  },
  {
    name: "Barstow Community College",
    code: "001119",
    city: "Barstow",
    sourceUrl: "https://www.barstow.edu/admissions-aid/financial-aid/fafsa",
  },
  {
    name: "Chaffey College",
    code: "001163",
    city: "Rancho Cucamonga",
    sourceUrl: "https://www.chaffey.edu/financialaid/how-to-apply.php",
  },
  {
    name: "San Bernardino Valley College",
    code: "001272",
    city: "San Bernardino",
    sourceUrl:
      "https://www.valleycollege.edu/financial-aid/documents/worksheets/4-steps-to-fafsa-application-flyer.pdf",
  },
  {
    name: "California State University, San Bernardino",
    code: "001142",
    city: "San Bernardino",
    sourceUrl: "https://www.csusb.edu/financial-aid",
  },
];

export const CA_DEADLINES = {
  calGrantMain: "2027-03-02",
  calGrantCommunityCollege: "2027-09-02",
  renewal2728Opens: "2026-10-01",
  renewal2829Opens: "2027-10-01",
} as const;

export const AID_RULES_2026_27 = {
  ccpgPerUnit: 46,
  pellMaxAnnual: 7395,
  pellPhaseOutSai: 14790,
  calGrantBAnnual: 1648,
  calGrantBWithDependentsAnnual: 6000,
  sscg12to14PerSemester: 1298,
  sscg15PlusPerSemester: 4000,
} as const;

export const AID_DISCLAIMER =
  "Estimate based on published 2026–27 federal & CA rules — official award comes from VVC Financial Aid.";

export const DEFAULT_ANSWERS: FafsaWizardAnswers = {
  age24Plus: false,
  autoIndependent: false,
  housingSinceJuly2025: "stable",
  ssnStatus: "has_ssn_eligible",
  mailingAddressPlan: "own",
  selectedSchoolCodes: [VVC_SCHOOL_CODE],
};

export const DEFAULT_MILESTONES: FafsaMilestones = {
  fsaIdCreated: null,
  fafsaSubmitted: null,
  saiReceived: null,
  myVvcChecked: null,
  verificationDocsDone: null,
  saiValue: null,
  plannedUnits: 12,
  hasDependentsUnder18: false,
};

export const MILESTONE_DATE_KEYS: MilestoneDateKey[] = [
  "fsaIdCreated",
  "fafsaSubmitted",
  "saiReceived",
  "myVvcChecked",
  "verificationDocsDone",
];

export const MILESTONE_LABELS: Record<MilestoneDateKey, string> = {
  fsaIdCreated: "StudentAid.gov account (FSA ID) created",
  fafsaSubmitted: "FAFSA / CADAA submitted",
  saiReceived: "Submission Summary & SAI received",
  myVvcChecked: "MyVVC Financial Aid checked",
  verificationDocsDone: "Verification / required documents done",
};

const HOUSING_VALUES: HousingSinceJuly2025[] = [
  "stable",
  "unhoused_or_couchsurfing",
  "unsafe_or_no_parent_contact",
];
const SSN_VALUES: SsnStatus[] = ["has_ssn_eligible", "no_ssn_ca_dreamer"];
const ADDRESS_VALUES: MailingAddressPlan[] = ["own", "friend_or_relative", "college_address"];
const UNIT_VALUES: PlannedUnits[] = [6, 9, 12, 15];
const PREP_IDS = ["email", "ssn", "twofa", "address"];

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function formatMoney(n: number): string {
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(n);
  const [whole, cents] = abs.toFixed(2).split(".");
  const withCommas = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return sign + "$" + withCommas + (cents === "00" ? "" : "." + cents);
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const m = ISO_DATE_RE.exec(value);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return (
    dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d
  );
}

function utcMs(iso: string): number {
  const m = ISO_DATE_RE.exec(iso);
  if (!m) throw new Error("Invalid date: " + iso);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function fromUtcMs(ms: number): string {
  const dt = new Date(ms);
  const y = String(dt.getUTCFullYear()).padStart(4, "0");
  const mo = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return y + "-" + mo + "-" + d;
}

const DAY_MS = 86400000;

/** Add calendar days to a YYYY-MM-DD date using UTC math (no time-zone drift). */
export function addCalendarDays(isoDate: string, days: number): string {
  return fromUtcMs(utcMs(isoDate) + Math.trunc(days) * DAY_MS);
}

/** Add business days (Mon–Fri), skipping weekends. Negative values go backward. */
export function addBusinessDays(isoDate: string, businessDays: number): string {
  let remaining = Math.trunc(businessDays);
  let current = isoDate;
  utcMs(current);
  const step = remaining < 0 ? -1 : 1;
  while (remaining !== 0) {
    current = addCalendarDays(current, step);
    const dow = new Date(utcMs(current)).getUTCDay();
    if (dow !== 0 && dow !== 6) remaining -= step;
  }
  return current;
}

/** Whole calendar days from a to b (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((utcMs(b) - utcMs(a)) / DAY_MS);
}

export function formatIsoForHumans(iso: string): string {
  if (!isIsoDate(iso)) return iso;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const m = ISO_DATE_RE.exec(iso)!;
  return months[Number(m[2]) - 1] + " " + Number(m[3]) + ", " + m[1];
}

/**
 * Scrub an optional nickname: keep letters, spaces, apostrophes, hyphens and
 * periods; drop digits and anything else; cap length. Returns undefined if empty.
 */
export function sanitizeNickname(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const cleaned = value
    .replace(/[^\p{L} .'\-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 30);
  return cleaned.length ? cleaned : undefined;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

// ---------------------------------------------------------------------------
// Normalization (also used by backup restore)
// ---------------------------------------------------------------------------

export function normalizeSchoolCodes(codes: unknown): string[] {
  const verified = new Set(VERIFIED_SCHOOLS.map((s) => s.code));
  const out: string[] = [];
  if (Array.isArray(codes)) {
    for (const c of codes) {
      const code = typeof c === "string" ? c.trim() : "";
      if (verified.has(code) && !out.includes(code)) out.push(code);
    }
  }
  return out.length ? out : [VVC_SCHOOL_CODE];
}

export function normalizeAnswers(raw: unknown): FafsaWizardAnswers {
  const r = isRecord(raw) ? raw : {};
  return {
    age24Plus: r.age24Plus === true,
    autoIndependent: r.autoIndependent === true,
    housingSinceJuly2025: HOUSING_VALUES.includes(r.housingSinceJuly2025 as HousingSinceJuly2025)
      ? (r.housingSinceJuly2025 as HousingSinceJuly2025)
      : "stable",
    ssnStatus: SSN_VALUES.includes(r.ssnStatus as SsnStatus)
      ? (r.ssnStatus as SsnStatus)
      : "has_ssn_eligible",
    mailingAddressPlan: ADDRESS_VALUES.includes(r.mailingAddressPlan as MailingAddressPlan)
      ? (r.mailingAddressPlan as MailingAddressPlan)
      : "own",
    selectedSchoolCodes: normalizeSchoolCodes(r.selectedSchoolCodes),
  };
}

export function normalizeMilestones(raw: unknown): FafsaMilestones {
  const r = isRecord(raw) ? raw : {};
  const date = (k: MilestoneDateKey): string | null => (isIsoDate(r[k]) ? (r[k] as string) : null);
  const sai =
    typeof r.saiValue === "number" && Number.isFinite(r.saiValue)
      ? Math.max(-1500, Math.min(999999, Math.round(r.saiValue)))
      : null;
  const units = UNIT_VALUES.includes(r.plannedUnits as PlannedUnits)
    ? (r.plannedUnits as PlannedUnits)
    : 12;
  const out: FafsaMilestones = {
    fsaIdCreated: date("fsaIdCreated"),
    fafsaSubmitted: date("fafsaSubmitted"),
    saiReceived: date("saiReceived"),
    myVvcChecked: date("myVvcChecked"),
    verificationDocsDone: date("verificationDocsDone"),
    saiValue: sai,
    plannedUnits: units,
    hasDependentsUnder18: r.hasDependentsUnder18 === true,
  };
  const nick = sanitizeNickname(r.studentFirstName);
  if (nick) out.studentFirstName = nick;
  return out;
}

function normalizePrep(raw: unknown): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  if (isRecord(raw)) {
    for (const id of PREP_IDS) if (raw[id] === true) out[id] = true;
  }
  return out;
}

export function defaultState(): FafsaTrackerState {
  return {
    version: BACKUP_VERSION,
    answers: { ...DEFAULT_ANSWERS, selectedSchoolCodes: [...DEFAULT_ANSWERS.selectedSchoolCodes] },
    milestones: { ...DEFAULT_MILESTONES },
    prep: {},
    updatedAt: null,
  };
}

export function normalizeState(raw: unknown): FafsaTrackerState {
  const r = isRecord(raw) ? raw : {};
  return {
    version: BACKUP_VERSION,
    answers: normalizeAnswers(r.answers),
    milestones: normalizeMilestones(r.milestones),
    prep: normalizePrep(r.prep),
    updatedAt: typeof r.updatedAt === "string" && r.updatedAt.length <= 40 ? r.updatedAt : null,
  };
}

// ---------------------------------------------------------------------------
// 1. Answer map
// ---------------------------------------------------------------------------

export function classifyDependency(answers: FafsaWizardAnswers): DependencyClassification {
  if (answers.age24Plus || answers.autoIndependent) return "independent_auto";
  if (answers.housingSinceJuly2025 === "unhoused_or_couchsurfing") {
    return "independent_homeless_provisional";
  }
  if (answers.housingSinceJuly2025 === "unsafe_or_no_parent_contact") {
    return "independent_unusual_provisional";
  }
  return "dependent";
}

export const DEPENDENCY_LABELS: Record<DependencyClassification, string> = {
  independent_auto: "Independent (24+, married, veteran, or supporting dependents)",
  independent_homeless_provisional:
    "Provisionally independent — unaccompanied homeless youth (college confirms)",
  independent_unusual_provisional:
    "Provisionally independent — unusual circumstances (college reviews)",
  dependent: "Dependent (parent information needed)",
};

export function schoolsForCodes(codes: string[]): VerifiedSchool[] {
  const wanted = normalizeSchoolCodes(codes);
  return wanted
    .map((c) => VERIFIED_SCHOOLS.find((s) => s.code === c))
    .filter((s): s is VerifiedSchool => Boolean(s));
}

export function buildAnswerMap(input: FafsaWizardAnswers): AnswerMap {
  const answers = normalizeAnswers(input);
  const route: AidRoute = answers.ssnStatus === "no_ssn_ca_dreamer" ? "CADAA" : "FAFSA";
  const dependency = classifyDependency(answers);
  const schools = schoolsForCodes(answers.selectedSchoolCodes);
  const cards: ClickCard[] = [];
  const notes: string[] = [];
  const formName = route === "CADAA" ? "California Dream Act Application (CADAA)" : "FAFSA";
  const formUrl = route === "CADAA" ? URLS.cadaa : URLS.fafsa;

  // Before you start
  cards.push({
    id: "prep-email",
    screen: "Before You Start",
    click: "Use a personal email you will keep for years (not a school or work email).",
    why: "Account codes and aid notices go to this email.",
    url: route === "CADAA" ? URLS.cadaa : URLS.createAccount,
  });

  if (route === "FAFSA") {
    cards.push({
      id: "account-create",
      screen: "Create a StudentAid.gov Account (FSA ID)",
      click:
        "Open studentaid.gov/create-account. Enter your legal name exactly as printed on your Social Security card, then set up your login and 2-step verification.",
      why: "You need this account to sign and submit the FAFSA.",
      url: URLS.createAccount,
    });
    cards.push({
      id: "account-backup",
      screen: "Account Setup — Backup Code",
      click: "Save the backup code StudentAid.gov shows you somewhere safe that only you control.",
      why: "It gets you back in if you lose your phone. Keep it private — never type it into this app.",
      url: URLS.createAccount,
    });
    cards.push({
      id: "account-ssa",
      screen: "Account Setup — Verification Wait",
      click: "Wait 1–3 days for the Social Security Administration to verify your account, then log back in.",
      why: "You usually cannot sign the FAFSA until the account is verified.",
      url: URLS.createAccount,
    });
  } else {
    cards.push({
      id: "cadaa-start",
      screen: "California Dream Act Application",
      click:
        "Open dream.csac.ca.gov and start the California Dream Act Application for 2026–27 instead of the FAFSA.",
      why: "California students without a Social Security number can still get state aid such as the CCPG fee waiver and Cal Grant through the CADAA.",
      url: URLS.cadaa,
    });
    notes.push(
      "No Social Security number: you are routed to the California Dream Act Application. Federal Pell Grant is not available through the CADAA, but California grants are.",
    );
  }

  // Mailing address
  const addressClick: Record<MailingAddressPlan, string> = {
    own: "Enter your own mailing address.",
    friend_or_relative:
      "Enter a trusted friend or relative's mailing address (ask their permission first).",
    college_address:
      "Ask the VVC Financial Aid Office for permission and instructions to use the college address, then enter the address they give you.",
  };
  cards.push({
    id: "mailing-address",
    screen: "Mailing Address",
    click: addressClick[answers.mailingAddressPlan],
    why: "You do not need a permanent home. Use any address where you can reliably get mail.",
    url: URLS.mailingAddress,
  });

  cards.push({
    id: "start-form",
    screen: "Start the 2026–27 " + (route === "CADAA" ? "CADAA" : "FAFSA"),
    click: "Open the 2026–27 " + formName + " and choose to start a new form.",
    why: "Aid for the 2026–27 school year comes from this form.",
    url: formUrl,
  });

  if (route === "FAFSA") {
    cards.push({
      id: "irs-consent",
      screen: "Student Consent to IRS Direct Data Exchange",
      click: "Click \"Approve\" / give consent to transfer your federal tax information.",
      why: "Consent is required even if you earned $0 or did not file a tax return. Without it you cannot get federal aid.",
      url: URLS.fafsa,
    });
  }

  // Dependency screens
  switch (dependency) {
    case "independent_auto":
      cards.push({
        id: "dependency-auto",
        screen: "Student Dependency Status",
        click: answers.age24Plus
          ? "Answer the age question showing you are (or will be) 24 or older. The form treats you as independent."
          : "Answer \"Yes\" to the question that matches you: married, veteran or active-duty service member, or having dependents you support.",
        why: "Independent students do not provide parent information.",
        url: formUrl,
      });
      break;
    case "independent_homeless_provisional":
      cards.push({
        id: "homeless-yes",
        screen: "Student Homelessness",
        click: "Click \"Yes\".",
        why: "Living in a car, shelter, motel, or couch-surfing without a parent or guardian's care can count as homeless.",
        url: URLS.unaccompaniedHomeless,
      });
      cards.push({
        id: "homeless-determination",
        screen: "Student Homelessness — Who Determined This",
        click:
          "If a school homeless liaison, shelter, or outreach program gave you a determination, select that option. If no one has, click \"None of these apply\".",
        why: "Choosing \"None of these apply\" still lets you submit without parent information as provisionally independent.",
        url: URLS.unaccompaniedHomeless,
      });
      cards.push({
        id: "homeless-followup",
        screen: "After You Submit — College Review",
        click:
          "Contact the VVC Financial Aid Office (Building 23) and ask for an unaccompanied homeless youth determination.",
        why: "The college confirms your status, often with a short interview or written statement.",
        url: URLS.unaccompaniedHomeless,
      });
      break;
    case "independent_unusual_provisional":
      cards.push({
        id: "unusual-yes",
        screen: "Student Unusual Circumstances",
        click: "Click \"Yes\".",
        why: "If you cannot safely contact your parents or it would be harmful, you can submit without parent information.",
        url: formUrl,
      });
      cards.push({
        id: "unusual-followup",
        screen: "After You Submit — College Review",
        click:
          "Contact the VVC Financial Aid Office (Building 23) and ask for an unusual circumstances / dependency override review.",
        why: "The college decides and may ask for a short statement or documents.",
        url: formUrl,
      });
      break;
    case "dependent":
    default:
      cards.push({
        id: "dependency-dependent",
        screen: "Student Dependency Status",
        click:
          "Answer the dependency questions as they apply. As a dependent student, invite a parent as a contributor using their email.",
        why: "Dependent students need a parent's section completed before the form can be processed.",
        url: formUrl,
      });
      break;
  }

  // Schools
  for (const s of schools) {
    cards.push({
      id: "school-" + s.code,
      screen: route === "CADAA" ? "Colleges / Campuses" : "Colleges",
      click:
        route === "CADAA"
          ? "Add " + s.name + " (" + s.city + "). Search by name; if a code is requested, confirm it on the CADAA site."
          : "Search for " + s.name + " and add it using federal school code " + s.code + ".",
      why: "The college only receives your application if it is listed.",
      url: formUrl,
      copyValue: route === "CADAA" ? undefined : s.code,
      copyLabel: route === "CADAA" ? undefined : "Copy " + s.code,
    });
  }

  cards.push({
    id: "sign-submit",
    screen: "Review, Sign & Submit",
    click: "Review your answers, sign, and click \"Submit\". Save the confirmation page or email.",
    why: "Your form is not filed until it is signed and submitted.",
    url: formUrl,
  });

  cards.push({
    id: "after-submit",
    screen: "After You Submit",
    click:
      route === "CADAA"
        ? "Watch your email for your CADAA confirmation, then check MyVVC → Self Service SaaS → Financial Aid."
        : "In 1–3 days, check your email for your FAFSA Submission Summary and Student Aid Index (SAI). In about 7–10 business days, check MyVVC → Self Service SaaS → Financial Aid.",
    why: "Log each date in the tracker below so your follow-up reminders are scheduled automatically.",
    url: formUrl,
  });

  return {
    route,
    routeLabel:
      route === "CADAA"
        ? "California Dream Act Application (CADAA)"
        : "Free Application for Federal Student Aid (FAFSA)",
    dependency,
    dependencyLabel: DEPENDENCY_LABELS[dependency],
    schools,
    cards,
    notes,
  };
}

// ---------------------------------------------------------------------------
// 2. Follow-up timeline
// ---------------------------------------------------------------------------

function statusFor(date: string, todayIso: string): TimelineStatus {
  const diff = daysBetween(todayIso, date);
  if (diff < 0) return "overdue";
  if (diff <= 7) return "due_soon";
  return "upcoming";
}

export function buildFollowUpTimeline(
  milestonesInput: FafsaMilestones,
  answersInput: FafsaWizardAnswers,
  todayIso: string,
): TimelineItem[] {
  const m = normalizeMilestones(milestonesInput);
  const a = normalizeAnswers(answersInput);
  const today = isIsoDate(todayIso) ? todayIso : fromUtcMs(Date.now());
  const route: AidRoute = a.ssnStatus === "no_ssn_ca_dreamer" ? "CADAA" : "FAFSA";
  const formShort = route === "CADAA" ? "CADAA" : "FAFSA";
  const items: TimelineItem[] = [];

  const push = (
    id: string,
    title: string,
    date: string,
    detail: string,
    completedOn: string | null,
    url?: string,
  ) => {
    items.push({
      id,
      title,
      date,
      detail,
      status: completedOn ? "completed" : statusFor(date, today),
      url,
      completedOn: completedOn ?? null,
    });
  };

  if (route === "FAFSA" && m.fsaIdCreated) {
    push(
      "ssa-verification",
      "SSA Account Verification Check",
      addCalendarDays(m.fsaIdCreated, 3),
      "Log back in to StudentAid.gov and confirm your account is verified so you can sign the FAFSA.",
      m.fafsaSubmitted,
      URLS.fafsa,
    );
  }

  if (m.fafsaSubmitted) {
    push(
      "sai-check",
      route === "CADAA" ? "Check CADAA Confirmation" : "Check FAFSA Submission Summary & SAI",
      addCalendarDays(m.fafsaSubmitted, 3),
      route === "CADAA"
        ? "Check your email for the CADAA confirmation."
        : "Check your email or StudentAid.gov for your FAFSA Submission Summary and SAI, then enter the SAI in the Aid Preview.",
      m.saiReceived,
      route === "CADAA" ? URLS.cadaa : URLS.fafsa,
    );
    push(
      "myvvc-check",
      "Check MyVVC → Self Service SaaS → Financial Aid",
      addBusinessDays(m.fafsaSubmitted, 10),
      "VVC should have received your " + formShort + ". Log in to MyVVC and open Financial Aid to see your status and any required documents.",
      m.myVvcChecked,
    );
  }

  if (m.myVvcChecked) {
    push(
      "verification-docs",
      "Finish Complete Required Documents (Student Forms)",
      addCalendarDays(m.myVvcChecked, 5),
      "Complete every item listed under required documents in MyVVC so your aid is not delayed.",
      m.verificationDocsDone,
    );
  }

  push(
    "cal-grant-main",
    "Cal Grant Main Deadline",
    CA_DEADLINES.calGrantMain,
    "File your " + formShort + " and Cal Grant GPA verification by March 2, 2027 for the main Cal Grant deadline.",
    m.fafsaSubmitted && m.fafsaSubmitted <= CA_DEADLINES.calGrantMain ? m.fafsaSubmitted : null,
    route === "CADAA" ? URLS.cadaa : URLS.fafsa,
  );

  push(
    "cal-grant-ccc",
    "CA Community College Cal Grant Deadline",
    CA_DEADLINES.calGrantCommunityCollege,
    "Community college students have a second Cal Grant deadline on September 2, 2027.",
    m.fafsaSubmitted && m.fafsaSubmitted <= CA_DEADLINES.calGrantCommunityCollege ? m.fafsaSubmitted : null,
    route === "CADAA" ? URLS.cadaa : URLS.fafsa,
  );

  const sapDate = today < "2027-03-15" ? "2027-03-15" : today < "2027-10-15" ? "2027-10-15" : "2028-03-15";
  push(
    "sap-check",
    "Mid-Term SAP Check-In",
    sapDate,
    "Planning reminder (confirm your term dates with VVC). Keep a 2.0 GPA or better and complete at least 67% of the units you attempt. Avoid dropping all classes before 60% of the term has passed, which can trigger a repayment.",
    null,
  );

  if (today < CA_DEADLINES.renewal2728Opens) {
    push(
      "renewal",
      "Next-Year 2027–28 " + formShort + " Renewal",
      CA_DEADLINES.renewal2728Opens,
      "The 2027–28 application opens October 1, 2026. File early.",
      null,
      route === "CADAA" ? URLS.cadaa : URLS.fafsa,
    );
  } else if (today < CA_DEADLINES.renewal2829Opens) {
    push(
      "renewal",
      "Next-Year 2027–28 " + formShort + " Renewal",
      CA_DEADLINES.renewal2728Opens,
      "The 2027–28 application opened October 1, 2026. If you have not filed it yet, do it now.",
      null,
      route === "CADAA" ? URLS.cadaa : URLS.fafsa,
    );
    push(
      "renewal-next",
      "Following-Year 2028–29 " + formShort + " Renewal",
      CA_DEADLINES.renewal2829Opens,
      "The 2028–29 application opens October 1, 2027.",
      null,
      route === "CADAA" ? URLS.cadaa : URLS.fafsa,
    );
  } else {
    push(
      "renewal-next",
      "2028–29 " + formShort + " Renewal",
      CA_DEADLINES.renewal2829Opens,
      "The 2028–29 application opened October 1, 2027.",
      null,
      route === "CADAA" ? URLS.cadaa : URLS.fafsa,
    );
  }

  return items.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
}

// ---------------------------------------------------------------------------
// 3. ICS calendar
// ---------------------------------------------------------------------------

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  let limit = 75;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    if (bytes + size > limit) {
      parts.push(current);
      current = "";
      bytes = 0;
      limit = 74; // continuation lines start with a space
    }
    current += ch;
    bytes += size;
  }
  if (current) parts.push(current);
  return parts.join("\r\n ");
}

function icsStamp(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return (
    now.getUTCFullYear() +
    p(now.getUTCMonth() + 1) +
    p(now.getUTCDate()) +
    "T" +
    p(now.getUTCHours()) +
    p(now.getUTCMinutes()) +
    p(now.getUTCSeconds()) +
    "Z"
  );
}

function compactDate(iso: string): string {
  return iso.replace(/-/g, "");
}

/** Build a valid RFC 5545 calendar of all-day reminders with a 9:00 AM alarm. */
export function generateIcsCalendar(events: CalendarEvent[], now: Date = new Date()): string {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//College Launchpad//FAFSA Tracker//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:College Launchpad FAFSA Reminders",
  ];
  const stamp = icsStamp(now);
  events.forEach((ev, i) => {
    if (!isIsoDate(ev.date)) return;
    const uid = (ev.uid || "fafsa-" + compactDate(ev.date) + "-" + (i + 1)) + "@college-launchpad";
    const description = [ev.description || "", ev.url || ""].filter(Boolean).join("\n");
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + uid.replace(/[^A-Za-z0-9@._\-]/g, "-"),
      "DTSTAMP:" + stamp,
      "DTSTART;VALUE=DATE:" + compactDate(ev.date),
      "DTEND;VALUE=DATE:" + compactDate(addCalendarDays(ev.date, 1)),
      "SUMMARY:" + escapeIcsText(ev.title),
      "DESCRIPTION:" + escapeIcsText(description),
      "TRANSP:TRANSPARENT",
    );
    if (ev.url) lines.push("URL:" + ev.url);
    lines.push(
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:" + escapeIcsText("Reminder: " + ev.title),
      "TRIGGER:PT9H",
      "END:VALARM",
      "END:VEVENT",
    );
  });
  lines.push("END:VCALENDAR");
  return lines.map(foldIcsLine).join("\r\n") + "\r\n";
}

/** Convert timeline items into calendar events (skips completed items). */
export function timelineToCalendarEvents(timeline: TimelineItem[]): CalendarEvent[] {
  return timeline
    .filter((t) => t.status !== "completed")
    .map((t) => ({
      uid: "fafsa-" + t.id + "-" + compactDate(t.date),
      title: t.title,
      date: t.date,
      description: t.detail,
      url: t.url,
    }));
}

// ---------------------------------------------------------------------------
// 4. SAI-to-aid preview
// ---------------------------------------------------------------------------

export function enrollmentIntensity(units: PlannedUnits): number {
  if (units <= 6) return 0.5;
  if (units <= 9) return 0.75;
  return 1;
}

export function estimateAidFromSai(input: AidEstimateInput): AidEstimate {
  const route: AidRoute = input.route === "CADAA" ? "CADAA" : "FAFSA";
  const units: PlannedUnits = UNIT_VALUES.includes(input.units) ? input.units : 12;
  const sai = Number.isFinite(input.sai) ? input.sai : 0;
  const intensity = enrollmentIntensity(units);
  const R = AID_RULES_2026_27;

  // Pell
  let pellAnnual = 0;
  if (route === "FAFSA") {
    if (sai <= 0) pellAnnual = R.pellMaxAnnual;
    else if (sai < R.pellPhaseOutSai) pellAnnual = R.pellMaxAnnual * (1 - sai / R.pellPhaseOutSai);
  }
  pellAnnual = round2(pellAnnual * intensity);

  // Cal Grant B
  const calGrantBase = input.hasDependentsUnder18
    ? R.calGrantBWithDependentsAnnual
    : R.calGrantBAnnual;
  const calGrantAnnual = round2(calGrantBase * intensity);

  // SSCG (per semester)
  let sscgSem = 0;
  if (units >= 15) sscgSem = R.sscg15PlusPerSemester;
  else if (units >= 12) sscgSem = R.sscg12to14PerSemester;

  // CCPG
  const ccpgSem = round2(R.ccpgPerUnit * units);

  const pellSem = round2(pellAnnual / 2);
  const calSem = round2(calGrantAnnual / 2);

  const breakdown: AidBreakdownLine[] = [
    {
      id: "ccpg",
      label: "California College Promise Grant (tuition waiver)",
      perSemester: ccpgSem,
      annual: round2(ccpgSem * 2),
      kind: "tuition_waiver",
      note: formatMoney(R.ccpgPerUnit) + "/unit × " + units + " units waived (savings, not cash).",
    },
    {
      id: "pell",
      label: "Federal Pell Grant",
      perSemester: pellSem,
      annual: pellAnnual,
      kind: "cash_grant",
      note:
        route === "CADAA"
          ? "Not available through the CADAA."
          : sai <= 0
            ? "Maximum Pell at SAI 0 or below, adjusted for units."
            : sai >= R.pellPhaseOutSai
              ? "SAI is at or above " + R.pellPhaseOutSai.toLocaleString("en-US") + ", so Pell is $0."
              : "Pell phases out as SAI rises from 0 to " + R.pellPhaseOutSai.toLocaleString("en-US") + ".",
    },
    {
      id: "cal_grant_b",
      label: input.hasDependentsUnder18
        ? "Cal Grant B (with dependent children)"
        : "Cal Grant B (access award)",
      perSemester: calSem,
      annual: calGrantAnnual,
      kind: "cash_grant",
      note: "Cal Grant B requires meeting income/asset ceilings and GPA rules set by CSAC.",
    },
    {
      id: "sscg",
      label: "Student Success Completion Grant (SSCG)",
      perSemester: sscgSem,
      annual: sscgSem * 2,
      kind: "cash_grant",
      note:
        units >= 15
          ? "15+ units: $4,000 per semester."
          : units >= 12
            ? "12–14 units: $1,298 per semester. Going to 15 units adds $2,702 per semester."
            : "Requires 12+ units and a Cal Grant award.",
    },
  ];

  const cashPerSemester = round2(pellSem + calSem + sscgSem);
  const cashAnnual = round2(pellAnnual + calGrantAnnual + sscgSem * 2);

  return {
    route,
    sai,
    units,
    enrollmentIntensity: intensity,
    breakdown,
    cashPerSemester,
    cashAnnual,
    tuitionSavingsPerSemester: ccpgSem,
    tuitionSavingsAnnual: round2(ccpgSem * 2),
    totalValuePerSemester: round2(cashPerSemester + ccpgSem),
    totalValueAnnual: round2(cashAnnual + ccpgSem * 2),
    sscgJump12to15: R.sscg15PlusPerSemester - R.sscg12to14PerSemester,
    disclaimer: AID_DISCLAIMER,
  };
}

// ---------------------------------------------------------------------------
// 5. Financial aid office script
// ---------------------------------------------------------------------------

export function buildFinancialAidScript(
  answersInput: FafsaWizardAnswers,
  milestonesInput: FafsaMilestones,
): string {
  const a = normalizeAnswers(answersInput);
  const m = normalizeMilestones(milestonesInput);
  const map = buildAnswerMap(a);
  const nick = m.studentFirstName;
  const lines: string[] = [];

  lines.push("VVC Financial Aid Office — Call / Building 23 Visit Script");
  lines.push(
    VVC_FINANCIAL_AID.office +
      ", " +
      VVC_FINANCIAL_AID.building +
      " · " +
      VVC_FINANCIAL_AID.phone +
      " · " +
      VVC_FINANCIAL_AID.email,
  );
  lines.push("Hours: " + VVC_FINANCIAL_AID.hours);
  lines.push("");
  lines.push("Hi, my name is " + (nick ? nick : "[your name]") + ". I'm a Victor Valley College student.");

  if (m.fafsaSubmitted) {
    lines.push(
      "I submitted my " +
        (map.route === "CADAA" ? "California Dream Act Application" : "FAFSA") +
        " on " +
        formatIsoForHumans(m.fafsaSubmitted) +
        " and listed VVC (school code " +
        VVC_SCHOOL_CODE +
        ").",
    );
  } else if (m.fsaIdCreated) {
    lines.push(
      "I created my StudentAid.gov account on " +
        formatIsoForHumans(m.fsaIdCreated) +
        " and I'm getting ready to submit my " +
        (map.route === "CADAA" ? "California Dream Act Application" : "FAFSA") +
        ".",
    );
  } else {
    lines.push(
      "I'm getting ready to file my " +
        (map.route === "CADAA" ? "California Dream Act Application" : "FAFSA") +
        " for 2026–27 and want to make sure I do it right.",
    );
  }

  switch (map.dependency) {
    case "independent_homeless_provisional":
      lines.push(
        "I'm under 24 and I've been homeless or couch-surfing without a parent or guardian. I submitted as provisionally independent. Can you help me complete an Unaccompanied Homeless Youth determination?",
      );
      break;
    case "independent_unusual_provisional":
      lines.push(
        "I'm under 24 and I can't safely get my parents' information. I submitted with unusual circumstances. Can you start an Unusual Circumstances review for me?",
      );
      break;
    case "independent_auto":
      lines.push("I filed as an independent student. Can you confirm my dependency status is showing correctly?");
      break;
    default:
      lines.push("I filed as a dependent student. Is there anything else you need from me or my parent?");
      break;
  }

  if (a.mailingAddressPlan === "college_address") {
    lines.push(
      "I don't have a stable mailing address. May I use the college address for my mail, and what address should I enter?",
    );
  } else if (a.mailingAddressPlan === "friend_or_relative") {
    lines.push("I'm using a friend or relative's mailing address. Is that okay for my financial aid mail?");
  }

  if (m.saiReceived && m.saiValue !== null) {
    lines.push("My Student Aid Index is " + m.saiValue + ". What aid should I expect?");
  }

  if (m.myVvcChecked && !m.verificationDocsDone) {
    lines.push(
      "I checked MyVVC on " +
        formatIsoForHumans(m.myVvcChecked) +
        ". Can you tell me which required documents (Student Forms) are still missing, and how I upload them?",
    );
  } else if (m.verificationDocsDone) {
    lines.push(
      "I finished my required documents on " +
        formatIsoForHumans(m.verificationDocsDone) +
        ". Has my file been reviewed, and when will my aid be awarded?",
    );
  } else {
    lines.push("Do I have any required documents or verification tasks in MyVVC?");
  }

  lines.push("When should I check back, and who should I ask for next time?");
  lines.push("");
  lines.push("Thank you for your help.");
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// 6. Mentor progress report
// ---------------------------------------------------------------------------

export interface MentorProgressReport {
  text: string;
  json: Record<string, unknown>;
}

export function buildMentorProgressReport(
  answersInput: FafsaWizardAnswers,
  milestonesInput: FafsaMilestones,
  timeline: TimelineItem[],
  aidEstimate: AidEstimate | null,
): MentorProgressReport {
  const a = normalizeAnswers(answersInput);
  const m = normalizeMilestones(milestonesInput);
  const map = buildAnswerMap(a);
  const lines: string[] = [];
  const nick = m.studentFirstName;

  lines.push("College Launchpad — FAFSA Progress Update" + (nick ? " (" + nick + ")" : ""));
  lines.push("Route: " + map.routeLabel);
  lines.push("Dependency path: " + map.dependencyLabel);
  lines.push("Schools listed: " + map.schools.map((s) => s.name + " (" + s.code + ")").join(", "));
  lines.push("");
  lines.push("Milestones:");
  for (const k of MILESTONE_DATE_KEYS) {
    const d = m[k];
    lines.push("- " + MILESTONE_LABELS[k] + ": " + (d ? formatIsoForHumans(d) : "not yet"));
  }
  if (m.saiValue !== null) lines.push("- SAI entered: " + m.saiValue);

  const open = timeline.filter((t) => t.status !== "completed");
  const overdue = open.filter((t) => t.status === "overdue");
  const next = open.filter((t) => t.status !== "overdue").slice(0, 3);

  lines.push("");
  lines.push("Overdue / stuck:");
  if (overdue.length) {
    for (const t of overdue) lines.push("- " + t.title + " (was due " + formatIsoForHumans(t.date) + ")");
  } else {
    lines.push("- Nothing overdue.");
  }
  lines.push("");
  lines.push("Coming up next:");
  if (next.length) {
    for (const t of next) lines.push("- " + t.title + " — " + formatIsoForHumans(t.date));
  } else {
    lines.push("- Nothing scheduled.");
  }

  if (aidEstimate) {
    lines.push("");
    lines.push(
      "Estimated grant cash at " +
        aidEstimate.units +
        " units: " +
        formatMoney(aidEstimate.cashPerSemester) +
        "/semester (" +
        formatMoney(aidEstimate.cashAnnual) +
        "/year), plus " +
        formatMoney(aidEstimate.tuitionSavingsPerSemester) +
        "/semester CCPG tuition savings.",
    );
    lines.push(aidEstimate.disclaimer);
  }

  lines.push("");
  lines.push("This update contains no Social Security number, birth date, passwords, or tax records.");

  const json: Record<string, unknown> = {
    app: BACKUP_APP_ID,
    type: "mentor-progress",
    nickname: nick ?? null,
    route: map.route,
    dependency: map.dependency,
    schools: map.schools.map((s) => ({ name: s.name, code: s.code })),
    milestones: Object.fromEntries(MILESTONE_DATE_KEYS.map((k) => [k, m[k]])),
    saiValue: m.saiValue,
    overdue: overdue.map((t) => ({ id: t.id, title: t.title, date: t.date })),
    next: next.map((t) => ({ id: t.id, title: t.title, date: t.date, status: t.status })),
    aidEstimate: aidEstimate
      ? {
          units: aidEstimate.units,
          cashPerSemester: aidEstimate.cashPerSemester,
          cashAnnual: aidEstimate.cashAnnual,
          tuitionSavingsPerSemester: aidEstimate.tuitionSavingsPerSemester,
        }
      : null,
  };

  return { text: lines.join("\n"), json };
}

// ---------------------------------------------------------------------------
// 7. Backup / restore
// ---------------------------------------------------------------------------

export function exportBackupJson(state: unknown): string {
  const clean = normalizeState(state);
  return JSON.stringify(
    {
      app: BACKUP_APP_ID,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      state: clean,
    },
    null,
    2,
  );
}

export function parseBackupJson(raw: string): BackupParseResult {
  if (typeof raw !== "string" || !raw.trim()) {
    return { ok: false, error: "Backup file is empty." };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "Backup file is not valid JSON." };
  }
  if (!isRecord(parsed)) return { ok: false, error: "Backup file has the wrong format." };

  const warnings: string[] = [];
  let stateRaw: unknown;
  if (isRecord(parsed.state)) {
    if (parsed.app !== undefined && parsed.app !== BACKUP_APP_ID) {
      return { ok: false, error: "This backup is from a different app." };
    }
    if (typeof parsed.version === "number" && parsed.version > BACKUP_VERSION) {
      return { ok: false, error: "This backup was made by a newer version of the tracker." };
    }
    stateRaw = parsed.state;
  } else if (isRecord(parsed.answers) || isRecord(parsed.milestones)) {
    // Bare state object (older local save)
    stateRaw = parsed;
  } else {
    return { ok: false, error: "Backup file does not contain tracker data." };
  }

  const state = normalizeState(stateRaw);
  const src = stateRaw as Record<string, unknown>;
  const knownTop = new Set(["version", "answers", "milestones", "prep", "updatedAt"]);
  for (const k of Object.keys(src)) if (!knownTop.has(k)) warnings.push("Removed unknown field: " + k);
  if (isRecord(src.milestones)) {
    const knownM = new Set<string>([
      ...MILESTONE_DATE_KEYS,
      "saiValue",
      "plannedUnits",
      "hasDependentsUnder18",
      "studentFirstName",
    ]);
    for (const k of Object.keys(src.milestones)) {
      if (!knownM.has(k)) warnings.push("Removed unknown field: milestones." + k);
    }
  }
  return { ok: true, state, warnings };
}
