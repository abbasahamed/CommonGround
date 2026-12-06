"use client";

import { FileUp, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";

import type { CandidateProfile, Evidence } from "../../src/domain/contracts";
import type { ResumeImport as ResumeData } from "../../src/resume/pdf";
import { ErrorNotice, Loading, PageHeader, Status } from "../ui";
import {
  catalog,
  PROFILE_CHANGE,
  writeLocal,
  sampleCandidates,
  useActiveProfile,
  useAdapter,
  workspace,
} from "../workspace";

const PERSONAL_ID = "personal-candidate";
const groups = [
  ["skills", "Skills", "e.g. TypeScript API testing"],
  [
    "projects",
    "Projects",
    "One proof point, e.g. what you built and the result",
  ],
  ["employers", "Employers", "e.g. Intern, payments team, 2025"],
  ["education", "Education", "e.g. B.Tech Computer Science, 2026"],
  ["interests", "Interests", "e.g. developer tooling"],
] as const;
type Group = (typeof groups)[number][0];
type Fact = {
  id: string;
  group: Group;
  summary: string;
  origin: "cv" | "user";
  confirmed: boolean;
  locator?: string;
  sourceLine?: string;
};
type Form = {
  displayName: string;
  roles: string;
  industries: string;
  cities: string;
  remote: boolean;
  intent: NonNullable<CandidateProfile["preferences"]["intent"]> | "";
  facts: Fact[];
};

const roleOptions = [
  "Platform engineer",
  "Applied ML engineer",
  "Backend engineer",
  "Frontend engineer",
];
const industryOptions = [
  ...new Set(catalog.companies.flatMap((c) => c.industries)),
].sort();
const split = (value: string) =>
  value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
const newId = () => `f-${crypto.randomUUID()}`;

function toForm(profile?: CandidateProfile): Form {
  if (!profile)
    return {
      displayName: "",
      roles: "",
      industries: "",
      cities: "",
      remote: false,
      intent: "",
      facts: [],
    };
  const facts = groups.flatMap(([group]) =>
    profile[group].flatMap((id) => {
      const fact = profile.evidence.find((e) => e.id === id);
      return fact
        ? [
            {
              id: profile.mode === "sample" ? newId() : fact.id,
              group,
              summary: fact.summary,
              origin:
                fact.origin === "cv" ? ("cv" as const) : ("user" as const),
              confirmed: fact.quality === "confirmed",
              locator: fact.locator,
            },
          ]
        : [];
    }),
  );
  return {
    displayName: profile.mode === "sample" ? "" : profile.displayName,
    roles: profile.preferences.roles.join(", "),
    industries: profile.preferences.industries.join(", "),
    cities: profile.preferences.cities.join(", "),
    remote: profile.preferences.remote ?? false,
    intent: profile.preferences.intent ?? "",
    facts,
  };
}

function toProfile(form: Form, revision: number): CandidateProfile {
  const facts = form.facts.filter((f) => f.summary.trim());
  const evidence: Evidence[] = facts.map((f) => ({
    id: f.id,
    subject: "candidate",
    subjectId: PERSONAL_ID,
    summary: f.summary.trim(),
    origin: f.origin,
    quality: f.confirmed ? "confirmed" : "pending",
    locator: f.locator,
  }));
  const ids = (group: Group) =>
    facts.filter((f) => f.group === group).map((f) => f.id);
  return {
    id: PERSONAL_ID,
    revision,
    mode: "personal",
    displayName: form.displayName.trim(),
    education: ids("education"),
    employers: ids("employers"),
    skills: ids("skills"),
    interests: ids("interests"),
    projects: ids("projects"),
    preferences: {
      roles: split(form.roles),
      industries: split(form.industries),
      cities: split(form.cities),
      remote: form.remote,
      intent: form.intent || undefined,
    },
    evidence,
  };
}

export function ProfileScreen() {
  const params = useSearchParams();
  const nextRaw = params.get("next") ?? "";
  const safeNext = /^\/app\/[\w/?=&%-]*$/.test(nextRaw) ? nextRaw : null;
  const active = useActiveProfile();
  const [stored, reload, setStored] = useAdapter<CandidateProfile>(
    () => workspace().profile.get(PERSONAL_ID),
    [],
  );
  const [form, setForm] = useState<Form>(toForm());
  const [revision, setRevision] = useState<number | null>(null);
  const [loadedKey, setLoadedKey] = useState<string>();
  const [feedback, setFeedback] = useState<{
    tone: "neutral" | "good" | "danger";
    text: string;
  }>();
  const [busy, setBusy] = useState(false);
  const [nameError, setNameError] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const deletePrompt = useRef<HTMLDialogElement>(null);
  const [importKey, setImportKey] = useState(0);

  // Hydrate the form once per stored revision; later edits stay local until saved.
  const storedKey =
    stored.state === "ready" ? `r${stored.data.revision}` : stored.state;
  if (stored.state !== "loading" && loadedKey !== storedKey) {
    setLoadedKey(storedKey);
    if (stored.state === "ready") {
      setForm(toForm(stored.data));
      setRevision(stored.data.revision);
    }
  }

  const update = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));
  const setFact = (id: string, patch: Partial<Fact>) =>
    update({
      facts: form.facts.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    });
  const addFact = (
    group: Group,
    summary = "",
    origin: Fact["origin"] = "user",
  ) =>
    update({
      facts: [
        ...form.facts,
        { id: newId(), group, summary, origin, confirmed: origin === "user" },
      ],
    });

  const pending = form.facts.filter(
    (f) => !f.confirmed && f.summary.trim(),
  ).length;

  async function save() {
    if (busy) return;
    if (!form.displayName.trim()) {
      setNameError(true);
      nameRef.current?.focus();
      setFeedback({ tone: "danger", text: "Add a display name to save." });
      return;
    }
    setNameError(false);
    setBusy(true);
    const result = await workspace().profile.save(
      toProfile(form, revision ?? 0),
      revision,
    );
    setBusy(false);
    if (result.state === "ready") {
      setRevision(result.data.revision);
      setStored(result);
      writeLocal(PROFILE_CHANGE, crypto.randomUUID());
      setLoadedKey(`r${result.data.revision}`);
      active.select(PERSONAL_ID);
      setFeedback({
        tone: "good",
        text: `Saved revision ${result.data.revision}. Discovery now ranks against this profile.`,
      });
    } else if (result.state === "error") {
      setFeedback({
        tone: "danger",
        text:
          result.error.code === "invalid_input"
            ? "Some text could not be saved. Remove angle brackets or control characters and try again."
            : `${result.error.message} Your edits are still in the form.`,
      });
    }
  }

  function addSuggestions(suggestions: ResumeData["suggestions"]) {
    setForm((previous) => {
      const keys = new Set(
        previous.facts.map(
          (f) => `${f.group}:${f.summary.trim().toLowerCase()}`,
        ),
      );
      const additions = suggestions.facts.filter(
        (fact) => !keys.has(`${fact.group}:${fact.summary.toLowerCase()}`),
      );
      return {
        ...previous,
        facts: [
          ...previous.facts,
          ...additions.map((fact) => ({
            ...fact,
            id: newId(),
            origin: "cv" as const,
            confirmed: false,
          })),
        ],
      };
    });
    setFeedback({
      tone: "neutral",
      text: "Review the suggested facts below. Only confirmed facts are used for matches and drafts.",
    });
  }

  async function removeProfile() {
    if (revision === null || busy) return;
    setBusy(true);
    const result = await workspace().profile.delete(PERSONAL_ID, revision);
    setBusy(false);
    if (result.state === "ready") {
      setRevision(null);
      setLoadedKey("empty");
      setStored({ state: "empty", message: "No personal profile." });
      setForm(toForm());
      setImportKey((key) => key + 1);
      if (active.id === PERSONAL_ID) active.select(null);
      writeLocal(PROFILE_CHANGE, crypto.randomUUID());
      setFeedback({
        tone: "good",
        text: "Personal profile and related local history deleted.",
      });
    } else if (result.state === "error") {
      setFeedback({ tone: "danger", text: result.error.message });
    }
  }

  return (
    <div>
      <PageHeader
        title="Candidate profile"
        lede="Confirm the facts you want to use for matching and drafts. Your profile stays in this browser."
      />

      <section
        aria-labelledby="samples-h"
        className="workspace-panel mt-5 grid gap-4 md:grid-cols-[10rem_1fr]"
      >
        <h2 id="samples-h" className="eyebrow pt-1">
          Active profile
        </h2>
        <div>
          <div
            className="flex flex-wrap gap-2"
            role="radiogroup"
            aria-label="Active profile"
          >
            {[
              ...sampleCandidates,
              ...(stored.state === "ready" ? [stored.data] : []),
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={active.id === p.id}
                onClick={() => active.select(p.id)}
                className={`btn ${active.id === p.id ? "btn-primary" : "btn-secondary"}`}
              >
                {p.mode === "sample"
                  ? p.displayName.replace("Synthetic candidate · ", "Sample: ")
                  : p.displayName}
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-ink-3">
            Samples are{" "}
            <span className="text-mark">synthetic and read-only</span>.{" "}
            {active.profile?.mode === "sample" && (
              <button
                type="button"
                className="inline-flex min-h-11 items-center font-semibold text-ink underline underline-offset-2 hover:text-accent sm:min-h-9"
                onClick={() => {
                  setForm(toForm(active.profile));
                  setFeedback({
                    tone: "neutral",
                    text: "Sample facts copied into your form. Review and save to keep them.",
                  });
                }}
              >
                Copy this sample into my profile
              </button>
            )}
          </p>
          {safeNext && active.profile && (
            <p className="mt-2">
              <Link className="btn btn-primary" href={safeNext}>
                Continue with{" "}
                {active.profile.displayName.replace(
                  "Synthetic candidate · ",
                  "",
                )}
              </Link>
            </p>
          )}
        </div>
      </section>

      {stored.state === "loading" ? (
        <Loading label="Reading local profile" />
      ) : (
        <form
          className="mt-4 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          {stored.state === "error" && (
            <ErrorNotice
              error={stored.error}
              action={
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={reload}
                >
                  Retry
                </button>
              }
            />
          )}

          <ResumeImport
            key={importKey}
            onAdd={(group, text) => addFact(group, text, "cv")}
            onSuggest={addSuggestions}
            onName={(displayName) => update({ displayName })}
          />

          <section
            aria-labelledby="about-h"
            className="workspace-panel grid gap-4 md:grid-cols-[10rem_1fr]"
          >
            <h2 id="about-h" className="eyebrow pt-1">
              About you
            </h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="sm:col-span-2">
                <span className="label">
                  Display name (used to sign drafts)
                </span>
                <input
                  ref={nameRef}
                  className="field"
                  aria-invalid={nameError || undefined}
                  value={form.displayName}
                  maxLength={100}
                  onChange={(e) => {
                    if (nameError && e.target.value.trim()) setNameError(false);
                    update({ displayName: e.target.value });
                  }}
                />
              </label>
              <label>
                <span className="label">Desired roles</span>
                <input
                  className="field"
                  list="role-options"
                  value={form.roles}
                  placeholder="Comma separated"
                  onChange={(e) => update({ roles: e.target.value })}
                />
                <datalist id="role-options">
                  {roleOptions.map((o) => (
                    <option key={o} value={o} />
                  ))}
                </datalist>
              </label>
              <label>
                <span className="label">Industries</span>
                <input
                  className="field"
                  list="industry-options"
                  value={form.industries}
                  placeholder="Comma separated"
                  onChange={(e) => update({ industries: e.target.value })}
                />
                <datalist id="industry-options">
                  {industryOptions.map((o) => (
                    <option key={o} value={o} />
                  ))}
                </datalist>
              </label>
              <label className="sm:col-span-2">
                <span className="label">Preferred cities</span>
                <input
                  className="field"
                  value={form.cities}
                  placeholder="e.g. Bengaluru, Chennai"
                  onChange={(e) => update({ cities: e.target.value })}
                />
              </label>
              <label>
                <span className="label">Introduction goal</span>
                <select
                  className="field"
                  value={form.intent}
                  onChange={(event) =>
                    update({ intent: event.target.value as Form["intent"] })
                  }
                >
                  <option value="">No preference</option>
                  <option value="internship">Explore internship paths</option>
                  <option value="networking">Professional networking</option>
                  <option value="advice">Ask for engineering advice</option>
                  <option value="learning">Learn about a technical area</option>
                  <option value="collaboration">Explore collaboration</option>
                </select>
              </label>
              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm sm:col-span-2">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-[var(--accent)]"
                  checked={form.remote}
                  onChange={(event) => update({ remote: event.target.checked })}
                />
                Prefer remote work
              </label>
            </div>
          </section>

          {groups.map(([group, label, placeholder]) => {
            const facts = form.facts.filter((f) => f.group === group);
            return (
              <section
                key={group}
                aria-labelledby={`${group}-h`}
                className="workspace-panel grid gap-4 md:grid-cols-[10rem_1fr]"
              >
                <h2 id={`${group}-h`} className="eyebrow pt-1">
                  {label}
                </h2>
                <div>
                  {facts.length > 0 && (
                    <ul className="rule-list border-y border-line">
                      {facts.map((fact, index) => (
                        <li
                          key={fact.id}
                          className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center"
                        >
                          <label className="flex-1">
                            <span className="sr-only">
                              {label} {index + 1}
                            </span>
                            <input
                              className="field"
                              value={fact.summary}
                              placeholder={placeholder}
                              maxLength={2000}
                              onChange={(e) =>
                                setFact(fact.id, {
                                  summary: e.target.value,
                                  ...(fact.origin === "cv" && {
                                    confirmed: false,
                                  }),
                                })
                              }
                            />
                          </label>
                          <div className="flex items-center gap-3">
                            <span
                              title={
                                fact.sourceLine
                                  ? `${fact.locator}: ${fact.sourceLine}`
                                  : fact.locator
                              }
                              className="num text-[11px] text-ink-3"
                            >
                              {fact.origin === "cv" ? "from CV" : "manual"}
                            </span>
                            <label
                              className={`flex min-h-11 cursor-pointer items-center gap-2 text-sm ${fact.confirmed ? "text-accent" : "text-mark"}`}
                            >
                              <input
                                type="checkbox"
                                className="size-5 shrink-0 accent-[var(--accent)]"
                                checked={fact.confirmed}
                                onChange={(e) =>
                                  setFact(fact.id, {
                                    confirmed: e.target.checked,
                                  })
                                }
                              />
                              {fact.confirmed ? "Confirmed" : "Confirm"}
                            </label>
                            <button
                              type="button"
                              className="btn btn-ghost min-h-11"
                              aria-label={`Remove ${label.toLowerCase()} ${index + 1}`}
                              onClick={() =>
                                update({
                                  facts: form.facts.filter(
                                    (f) => f.id !== fact.id,
                                  ),
                                })
                              }
                            >
                              <Trash2 aria-hidden className="size-4" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost -ml-2.5 mt-2"
                    onClick={() => addFact(group)}
                  >
                    <Plus aria-hidden className="size-4" /> Add{" "}
                    {label.toLowerCase().replace(/s$/, "")}
                  </button>
                </div>
              </section>
            );
          })}

          <div className="sticky bottom-[calc(59px+env(safe-area-inset-bottom))] z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-ink bg-paper px-4 py-3 md:bottom-0 md:mx-0 md:px-0">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {revision === null ? "Save profile" : "Save changes"}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={busy}
              onClick={() => {
                setForm(
                  toForm(stored.state === "ready" ? stored.data : undefined),
                );
                setFeedback({
                  tone: "neutral",
                  text: "Form reset to the last saved version.",
                });
              }}
            >
              Reset
            </button>
            {revision !== null && (
              <button
                type="button"
                className="btn btn-ghost"
                disabled={busy}
                onClick={() => deletePrompt.current?.showModal()}
              >
                Delete personal profile
              </button>
            )}
            <span className="num text-xs text-ink-3">
              {revision === null ? "not saved" : `rev ${revision}`}
              {pending > 0 && (
                <span className="text-mark">
                  {" "}
                  {pending} awaiting confirmation
                </span>
              )}
            </span>
            {feedback?.tone === "good" && revision !== null && (
              <Link
                href={safeNext ?? "/app/discover/"}
                className="btn btn-secondary px-3 text-xs"
              >
                {safeNext ? "Continue to draft" : "Open discovery"}
              </Link>
            )}
            <div className="w-full">
              <Status tone={feedback?.tone}>{feedback?.text}</Status>
            </div>
          </div>
        </form>
      )}
      <dialog
        ref={deletePrompt}
        aria-labelledby="delete-h"
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-xl border border-line bg-surface p-6 text-ink shadow-[var(--shadow)] backdrop:bg-black/40"
      >
        <h2 id="delete-h" className="headline text-xl">
          Delete your personal profile?
        </h2>
        <p className="mt-2 text-sm text-ink-2">
          This removes your profile and associated drafts, approved test
          snapshots and tracker entries from this browser. It also removes older
          drafts whose profile is unknown. Mail app copies and the local capture
          inbox are separate.
        </p>
        <form method="dialog" className="mt-6 flex justify-end gap-2">
          <button className="btn btn-ghost" value="cancel" autoFocus>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            value="delete"
            onClick={() => void removeProfile()}
          >
            Delete profile
          </button>
        </form>
      </dialog>
    </div>
  );
}

/** Transient PDF text extraction. Text is shown for manual review and never stored. */
function ResumeImport({
  onAdd,
  onSuggest,
  onName,
}: {
  onAdd: (group: Group, text: string) => void;
  onSuggest: (suggestions: ResumeData["suggestions"]) => void;
  onName: (name: string) => void;
}) {
  const [state, setState] = useState<{
    kind: "idle" | "reading" | "ready" | "error";
    text?: string;
    message?: string;
    pages?: number;
    suggestions?: ResumeData["suggestions"];
  }>({ kind: "idle" });
  const [dragging, setDragging] = useState(false);
  const readId = useRef(0);
  const [selection, setSelection] = useState("");

  async function read(file?: File) {
    if (!file) return;
    const request = ++readId.current;
    setSelection("");
    setState({ kind: "reading" });
    const result = await workspace().resume.import(file);
    if (readId.current !== request) return;
    if (result.state === "ready")
      setState({
        kind: "ready",
        text: result.data.text,
        pages: result.data.pageCount,
        suggestions: result.data.suggestions,
      });
    else if (result.state === "error")
      setState({ kind: "error", message: result.error.message });
  }

  return (
    <section
      aria-labelledby="cv-h"
      className="workspace-panel grid gap-4 md:grid-cols-[10rem_1fr]"
    >
      <h2 id="cv-h" className="headline pt-1 text-lg">
        Import from CV
      </h2>
      <div>
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void read(e.dataTransfer.files[0]);
          }}
          className={`resume-dropzone flex cursor-pointer flex-col items-start gap-1 border border-dashed px-5 py-5 transition-colors sm:flex-row sm:items-center sm:gap-4 ${dragging ? "border-accent bg-accent-soft" : "border-line-strong hover:border-ink-3"}`}
        >
          <FileUp aria-hidden className="size-6 shrink-0 text-accent" />
          <span className="text-sm">
            <span className="font-semibold">Choose a text PDF</span> or drop it
            here.{" "}
            <span className="text-ink-3">
              Read in your browser; the file and its text are not saved. You can
              also skip upload and enter details manually below.
            </span>
          </span>
          <input
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            onChange={(e) => void read(e.target.files?.[0])}
          />
        </label>
        <div className="mt-2">
          {state.kind === "reading" && <Status>Reading the PDF…</Status>}
          {state.kind === "error" && (
            <Status tone="danger">
              {state.message} You can add facts manually below.
            </Status>
          )}
        </div>
        {state.kind === "ready" && (
          <div className="mt-3">
            {state.suggestions && (
              <div className="mb-3 flex flex-wrap items-center gap-2">
                {state.suggestions.displayName && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() =>
                      onName(state.suggestions!.displayName!.summary)
                    }
                  >
                    Use suggested name: {state.suggestions.displayName.summary}
                  </button>
                )}
                {state.suggestions.facts.length > 0 ? (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => onSuggest(state.suggestions!)}
                  >
                    Add {state.suggestions.facts.length} suggestions for review
                  </button>
                ) : (
                  <p className="text-sm text-ink-3">
                    No clear fact sections found. Select text or add facts
                    manually.
                  </p>
                )}
              </div>
            )}
            <label className="label" htmlFor="cv-text">
              Extracted text ({state.pages} page{state.pages === 1 ? "" : "s"}).
              Select a line to add it as a fact.
            </label>
            <textarea
              id="cv-text"
              readOnly
              value={state.text}
              onSelect={(e) =>
                setSelection(
                  e.currentTarget.value
                    .slice(
                      e.currentTarget.selectionStart,
                      e.currentTarget.selectionEnd,
                    )
                    .trim(),
                )
              }
              className="field num h-40 text-xs leading-relaxed"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {groups.map(([group, label]) => (
                <button
                  key={group}
                  type="button"
                  className="btn btn-secondary text-[13px]"
                  disabled={!selection}
                  onClick={() => {
                    onAdd(group, selection.replace(/\s+/g, " ").slice(0, 2000));
                    setSelection("");
                  }}
                >
                  <Plus aria-hidden className="size-3.5" /> {label}
                </button>
              ))}
              <button
                type="button"
                className="btn btn-ghost text-[13px]"
                onClick={() => setState({ kind: "idle" })}
              >
                Discard text
              </button>
            </div>
            <p className="mt-2 text-xs text-mark">
              Facts added from your CV stay unconfirmed until you tick Confirm.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
