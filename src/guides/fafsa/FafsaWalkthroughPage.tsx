import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AID_DISCLAIMER,
  DEFAULT_ANSWERS,
  MILESTONE_DATE_KEYS,
  MILESTONE_LABELS,
  STORAGE_KEY,
  URLS,
  VERIFIED_SCHOOLS,
  VVC_FINANCIAL_AID,
  buildAnswerMap,
  buildFinancialAidScript,
  buildFollowUpTimeline,
  buildMentorProgressReport,
  defaultState,
  estimateAidFromSai,
  exportBackupJson,
  formatIsoForHumans,
  formatMoney,
  generateIcsCalendar,
  normalizeState,
  parseBackupJson,
  sanitizeNickname,
  timelineToCalendarEvents,
  type FafsaTrackerState,
  type HousingSinceJuly2025,
  type MailingAddressPlan,
  type MilestoneDateKey,
  type PlannedUnits,
  type SsnStatus,
  type TimelineStatus,
} from "./fafsaLogic";

type TabId = "wizard" | "tracker" | "timeline" | "aid" | "script";

const TABS: { id: TabId; label: string; short: string }[] = [
  { id: "wizard", label: "1. Answer Map", short: "Answers" },
  { id: "tracker", label: "2. Tracker", short: "Tracker" },
  { id: "timeline", label: "3. Timeline", short: "Timeline" },
  { id: "aid", label: "4. Aid Preview", short: "Aid" },
  { id: "script", label: "5. Script & Mentor", short: "Script" },
];

const PREP_ITEMS = [
  {
    id: "email",
    label: "Personal email you own long-term",
    detail: "Use a free Gmail or Outlook account — never a school or work email you could lose.",
  },
  {
    id: "ssn",
    label: "Social Security number, if you have one",
    detail:
      "Have your card handy so your name matches exactly. You type it only on the official site, never here. No SSN? Answer the wizard below and it routes you to the CA Dream Act.",
  },
  {
    id: "twofa",
    label: "Phone or authenticator app for 2-step verification",
    detail: "SMS text, email, or an authenticator app so you can verify logins.",
  },
  {
    id: "address",
    label: "A reliable mailing address (housing-unstable is okay)",
    detail:
      "No permanent address needed. Use a trusted friend or relative's address with permission, or ask the college financial aid office about using the school address.",
  },
];

const STATUS_STYLES: Record<TimelineStatus, { label: string; cls: string }> = {
  overdue: { label: "Overdue", cls: "bg-rose-100 text-rose-800 border-rose-200" },
  due_soon: { label: "Due Soon", cls: "bg-amber-100 text-amber-900 border-amber-200" },
  upcoming: { label: "Upcoming", cls: "bg-sky-100 text-sky-800 border-sky-200" },
  completed: { label: "Done", cls: "bg-emerald-100 text-emerald-800 border-emerald-200" },
};

const PRINT_CSS =
  "@media print { .no-print { display: none !important; } .print-only { display: block !important; } main { max-width: none !important; padding: 0 !important; } } .print-only { display: none; }";

function todayIsoLocal(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}

function downloadText(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function Choice<T extends string | boolean>({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="mt-2 grid gap-2" role="radiogroup" aria-label={name}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={
              "w-full rounded-xl border px-3 py-2.5 text-left text-sm " +
              (active
                ? "border-sky-600 bg-sky-50 font-semibold text-sky-900"
                : "border-slate-200 bg-white text-slate-800")
            }
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export default function FafsaWalkthroughPage() {
  const [state, setState] = useState<FafsaTrackerState>(() => defaultState());
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<TabId>("wizard");
  const [copied, setCopied] = useState<string | null>(null);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const today = useMemo(() => todayIsoLocal(), []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = parseBackupJson(saved);
        if (parsed.ok) setState(parsed.state);
      }
    } catch {
      // storage may be blocked in private browsing
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeState(state)));
    } catch {
      // ignore storage errors
    }
  }, [state, loaded]);

  const { answers, milestones, prep } = state;

  const answerMap = useMemo(() => buildAnswerMap(answers), [answers]);
  const timeline = useMemo(
    () => buildFollowUpTimeline(milestones, answers, today),
    [milestones, answers, today],
  );
  const aid = useMemo(
    () =>
      estimateAidFromSai({
        sai: milestones.saiValue ?? 0,
        units: milestones.plannedUnits,
        hasDependentsUnder18: milestones.hasDependentsUnder18,
        route: answerMap.route,
      }),
    [milestones.saiValue, milestones.plannedUnits, milestones.hasDependentsUnder18, answerMap.route],
  );
  const script = useMemo(() => buildFinancialAidScript(answers, milestones), [answers, milestones]);
  const mentor = useMemo(
    () =>
      buildMentorProgressReport(
        answers,
        milestones,
        timeline,
        milestones.saiValue !== null ? aid : null,
      ),
    [answers, milestones, timeline, aid],
  );

  const flash = (id: string) => {
    setCopied(id);
    setTimeout(() => setCopied((c) => (c === id ? null : c)), 2000);
  };

  const setAnswer = <K extends keyof typeof answers>(key: K, value: (typeof answers)[K]) =>
    setState((s) => ({
      ...s,
      answers: { ...s.answers, [key]: value },
      updatedAt: new Date().toISOString(),
    }));

  const toggleSchool = (code: string) => {
    const has = answers.selectedSchoolCodes.includes(code);
    let next = has
      ? answers.selectedSchoolCodes.filter((c) => c !== code)
      : [...answers.selectedSchoolCodes, code];
    if (!next.length) next = [...DEFAULT_ANSWERS.selectedSchoolCodes];
    setAnswer("selectedSchoolCodes", next);
  };

  const setMilestoneDate = (key: MilestoneDateKey, value: string) =>
    setState((s) => ({
      ...s,
      milestones: { ...s.milestones, [key]: value ? value : null },
      updatedAt: new Date().toISOString(),
    }));

  const setMilestone = <K extends keyof typeof milestones>(key: K, value: (typeof milestones)[K]) =>
    setState((s) => ({
      ...s,
      milestones: { ...s.milestones, [key]: value },
      updatedAt: new Date().toISOString(),
    }));

  const togglePrep = (id: string) =>
    setState((s) => ({ ...s, prep: { ...s.prep, [id]: !s.prep[id] } }));

  const doneMilestones = MILESTONE_DATE_KEYS.filter((k) => milestones[k]).length;

  const onDownloadBackup = () => {
    downloadText("college-launchpad-fafsa-backup.json", exportBackupJson(state), "application/json");
    setBackupMsg("Backup downloaded. Keep it somewhere safe.");
  };

  const onRestoreFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const parsed = parseBackupJson(text);
    if (!parsed.ok) {
      setBackupMsg("Could not restore: " + parsed.error);
      return;
    }
    setState(parsed.state);
    setBackupMsg("Backup restored." + (parsed.warnings.length ? " Unknown fields were removed." : ""));
  };

  const onDownloadIcs = () => {
    const ics = generateIcsCalendar(timelineToCalendarEvents(timeline));
    downloadText("college-launchpad-fafsa-reminders.ics", ics, "text/calendar;charset=utf-8");
  };

  const launchLinks =
    answerMap.route === "CADAA"
      ? [
          { label: "Start the CA Dream Act Application", url: URLS.cadaa },
          { label: "Mailing address rules", url: URLS.mailingAddress },
          { label: "Unaccompanied homeless youth help", url: URLS.unaccompaniedHomeless },
        ]
      : [
          { label: "Create StudentAid.gov account", url: URLS.createAccount },
          { label: "Start the 2026–27 FAFSA", url: URLS.fafsa },
          { label: "Mailing address rules", url: URLS.mailingAddress },
          { label: "Unaccompanied homeless youth help", url: URLS.unaccompaniedHomeless },
        ];

  return (
    <main className="mx-auto max-w-xl px-4 pb-28 pt-5 text-slate-900">
      <style>{PRINT_CSS}</style>

      <div className="mb-4 no-print">
        <a href="/plan" className="inline-flex items-center text-sm font-medium text-sky-700 hover:underline">
          ← Back to My Plan
        </a>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">FAFSA Answer Map &amp; Tracker</h1>
        <p className="mt-1 text-sm text-slate-600">
          2026–27 step-by-step help for California students starting from zero.
        </p>
        <div className="mt-3 flex items-center gap-2 text-xs font-medium text-slate-600">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all"
              style={{ width: (doneMilestones / MILESTONE_DATE_KEYS.length) * 100 + "%" }}
            />
          </div>
          <span>
            {doneMilestones} of {MILESTONE_DATE_KEYS.length} milestones
          </span>
        </div>
      </div>

      <section
        aria-label="Privacy guarantee"
        className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-950 no-print"
      >
        <p className="font-semibold">Your private info never goes into this app</p>
        <p className="mt-1 text-xs leading-relaxed text-emerald-900">
          College Launchpad never asks for or saves your Social Security number, birth date,
          StudentAid.gov password, backup code, or tax records. You enter those only on the official
          government sites. Your answers and dates save only on this phone.
        </p>
      </section>

      <nav
        aria-label="FAFSA guide sections"
        className="no-print sticky top-0 z-10 -mx-4 mb-4 flex gap-1 overflow-x-auto bg-white/95 px-4 py-2 backdrop-blur"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            aria-current={tab === t.id ? "page" : undefined}
            className={
              "shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold " +
              (tab === t.id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700")
            }
          >
            {t.label}
          </button>
        ))}
      </nav>

      {/* 1. Wizard */}
      {tab === "wizard" && (
        <div className="no-print space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-lg font-bold">Before You Start</h2>
            <ul className="mt-3 space-y-2.5">
              {PREP_ITEMS.map((item) => (
                <li key={item.id}>
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <input
                      type="checkbox"
                      checked={!!prep[item.id]}
                      onChange={() => togglePrep(item.id)}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-emerald-600"
                    />
                    <span className="text-sm">
                      <span className="block font-semibold">{item.label}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-slate-600">{item.detail}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-lg font-bold">6 Quick Questions</h2>
            <p className="mt-1 text-xs text-slate-600">
              Answer these and your personal "Click Exactly This" sheet appears below.
            </p>

            <div className="mt-4">
              <p className="text-sm font-semibold">1. Will you be 24 or older by January 1, 2027?</p>
              <Choice
                name="Age"
                value={answers.age24Plus}
                onChange={(v) => setAnswer("age24Plus", v)}
                options={[
                  { value: true, label: "Yes" },
                  { value: false, label: "No" },
                ]}
              />
            </div>

            <div className="mt-4">
              <p className="text-sm font-semibold">
                2. Are you married, a veteran or active-duty service member, or supporting children or dependents?
              </p>
              <Choice
                name="Automatic independence"
                value={answers.autoIndependent}
                onChange={(v) => setAnswer("autoIndependent", v)}
                options={[
                  { value: true, label: "Yes, at least one" },
                  { value: false, label: "No" },
                ]}
              />
            </div>

            <div className="mt-4">
              <p className="text-sm font-semibold">3. Since July 1, 2025, where have you been living?</p>
              <Choice<HousingSinceJuly2025>
                name="Housing"
                value={answers.housingSinceJuly2025}
                onChange={(v) => setAnswer("housingSinceJuly2025", v)}
                options={[
                  { value: "stable", label: "A stable place (with family or on my own)" },
                  {
                    value: "unhoused_or_couchsurfing",
                    label: "Homeless, in a shelter or car, or couch-surfing without my parents",
                  },
                  {
                    value: "unsafe_or_no_parent_contact",
                    label: "Housed, but unsafe or unable to contact my parents",
                  },
                ]}
              />
            </div>

            <div className="mt-4">
              <p className="text-sm font-semibold">
                4. Do you have a Social Security number you can use for federal aid?
              </p>
              <Choice<SsnStatus>
                name="SSN status"
                value={answers.ssnStatus}
                onChange={(v) => setAnswer("ssnStatus", v)}
                options={[
                  { value: "has_ssn_eligible", label: "Yes" },
                  { value: "no_ssn_ca_dreamer", label: "No — I'm a California resident without an SSN" },
                ]}
              />
            </div>

            <div className="mt-4">
              <p className="text-sm font-semibold">5. What mailing address will you use?</p>
              <Choice<MailingAddressPlan>
                name="Mailing address"
                value={answers.mailingAddressPlan}
                onChange={(v) => setAnswer("mailingAddressPlan", v)}
                options={[
                  { value: "own", label: "My own address" },
                  { value: "friend_or_relative", label: "A friend or relative's address" },
                  { value: "college_address", label: "The college's address (I'll ask first)" },
                ]}
              />
            </div>

            <div className="mt-4">
              <p className="text-sm font-semibold">6. Which schools should get your application?</p>
              <div className="mt-2 grid gap-2">
                {VERIFIED_SCHOOLS.map((s) => {
                  const active = answers.selectedSchoolCodes.includes(s.code);
                  return (
                    <button
                      key={s.code}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleSchool(s.code)}
                      className={
                        "flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left text-sm " +
                        (active
                          ? "border-sky-600 bg-sky-50 font-semibold text-sky-900"
                          : "border-slate-200 bg-white")
                      }
                    >
                      <span>
                        {s.name}
                        <span className="block text-xs font-normal text-slate-500">{s.city}</span>
                      </span>
                      <span className="font-mono text-xs">{s.code}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {answerMap.route === "CADAA" && (
            <section className="rounded-2xl border border-violet-200 bg-violet-50 p-4 text-sm text-violet-950">
              <p className="font-bold">You're routed to the California Dream Act Application</p>
              <p className="mt-1 text-xs leading-relaxed">
                Without a Social Security number, file the CADAA at dream.csac.ca.gov instead of the FAFSA. It
                can unlock California grants and the CCPG fee waiver. Federal Pell Grant is not available
                through the CADAA.
              </p>
              <a
                href={URLS.cadaa}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block rounded-lg bg-violet-700 px-3 py-2 text-xs font-semibold text-white"
              >
                Open dream.csac.ca.gov ↗
              </a>
            </section>
          )}

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold">Your "Click Exactly This" Sheet</h2>
                <p className="mt-1 text-xs text-slate-600">{answerMap.dependencyLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="shrink-0 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
              >
                Print / Save Prep Sheet
              </button>
            </div>
            <ol className="mt-3 space-y-3">
              {answerMap.cards.map((c, i) => (
                <li key={c.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-sky-700">
                    {i + 1}. {c.screen}
                  </p>
                  <p className="mt-1 text-sm font-semibold">{c.click}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{c.why}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <a
                      href={c.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-sky-700 underline"
                    >
                      Open official page ↗
                    </a>
                    {c.copyValue && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (await copyText(c.copyValue!)) flash(c.id);
                        }}
                        className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white"
                      >
                        {copied === c.id ? "Copied!" : c.copyLabel}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}

      {/* Printable prep sheet */}
      <div className="print-only">
        <h1 className="text-xl font-bold">FAFSA Prep Sheet — {answerMap.routeLabel}</h1>
        <p className="text-sm">{answerMap.dependencyLabel}</p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
          {answerMap.cards.map((c) => (
            <li key={c.id}>
              <strong>{c.screen}:</strong> {c.click}
              {c.copyValue ? " (code " + c.copyValue + ")" : ""}
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs">
          This sheet has no Social Security number, birth date, passwords, or tax records.
        </p>
      </div>

      {/* 2. Tracker */}
      {tab === "tracker" && (
        <div className="no-print space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-lg font-bold">Go to the Official Site</h2>
            <div className="mt-3 grid gap-2">
              {launchLinks.map((l) => (
                <a
                  key={l.url + l.label}
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl bg-sky-700 px-3 py-2.5 text-center text-sm font-semibold text-white"
                >
                  {l.label} ↗
                </a>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-lg font-bold">When You Come Back, Log the Date</h2>
            <p className="mt-1 text-xs text-slate-600">
              Only dates are saved. Progress saves automatically on this phone.
            </p>
            <div className="mt-3 space-y-3">
              {MILESTONE_DATE_KEYS.map((k) => (
                <label key={k} className="block rounded-xl border border-slate-100 bg-slate-50 p-3">
                  <span className="block text-sm font-semibold">
                    {k === "fafsaSubmitted" && answerMap.route === "CADAA"
                      ? "CADAA submitted"
                      : MILESTONE_LABELS[k]}
                  </span>
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="date"
                      value={milestones[k] ?? ""}
                      max={today}
                      onChange={(e) => setMilestoneDate(k, e.target.value)}
                      className="flex-1 rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                    />
                    {!milestones[k] ? (
                      <button
                        type="button"
                        onClick={() => setMilestoneDate(k, today)}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white"
                      >
                        Today
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setMilestoneDate(k, "")}
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </label>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-lg font-bold">Backup &amp; Restore</h2>
            <p className="mt-1 text-xs text-slate-600">
              Switching phones? Download a backup file, then restore it on the new phone.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onDownloadBackup}
                className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white"
              >
                Download JSON Backup
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
              >
                Restore JSON Backup
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  void onRestoreFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>
            {backupMsg && <p className="mt-2 text-xs text-slate-700">{backupMsg}</p>}
          </section>
        </div>
      )}

      {/* 3. Timeline */}
      {tab === "timeline" && (
        <div className="no-print space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold">Follow-Up Timeline</h2>
                <p className="mt-1 text-xs text-slate-600">Today: {formatIsoForHumans(today)}</p>
              </div>
              <button
                type="button"
                onClick={onDownloadIcs}
                className="shrink-0 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white"
              >
                Add All Reminders to Calendar (.ics)
              </button>
            </div>
            <ul className="mt-3 space-y-2.5">
              {timeline.map((t) => {
                const s = STATUS_STYLES[t.status];
                return (
                  <li key={t.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold">{t.title}</p>
                      <span
                        className={"shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold " + s.cls}
                      >
                        {s.label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-slate-700">{formatIsoForHumans(t.date)}</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{t.detail}</p>
                    {t.url && (
                      <a
                        href={t.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-block text-xs font-medium text-sky-700 underline"
                      >
                        Open official page ↗
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
            {!milestones.fsaIdCreated && !milestones.fafsaSubmitted && (
              <p className="mt-3 text-xs text-slate-600">
                Log your dates in the Tracker tab and your personal follow-ups will appear here.
              </p>
            )}
          </section>
        </div>
      )}

      {/* 4. Aid preview */}
      {tab === "aid" && (
        <div className="no-print space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-lg font-bold">SAI-to-Aid Preview</h2>
            <p className="mt-1 text-xs text-slate-600">
              After you get your Submission Summary, enter just your SAI number (for example -1500 or 0).
            </p>
            <label className="mt-3 block text-sm font-semibold">
              Your SAI
              <input
                type="number"
                inputMode="numeric"
                value={milestones.saiValue ?? ""}
                placeholder="0"
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "" || v === "-") {
                    setMilestone("saiValue", null);
                    return;
                  }
                  const n = Number(v);
                  if (Number.isFinite(n)) setMilestone("saiValue", Math.round(n));
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
              />
            </label>

            <p className="mt-4 text-sm font-semibold">Units per semester</p>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {([6, 9, 12, 15] as PlannedUnits[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setMilestone("plannedUnits", u)}
                  aria-pressed={milestones.plannedUnits === u}
                  className={
                    "rounded-xl border py-2 text-sm font-semibold " +
                    (milestones.plannedUnits === u
                      ? "border-sky-600 bg-sky-50 text-sky-900"
                      : "border-slate-200")
                  }
                >
                  {u}
                </button>
              ))}
            </div>

            <label className="mt-4 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={milestones.hasDependentsUnder18}
                onChange={(e) => setMilestone("hasDependentsUnder18", e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
              I have dependent children under 18
            </label>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-emerald-50 p-3">
                <p className="text-xs text-emerald-900">Grant cash / semester</p>
                <p className="text-xl font-bold text-emerald-900">{formatMoney(aid.cashPerSemester)}</p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3">
                <p className="text-xs text-emerald-900">Grant cash / year</p>
                <p className="text-xl font-bold text-emerald-900">{formatMoney(aid.cashAnnual)}</p>
              </div>
            </div>
            <ul className="mt-3 divide-y divide-slate-100">
              {aid.breakdown.map((b) => (
                <li key={b.id} className="py-2">
                  <div className="flex items-start justify-between gap-2 text-sm">
                    <span className="font-semibold">{b.label}</span>
                    <span className="shrink-0 font-semibold">
                      {formatMoney(b.perSemester)}
                      <span className="text-xs font-normal text-slate-500">/sem</span>
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{b.note}</p>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-slate-700">
              Tuition savings from CCPG: {formatMoney(aid.tuitionSavingsPerSemester)}/semester. Total value
              including tuition savings: {formatMoney(aid.totalValuePerSemester)}/semester.
            </p>
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
              <p className="font-semibold">12 vs 15 units</p>
              <p className="mt-1">
                At 15 units, the Student Success Completion Grant rises from $1,298 to $4,000 per semester — a{" "}
                {formatMoney(aid.sscgJump12to15)} jump each semester, if you receive a Cal Grant.
              </p>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-slate-500">{AID_DISCLAIMER}</p>
          </section>
        </div>
      )}

      {/* 5. Script & mentor */}
      {tab === "script" && (
        <div className="no-print space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-lg font-bold">VVC Financial Aid Office Script</h2>
            <p className="mt-1 text-xs text-slate-600">
              {VVC_FINANCIAL_AID.building} · {VVC_FINANCIAL_AID.phone} · {VVC_FINANCIAL_AID.email}
              <br />
              {VVC_FINANCIAL_AID.hours}
            </p>
            <label className="mt-3 block text-xs font-semibold">
              Nickname for the script (optional)
              <input
                type="text"
                defaultValue={milestones.studentFirstName ?? ""}
                maxLength={30}
                onBlur={(e) => setMilestone("studentFirstName", sanitizeNickname(e.target.value) ?? "")}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
                placeholder="Optional"
              />
            </label>
            <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 font-sans text-sm leading-relaxed">
              {script}
            </pre>
            <button
              type="button"
              onClick={async () => {
                if (await copyText(script)) flash("script");
              }}
              className="mt-3 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white"
            >
              {copied === "script" ? "Copied!" : "Copy Script"}
            </button>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-lg font-bold">Progress Update for Mentor / Counselor</h2>
            <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 font-sans text-sm leading-relaxed">
              {mentor.text}
            </pre>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  if (await copyText(mentor.text)) flash("mentor");
                }}
                className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white"
              >
                {copied === "mentor" ? "Copied!" : "Copy Progress Update for Mentor / Counselor"}
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadText(
                    "college-launchpad-fafsa-mentor-update.json",
                    JSON.stringify(mentor.json, null, 2),
                    "application/json",
                  )
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
              >
                Download Mentor Update (.json)
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Bottom tab bar */}
      <nav
        aria-label="FAFSA guide bottom navigation"
        className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white"
      >
        <div className="mx-auto grid max-w-xl grid-cols-5">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                window.scrollTo({ top: 0 });
              }}
              className={"py-3 text-[11px] font-semibold " + (tab === t.id ? "text-sky-700" : "text-slate-500")}
            >
              {t.short}
            </button>
          ))}
        </div>
      </nav>
    </main>
  );
}
