"use client";

import { useState, type ReactNode } from "react";
import {
  Briefcase,
  Check,
  Edit3,
  ExternalLink,
  FolderGit2,
  GraduationCap,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { Evidence } from "../src/domain/contracts";
import type { ResumeGroup } from "../src/resume/suggest";
import { Monogram, OverlapMotif } from "./ui";
import {
  formatEducationSummary,
  formatExperienceSummary,
  formatProjectSummary,
  parseEducationSummary,
  parseExperienceSummary,
  parseProjectSummary,
  type EducationDraft,
  type ExperienceDraft,
  type ProjectDraft,
} from "../src/profile/structured";

export type EvidenceRow = {
  id: string;
  summary: string;
  origin: Evidence["origin"];
  quality: Evidence["quality"];
  locator?: string;
};

export type ResumeImportSummary = {
  counts: Record<ResumeGroup, number>;
  autoFilledName?: string;
  conflictingName?: string;
  summaryContext?: string;
  suggestedRoles: string[];
  suggestedIndustries: string[];
  noUsableFacts?: boolean;
};

function ProvenancePill({
  row,
  sample = false,
}: {
  row: EvidenceRow;
  sample?: boolean;
}) {
  if (sample) return null;
  const sourceLabel =
    row.origin === "cv"
      ? "From CV"
      : row.origin === "public"
        ? "Sample fact"
        : "Added by you";
  const confirmed = row.quality === "confirmed";
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
          confirmed
            ? "bg-accent-soft text-accent"
            : "border border-dashed border-mark/40 bg-paper text-mark"
        }`}
      >
        {confirmed ? (
          <>
            <Check aria-hidden className="size-3" />
            Confirmed
          </>
        ) : (
          "Pending review"
        )}
      </span>
      <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-ink-3">
        {sourceLabel}
      </span>
    </div>
  );
}

export function ProfileOverviewCard({
  name,
  headline,
  roles,
  cities,
  remoteOk,
  goal,
  confirmedCount,
  pendingCount,
  updatedAt,
  isReadOnlySample,
  editingPreferences,
  onEditPreferences,
  onSwitchToPersonal,
}: {
  name: string;
  headline: string;
  roles: string[];
  cities: string[];
  remoteOk: boolean;
  goal: string;
  confirmedCount: number;
  pendingCount: number;
  updatedAt?: string;
  isReadOnlySample: boolean;
  editingPreferences?: boolean;
  onEditPreferences?: () => void;
  onSwitchToPersonal?: () => void;
}) {
  const goalLabels: Record<string, string> = {
    internship: "Internship opportunity",
    networking: "Networking & team intro",
    advice: "Engineering advice",
    learning: "Learning about this space",
    collaboration: "Open-source / collaboration",
    full_time: "Full-time outreach",
    exploratory: "Exploratory conversation",
  };
  const locationSummary = [
    remoteOk ? "Remote open" : undefined,
    cities.length > 0 ? cities.join(" · ") : undefined,
  ]
    .filter(Boolean)
    .join(" · ");

  const hasIdentity = Boolean(
    name.trim() || headline || roles.length > 0 || isReadOnlySample,
  );

  if (!hasIdentity) {
    return (
      <section
        aria-label="Profile overview"
        className="rounded-[1.5rem] bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            <Monogram name="Your Name" size={48} />
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-3">
                <OverlapMotif size={15} />
                Your profile
              </p>
              <h2 className="headline mt-0.5 text-xl text-ink">
                Create your profile
              </h2>
              <p className="mt-0.5 text-xs text-ink-2">
                Import a resume PDF locally to prefill your background, or set
                up preferences manually.
              </p>
            </div>
          </div>
          {onEditPreferences && (
            <button
              type="button"
              onClick={onEditPreferences}
              className="btn btn-secondary min-h-9 px-3 text-xs"
            >
              <Edit3 aria-hidden className="size-3.5" />
              {editingPreferences ? "Close setup" : "Set up manually"}
            </button>
          )}
        </div>
      </section>
    );
  }

  const displayTitle = isReadOnlySample
    ? name.replace(/^Synthetic candidate\s*·\s*/i, "") || name
    : name.trim() || "Personal profile";

  return (
    <section
      aria-label="Profile overview"
      className="featured-founder-card p-5 sm:p-6"
    >
      <div className="featured-founder-rings" aria-hidden="true" />
      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-xs font-medium text-white/80">
          <OverlapMotif size={16} tone="inverse" />
          {isReadOnlySample ? "Read-only sample" : "Your profile"}
        </span>
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="num rounded-full bg-white/15 px-2.5 py-0.5 font-medium text-white ring-1 ring-white/15">
            {confirmedCount} confirmed
          </span>
          {pendingCount > 0 && (
            <span className="num rounded-full bg-amber-300/20 px-2.5 py-0.5 font-medium text-amber-100 ring-1 ring-amber-200/30">
              {pendingCount} pending review
            </span>
          )}
          {updatedAt && !isReadOnlySample && (
            <span className="num text-white/70">
              Saved {updatedAt.slice(0, 10)}
            </span>
          )}
        </div>
      </div>

      <div className="featured-founder-divider relative my-3.5" />

      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3.5">
          <Monogram name={displayTitle} size={50} tone="inverse" />
          <div className="min-w-0">
            <h2 className="font-serif text-[1.5rem] leading-[1.1] font-normal tracking-[-0.02em] text-white sm:text-[1.75rem]">
              {displayTitle}
            </h2>
            {headline && (
              <p className="mt-1 max-w-xl text-sm leading-snug text-white/85">
                {headline}
              </p>
            )}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs text-white/80">
              {roles.map((role) => (
                <span
                  key={role}
                  className="rounded-full bg-white/14 px-2.5 py-0.5 font-medium text-white ring-1 ring-white/15"
                >
                  {role}
                </span>
              ))}
              <span className="text-white/75">
                {[goalLabels[goal] ?? goal, locationSummary]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </div>
          </div>
        </div>

        <div className="relative flex flex-wrap items-center gap-2">
          {isReadOnlySample && onSwitchToPersonal ? (
            <button
              type="button"
              onClick={onSwitchToPersonal}
              className="btn btn-featured-primary min-h-9 px-3 text-xs"
            >
              Switch to Personal profile
            </button>
          ) : (
            onEditPreferences && (
              <button
                type="button"
                onClick={onEditPreferences}
                className="btn btn-featured-secondary min-h-9 px-3 text-xs"
              >
                <Edit3 aria-hidden className="size-3.5" />
                {editingPreferences ? "Done editing" : "Edit preferences"}
              </button>
            )
          )}
        </div>
      </div>
    </section>
  );
}

export function SectionCard({
  id,
  title,
  description,
  icon,
  action,
  children,
}: {
  id?: string;
  eyebrow?: string;
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} className="workspace-panel scroll-mt-20 !p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {icon}
          <h2
            title={description}
            className="headline text-base text-ink sm:text-lg"
          >
            {title}
          </h2>
        </div>
        {action}
      </div>
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

export function ProjectSection({
  rows,
  disabled,
  onSave,
  onToggleConfirm,
  onRemove,
}: {
  rows: EvidenceRow[];
  disabled: boolean;
  onSave: (summary: string, confirmed: boolean, existingId?: string) => void;
  onToggleConfirm: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<ProjectDraft>({
    name: "",
    description: "",
    technologies: "",
    contribution: "",
    outcome: "",
    link: "",
  });
  const [confirmOnSave, setConfirmOnSave] = useState(true);
  const [error, setError] = useState("");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  function openNew() {
    setDraft({
      name: "",
      description: "",
      technologies: "",
      contribution: "",
      outcome: "",
      link: "",
    });
    setConfirmOnSave(true);
    setError("");
    setEditingId("new");
  }

  function openEdit(row: EvidenceRow) {
    setDraft(parseProjectSummary(row.summary));
    setConfirmOnSave(row.quality === "confirmed");
    setError("");
    setEditingId(row.id);
  }

  function submit() {
    if (!draft.name.trim() && !draft.description.trim()) {
      setError("Add a project name and a short summary of what you built.");
      return;
    }
    if (!draft.description.trim()) {
      setError("Describe what you built or solved so drafts can ground in it.");
      return;
    }
    const formatted = formatProjectSummary(draft);
    onSave(
      formatted,
      confirmOnSave,
      editingId === "new" ? undefined : (editingId ?? undefined),
    );
    setEditingId(null);
    setError("");
  }

  return (
    <SectionCard
      id="section-projects"
      eyebrow="Projects"
      title="Projects"
      description="Highlight concrete software, research, or coursework builds. Confirmed projects anchor ranking explanations and founder emails."
      icon={<FolderGit2 aria-hidden className="size-4 text-accent" />}
      action={
        !disabled &&
        editingId === null && (
          <button
            type="button"
            onClick={openNew}
            className="btn btn-secondary min-h-9 px-3 text-xs"
          >
            <Plus aria-hidden className="size-3.5" />
            Add project
          </button>
        )
      }
    >
      {rows.length === 0 && editingId === null ? (
        <p className="py-1.5 text-xs text-ink-3">No projects added yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((row) => {
            const parsed = parseProjectSummary(row.summary);
            const title = parsed.name || "Project";
            const descText = parsed.description || row.summary;
            const hasExtra = Boolean(parsed.contribution || parsed.outcome);
            const isLongDesc =
              descText.length > 120 ||
              (row.quality === "confirmed" && hasExtra);
            const isExpanded = Boolean(expandedIds[row.id]);
            const shownDesc =
              descText.length > 120 && !isExpanded
                ? `${descText.slice(0, 118).trimEnd()}…`
                : descText;
            const showExtraDetails = row.quality === "pending" || isExpanded;
            const stackItems = parsed.technologies
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);

            if (editingId === row.id) {
              return (
                <li key={row.id} className="py-3">
                  <ProjectEditorForm
                    title={`Edit ${title}`}
                    draft={draft}
                    setDraft={setDraft}
                    confirmOnSave={confirmOnSave}
                    setConfirmOnSave={setConfirmOnSave}
                    error={error}
                    onSubmit={submit}
                    onCancel={() => setEditingId(null)}
                  />
                </li>
              );
            }

            return (
              <li key={row.id} className="py-3.5 first:pt-1 last:pb-1">
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <Monogram name={title} size={32} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-ink">{title}</h3>
                        <ProvenancePill row={row} sample={disabled} />
                      </div>
                      <p className="mt-1 text-sm leading-relaxed text-ink-2">
                        {shownDesc}
                        {isLongDesc && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedIds((prev) => ({
                                ...prev,
                                [row.id]: !prev[row.id],
                              }))
                            }
                            aria-expanded={isExpanded}
                            className="ml-1.5 inline text-xs font-medium text-accent underline underline-offset-2"
                          >
                            {isExpanded ? "Show less" : "Show more"}
                          </button>
                        )}
                      </p>
                      {showExtraDetails && parsed.contribution && (
                        <p className="mt-1.5 text-xs text-ink-2">
                          <span className="font-semibold text-ink-3">
                            Contribution:{" "}
                          </span>
                          {parsed.contribution}
                        </p>
                      )}
                      {showExtraDetails && parsed.outcome && (
                        <p className="mt-1 text-xs text-ink-2">
                          <span className="font-semibold text-ink-3">
                            Outcome:{" "}
                          </span>
                          {parsed.outcome}
                        </p>
                      )}
                      {stackItems.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {stackItems.map((tech) => (
                            <span
                              key={tech}
                              className="rounded-md border border-line bg-paper px-2 py-0.5 text-[11px] font-medium text-ink-2"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      )}
                      {parsed.link && (
                        <a
                          href={
                            /^https?:\/\//i.test(parsed.link)
                              ? parsed.link
                              : `https://${parsed.link}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex max-w-full items-center gap-1 break-all text-xs font-medium text-accent underline underline-offset-2"
                        >
                          {parsed.link}
                          <ExternalLink
                            aria-hidden
                            className="size-3 shrink-0"
                          />
                        </a>
                      )}
                    </div>
                  </div>

                  {!disabled && (
                    <div className="flex shrink-0 flex-wrap items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleConfirm(row.id)}
                        aria-label={
                          row.quality === "confirmed"
                            ? `Set pending review for ${title}`
                            : `Confirm ${title}`
                        }
                        className={`btn min-h-9 px-2.5 text-xs ${
                          row.quality === "confirmed"
                            ? "btn-ghost text-ink-2"
                            : "btn-secondary border-accent/40 text-accent"
                        }`}
                      >
                        <Check aria-hidden className="size-3.5" />
                        {row.quality === "confirmed"
                          ? "Set pending"
                          : "Confirm"}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(row)}
                        aria-label={`Edit ${title}`}
                        className="btn btn-ghost min-h-9 px-2.5 text-xs"
                      >
                        <Edit3 aria-hidden className="size-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemove(row.id)}
                        aria-label={`Remove ${title}`}
                        className="btn btn-ghost min-h-9 px-2.5 text-xs text-danger hover:bg-danger-soft"
                      >
                        <Trash2 aria-hidden className="size-3.5" />
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editingId === "new" && (
        <div className="mt-3">
          <ProjectEditorForm
            title="New project"
            draft={draft}
            setDraft={setDraft}
            confirmOnSave={confirmOnSave}
            setConfirmOnSave={setConfirmOnSave}
            error={error}
            onSubmit={submit}
            onCancel={() => setEditingId(null)}
          />
        </div>
      )}
    </SectionCard>
  );
}

function ProjectEditorForm({
  title,
  draft,
  setDraft,
  confirmOnSave,
  setConfirmOnSave,
  error,
  onSubmit,
  onCancel,
}: {
  title: string;
  draft: ProjectDraft;
  setDraft: (next: ProjectDraft) => void;
  confirmOnSave: boolean;
  setConfirmOnSave: (next: boolean) => void;
  error: string;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="rounded-xl border border-accent/40 bg-paper p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close project editor"
          className="btn btn-ghost min-h-8 px-2 text-xs"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="proj-name" className="label">
            Project name
          </label>
          <input
            id="proj-name"
            type="text"
            className="field text-sm"
            value={draft.name}
            placeholder="e.g. TracePulse"
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="proj-tech" className="label">
            Technologies used
          </label>
          <input
            id="proj-tech"
            type="text"
            className="field text-sm"
            value={draft.technologies}
            placeholder="e.g. TypeScript, React, Docker"
            onChange={(e) =>
              setDraft({ ...draft, technologies: e.target.value })
            }
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="proj-desc" className="label">
            What you built (description)
          </label>
          <textarea
            id="proj-desc"
            rows={2}
            className="field min-h-20 py-2 text-sm"
            value={draft.description}
            placeholder="e.g. Built a browser-first latency dashboard and alert router for containerized microservices"
            onChange={(e) =>
              setDraft({ ...draft, description: e.target.value })
            }
          />
        </div>
        <div>
          <label htmlFor="proj-contrib" className="label">
            Your role / contribution
          </label>
          <input
            id="proj-contrib"
            type="text"
            className="field text-sm"
            value={draft.contribution}
            placeholder="e.g. Owned frontend architecture & worker queue"
            onChange={(e) =>
              setDraft({ ...draft, contribution: e.target.value })
            }
          />
        </div>
        <div>
          <label htmlFor="proj-outcome" className="label">
            Outcome (optional)
          </label>
          <input
            id="proj-outcome"
            type="text"
            className="field text-sm"
            value={draft.outcome ?? ""}
            placeholder="e.g. Cut alert triage time by 40%"
            onChange={(e) => setDraft({ ...draft, outcome: e.target.value })}
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="proj-link" className="label">
            GitHub or project link (optional)
          </label>
          <input
            id="proj-link"
            type="url"
            className="field text-sm"
            value={draft.link ?? ""}
            placeholder="https://github.com/username/project"
            onChange={(e) => setDraft({ ...draft, link: e.target.value })}
          />
        </div>
      </div>

      <label className="mt-3 flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium text-ink-2">
        <input
          type="checkbox"
          checked={confirmOnSave}
          onChange={(e) => setConfirmOnSave(e.target.checked)}
          className="size-4 accent-[var(--accent)]"
        />
        Confirm for ranking &amp; founder outreach drafts
      </label>

      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-danger">
          {error}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onSubmit}
          className="btn btn-primary min-h-10 px-4 text-xs sm:text-sm"
        >
          Save project
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="btn btn-secondary min-h-10 px-3 text-xs sm:text-sm"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

export function ExperienceSection({
  rows,
  disabled,
  onSave,
  onToggleConfirm,
  onRemove,
}: {
  rows: EvidenceRow[];
  disabled: boolean;
  onSave: (summary: string, confirmed: boolean, existingId?: string) => void;
  onToggleConfirm: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<ExperienceDraft>({
    organisation: "",
    role: "",
    startDate: "",
    endDate: "",
    current: false,
    description: "",
  });
  const [confirmOnSave, setConfirmOnSave] = useState(true);
  const [error, setError] = useState("");

  function openNew() {
    setDraft({
      organisation: "",
      role: "",
      startDate: "",
      endDate: "",
      current: false,
      description: "",
    });
    setConfirmOnSave(true);
    setError("");
    setEditingId("new");
  }

  function openEdit(row: EvidenceRow) {
    setDraft(parseExperienceSummary(row.summary));
    setConfirmOnSave(row.quality === "confirmed");
    setError("");
    setEditingId(row.id);
  }

  function submit() {
    if (!draft.organisation.trim() || !draft.role.trim()) {
      setError("Enter both the organisation name and your role or title.");
      return;
    }
    const formatted = formatExperienceSummary(draft);
    onSave(
      formatted,
      confirmOnSave,
      editingId === "new" ? undefined : (editingId ?? undefined),
    );
    setEditingId(null);
    setError("");
  }

  return (
    <SectionCard
      id="section-experience"
      eyebrow="Experience"
      title="Experience"
      description="Optional for students — internships, part-time engineering roles, research assistantships, or team leads."
      icon={<Briefcase aria-hidden className="size-4 text-accent" />}
      action={
        !disabled &&
        editingId === null && (
          <button
            type="button"
            onClick={openNew}
            className="btn btn-secondary min-h-9 px-3 text-xs"
          >
            <Plus aria-hidden className="size-3.5" />
            Add experience
          </button>
        )
      }
    >
      {rows.length === 0 && editingId === null ? (
        <p className="py-1.5 text-xs text-ink-3">
          <strong className="font-medium text-ink-2">
            No work experience listed
          </strong>{" "}
          — internships are optional.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((row) => {
            const parsed = parseExperienceSummary(row.summary);
            const heading = parsed.role
              ? `${parsed.role}${parsed.organisation ? ` at ${parsed.organisation}` : ""}`
              : parsed.organisation || row.summary;
            const dateLabel = parsed.startDate
              ? `${parsed.startDate}${parsed.current ? "–Present" : parsed.endDate ? `–${parsed.endDate}` : ""}`
              : parsed.current
                ? "Present"
                : "";

            if (editingId === row.id) {
              return (
                <li key={row.id} className="py-3">
                  <ExperienceEditorForm
                    title={`Edit ${heading}`}
                    draft={draft}
                    setDraft={setDraft}
                    confirmOnSave={confirmOnSave}
                    setConfirmOnSave={setConfirmOnSave}
                    error={error}
                    onSubmit={submit}
                    onCancel={() => setEditingId(null)}
                  />
                </li>
              );
            }

            return (
              <li key={row.id} className="py-3 first:pt-1 last:pb-1">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-ink">{heading}</h3>
                      {dateLabel && (
                        <span className="num text-xs text-ink-3">
                          {dateLabel}
                        </span>
                      )}
                      <ProvenancePill row={row} sample={disabled} />
                    </div>
                    {parsed.description && (
                      <p className="mt-1 text-sm text-ink-2">
                        {parsed.description}
                      </p>
                    )}
                  </div>
                  {!disabled && (
                    <div className="flex shrink-0 flex-wrap items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleConfirm(row.id)}
                        aria-label={
                          row.quality === "confirmed"
                            ? `Set pending review for ${heading}`
                            : `Confirm ${heading}`
                        }
                        className={`btn min-h-9 px-2.5 text-xs ${
                          row.quality === "confirmed"
                            ? "btn-ghost text-ink-2"
                            : "btn-secondary border-accent/40 text-accent"
                        }`}
                      >
                        <Check aria-hidden className="size-3.5" />
                        {row.quality === "confirmed"
                          ? "Set pending"
                          : "Confirm"}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(row)}
                        aria-label={`Edit ${heading}`}
                        className="btn btn-ghost min-h-9 px-2.5 text-xs"
                      >
                        <Edit3 aria-hidden className="size-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemove(row.id)}
                        aria-label={`Remove ${heading}`}
                        className="btn btn-ghost min-h-9 px-2.5 text-xs text-danger hover:bg-danger-soft"
                      >
                        <Trash2 aria-hidden className="size-3.5" />
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editingId === "new" && (
        <div className="mt-3">
          <ExperienceEditorForm
            title="New experience"
            draft={draft}
            setDraft={setDraft}
            confirmOnSave={confirmOnSave}
            setConfirmOnSave={setConfirmOnSave}
            error={error}
            onSubmit={submit}
            onCancel={() => setEditingId(null)}
          />
        </div>
      )}
    </SectionCard>
  );
}

function ExperienceEditorForm({
  title,
  draft,
  setDraft,
  confirmOnSave,
  setConfirmOnSave,
  error,
  onSubmit,
  onCancel,
}: {
  title: string;
  draft: ExperienceDraft;
  setDraft: (next: ExperienceDraft) => void;
  confirmOnSave: boolean;
  setConfirmOnSave: (next: boolean) => void;
  error: string;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="rounded-xl border border-accent/40 bg-paper p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close experience editor"
          className="btn btn-ghost min-h-8 px-2 text-xs"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="exp-org" className="label">
            Organisation
          </label>
          <input
            id="exp-org"
            type="text"
            className="field text-sm"
            value={draft.organisation}
            placeholder="e.g. Acme Cloud"
            onChange={(e) =>
              setDraft({ ...draft, organisation: e.target.value })
            }
          />
        </div>
        <div>
          <label htmlFor="exp-role" className="label">
            Role / title
          </label>
          <input
            id="exp-role"
            type="text"
            className="field text-sm"
            value={draft.role}
            placeholder="e.g. Frontend Engineering Intern"
            onChange={(e) => setDraft({ ...draft, role: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="exp-start" className="label">
            Start date
          </label>
          <input
            id="exp-start"
            type="text"
            className="field text-sm"
            value={draft.startDate ?? ""}
            placeholder="e.g. May 2025"
            onChange={(e) => setDraft({ ...draft, startDate: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="exp-end" className="label">
            End date
          </label>
          <input
            id="exp-end"
            type="text"
            disabled={Boolean(draft.current)}
            className="field text-sm disabled:bg-sunk disabled:text-ink-3"
            value={draft.current ? "Present" : (draft.endDate ?? "")}
            placeholder="e.g. Jul 2025"
            onChange={(e) => setDraft({ ...draft, endDate: e.target.value })}
          />
        </div>
        <div className="sm:col-span-2">
          <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium text-ink-2">
            <input
              type="checkbox"
              checked={Boolean(draft.current)}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  current: e.target.checked,
                  endDate: e.target.checked ? "" : draft.endDate,
                })
              }
              className="size-4 accent-[var(--accent)]"
            />
            Currently working here
          </label>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="exp-desc" className="label">
            Short description (optional)
          </label>
          <textarea
            id="exp-desc"
            rows={2}
            className="field min-h-16 py-2 text-sm"
            value={draft.description ?? ""}
            placeholder="e.g. Shipped billing webhook retries and reduced checkout timeout errors"
            onChange={(e) =>
              setDraft({ ...draft, description: e.target.value })
            }
          />
        </div>
      </div>

      <label className="mt-3 flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium text-ink-2">
        <input
          type="checkbox"
          checked={confirmOnSave}
          onChange={(e) => setConfirmOnSave(e.target.checked)}
          className="size-4 accent-[var(--accent)]"
        />
        Confirm for ranking &amp; founder outreach drafts
      </label>

      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-danger">
          {error}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onSubmit}
          className="btn btn-primary min-h-10 px-4 text-xs sm:text-sm"
        >
          Save experience
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="btn btn-secondary min-h-10 px-3 text-xs sm:text-sm"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

export function EducationSection({
  rows,
  disabled,
  onSave,
  onToggleConfirm,
  onRemove,
}: {
  rows: EvidenceRow[];
  disabled: boolean;
  onSave: (summary: string, confirmed: boolean, existingId?: string) => void;
  onToggleConfirm: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<EducationDraft>({
    institution: "",
    degree: "",
    field: "",
    startYear: "",
    endYear: "",
    current: true,
  });
  const [confirmOnSave, setConfirmOnSave] = useState(true);
  const [error, setError] = useState("");

  function openNew() {
    setDraft({
      institution: "",
      degree: "",
      field: "",
      startYear: "",
      endYear: "",
      current: true,
    });
    setConfirmOnSave(true);
    setError("");
    setEditingId("new");
  }

  function openEdit(row: EvidenceRow) {
    setDraft(parseEducationSummary(row.summary));
    setConfirmOnSave(row.quality === "confirmed");
    setError("");
    setEditingId(row.id);
  }

  function submit() {
    if (!draft.institution.trim()) {
      setError("Enter your university, college, or school name.");
      return;
    }
    if (!draft.degree.trim() && !draft.field.trim()) {
      setError("Add your degree or field of study.");
      return;
    }
    const formatted = formatEducationSummary(draft);
    onSave(
      formatted,
      confirmOnSave,
      editingId === "new" ? undefined : (editingId ?? undefined),
    );
    setEditingId(null);
    setError("");
  }

  return (
    <SectionCard
      id="section-education"
      eyebrow="Education"
      title="Education"
      description="Matched against founder alumni links only when verified. Keep institution names clean and accurate."
      icon={<GraduationCap aria-hidden className="size-4 text-accent" />}
      action={
        !disabled &&
        editingId === null && (
          <button
            type="button"
            onClick={openNew}
            className="btn btn-secondary min-h-9 px-3 text-xs"
          >
            <Plus aria-hidden className="size-3.5" />
            Add education
          </button>
        )
      }
    >
      {rows.length === 0 && editingId === null ? (
        <p className="py-1.5 text-xs text-ink-3">No education added yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((row) => {
            const parsed = parseEducationSummary(row.summary);
            const prog =
              parsed.degree && parsed.field
                ? `${parsed.degree} — ${parsed.field}`
                : parsed.degree || parsed.field || "Study program";
            const years =
              parsed.startYear && parsed.endYear
                ? `${parsed.startYear}–${parsed.endYear}`
                : parsed.endYear || parsed.startYear || "";

            if (editingId === row.id) {
              return (
                <li key={row.id} className="py-3">
                  <EducationEditorForm
                    title={`Edit ${parsed.institution || "education"}`}
                    draft={draft}
                    setDraft={setDraft}
                    confirmOnSave={confirmOnSave}
                    setConfirmOnSave={setConfirmOnSave}
                    error={error}
                    onSubmit={submit}
                    onCancel={() => setEditingId(null)}
                  />
                </li>
              );
            }

            return (
              <li key={row.id} className="py-3 first:pt-1 last:pb-1">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-ink">
                        {parsed.institution || row.summary}
                      </h3>
                      {parsed.current && (
                        <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-[11px] font-medium text-ink-2">
                          Currently studying
                        </span>
                      )}
                      <ProvenancePill row={row} sample={disabled} />
                    </div>
                    <p className="mt-1 text-sm text-ink-2">
                      {prog}
                      {years ? (
                        <span className="num text-ink-3"> ({years})</span>
                      ) : null}
                    </p>
                  </div>
                  {!disabled && (
                    <div className="flex shrink-0 flex-wrap items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleConfirm(row.id)}
                        aria-label={
                          row.quality === "confirmed"
                            ? `Set pending review for ${parsed.institution || "education"}`
                            : `Confirm ${parsed.institution || "education"}`
                        }
                        className={`btn min-h-9 px-2.5 text-xs ${
                          row.quality === "confirmed"
                            ? "btn-ghost text-ink-2"
                            : "btn-secondary border-accent/40 text-accent"
                        }`}
                      >
                        <Check aria-hidden className="size-3.5" />
                        {row.quality === "confirmed"
                          ? "Set pending"
                          : "Confirm"}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(row)}
                        aria-label={`Edit ${parsed.institution || "education"}`}
                        className="btn btn-ghost min-h-9 px-2.5 text-xs"
                      >
                        <Edit3 aria-hidden className="size-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemove(row.id)}
                        aria-label={`Remove ${parsed.institution || "education"}`}
                        className="btn btn-ghost min-h-9 px-2.5 text-xs text-danger hover:bg-danger-soft"
                      >
                        <Trash2 aria-hidden className="size-3.5" />
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editingId === "new" && (
        <div className="mt-3">
          <EducationEditorForm
            title="New education"
            draft={draft}
            setDraft={setDraft}
            confirmOnSave={confirmOnSave}
            setConfirmOnSave={setConfirmOnSave}
            error={error}
            onSubmit={submit}
            onCancel={() => setEditingId(null)}
          />
        </div>
      )}
    </SectionCard>
  );
}

function EducationEditorForm({
  title,
  draft,
  setDraft,
  confirmOnSave,
  setConfirmOnSave,
  error,
  onSubmit,
  onCancel,
}: {
  title: string;
  draft: EducationDraft;
  setDraft: (next: EducationDraft) => void;
  confirmOnSave: boolean;
  setConfirmOnSave: (next: boolean) => void;
  error: string;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="rounded-xl border border-accent/40 bg-paper p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close education editor"
          className="btn btn-ghost min-h-8 px-2 text-xs"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="edu-inst" className="label">
            Institution
          </label>
          <input
            id="edu-inst"
            type="text"
            className="field text-sm"
            value={draft.institution}
            placeholder="e.g. Anna University, Chennai"
            onChange={(e) =>
              setDraft({ ...draft, institution: e.target.value })
            }
          />
        </div>
        <div>
          <label htmlFor="edu-degree" className="label">
            Degree
          </label>
          <input
            id="edu-degree"
            type="text"
            className="field text-sm"
            value={draft.degree}
            placeholder="e.g. B.Tech"
            onChange={(e) => setDraft({ ...draft, degree: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="edu-field" className="label">
            Field of study
          </label>
          <input
            id="edu-field"
            type="text"
            className="field text-sm"
            value={draft.field}
            placeholder="e.g. Computer Science"
            onChange={(e) => setDraft({ ...draft, field: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="edu-start" className="label">
            Start year
          </label>
          <input
            id="edu-start"
            type="text"
            inputMode="numeric"
            className="field num text-sm"
            value={draft.startYear ?? ""}
            placeholder="e.g. 2025"
            onChange={(e) => setDraft({ ...draft, startYear: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="edu-end" className="label">
            Graduation / expected year
          </label>
          <input
            id="edu-end"
            type="text"
            inputMode="numeric"
            className="field num text-sm"
            value={draft.endYear ?? ""}
            placeholder="e.g. 2029"
            onChange={(e) => setDraft({ ...draft, endYear: e.target.value })}
          />
        </div>
        <div className="sm:col-span-2">
          <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium text-ink-2">
            <input
              type="checkbox"
              checked={Boolean(draft.current)}
              onChange={(e) =>
                setDraft({ ...draft, current: e.target.checked })
              }
              className="size-4 accent-[var(--accent)]"
            />
            Currently studying here
          </label>
        </div>
      </div>

      <label className="mt-3 flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium text-ink-2">
        <input
          type="checkbox"
          checked={confirmOnSave}
          onChange={(e) => setConfirmOnSave(e.target.checked)}
          className="size-4 accent-[var(--accent)]"
        />
        Confirm for ranking &amp; founder outreach drafts
      </label>

      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-danger">
          {error}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onSubmit}
          className="btn btn-primary min-h-10 px-4 text-xs sm:text-sm"
        >
          Save education
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="btn btn-secondary min-h-10 px-3 text-xs sm:text-sm"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

function pluralLabel(count: number, singular: string, plural: string): string {
  return count === 0
    ? `No ${plural} detected`
    : `${count} ${count === 1 ? singular : plural} detected`;
}

export function ResumeImportSection({
  disabled,
  currentDisplayName,
  importSummary,
  pendingCount,
  selectedRoles,
  selectedIndustries,
  error,
  reading,
  onFile,
  onResolveConflictingName,
  onAddSuggestedRole,
  onAddSuggestedIndustry,
  onDiscardImport,
  onConfirmAllPending,
  rawText,
}: {
  disabled: boolean;
  currentDisplayName: string;
  importSummary?: ResumeImportSummary;
  pendingCount: number;
  selectedRoles: string[];
  selectedIndustries: string[];
  error?: string;
  reading: boolean;
  onFile: (file: File) => void;
  onResolveConflictingName: (accept: boolean) => void;
  onAddSuggestedRole: (role: string) => void;
  onAddSuggestedIndustry: (industry: string) => void;
  onDiscardImport: () => void;
  onConfirmAllPending: () => void;
  rawText?: string;
}) {
  const [reviewedAll, setReviewedAll] = useState(false);

  const firstPopulatedHref = importSummary
    ? importSummary.counts.skills > 0
      ? "#section-skills"
      : importSummary.counts.projects > 0
        ? "#section-projects"
        : importSummary.counts.employers > 0
          ? "#section-experience"
          : importSummary.counts.education > 0
            ? "#section-education"
            : "#section-preferences"
    : "#section-skills";

  return (
    <section id="section-resume" className="workspace-panel scroll-mt-20 !p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <span className="inline-flex items-center gap-2">
            <Sparkles aria-hidden className="size-4 text-accent" />
            <h2 className="headline text-base text-ink sm:text-lg">
              Import resume
            </h2>
          </span>
          <span className="text-xs text-ink-3">
            PDF or TXT · browser-local only, never stored
          </span>
        </div>
        <label
          className={`btn btn-secondary min-h-9 cursor-pointer px-3 text-xs sm:text-sm ${
            disabled || reading ? "pointer-events-none opacity-50" : ""
          }`}
        >
          {reading ? "Reading file…" : "Upload PDF or TXT"}
          <input
            type="file"
            accept=".pdf,.txt,application/pdf,text/plain"
            disabled={disabled || reading}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                setReviewedAll(false);
                onFile(file);
              }
              event.currentTarget.value = "";
            }}
            className="sr-only"
          />
        </label>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-2.5 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
        >
          {error}
        </p>
      )}

      {importSummary && pendingCount === 0 && !importSummary.noUsableFacts && (
        <details className="mt-3 rounded-xl border border-line bg-paper px-3.5 py-2.5 text-xs">
          <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 font-medium text-ink">
            <span>
              Resume reviewed ·{" "}
              <span className="font-normal text-ink-2">
                {pluralLabel(importSummary.counts.skills, "skill", "skills")},{" "}
                {pluralLabel(
                  importSummary.counts.projects,
                  "project",
                  "projects",
                )}
                ,{" "}
                {pluralLabel(
                  importSummary.counts.education,
                  "education",
                  "education",
                )}
              </span>
            </span>
            <span className="text-accent">Details</span>
          </summary>
          <div className="mt-2.5 space-y-2 border-t border-line pt-2.5 text-ink-2">
            {importSummary.summaryContext && (
              <p className="leading-relaxed">{importSummary.summaryContext}</p>
            )}
            {rawText && (
              <details>
                <summary className="cursor-pointer font-medium text-ink-3 hover:text-ink">
                  Inspect extracted text (memory only)
                </summary>
                <textarea
                  aria-label="Extracted text"
                  readOnly
                  rows={4}
                  value={rawText}
                  className="field mt-2 min-h-20 bg-surface font-mono text-[11px] text-ink-2"
                />
              </details>
            )}
          </div>
        </details>
      )}

      {importSummary && (pendingCount > 0 || importSummary.noUsableFacts) && (
        <div className="mt-3 space-y-2.5 border-t border-line pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <h3 className="text-sm font-semibold text-ink">
                Resume imported
              </h3>
              <span className="text-xs text-ink-3">
                {importSummary.noUsableFacts
                  ? "No structured sections matched automatically."
                  : "Review pending items below before saving."}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setReviewedAll(false);
                onDiscardImport();
              }}
              className="btn btn-ghost min-h-8 px-2 text-xs text-danger hover:bg-danger-soft"
            >
              Discard imported suggestions
            </button>
          </div>

          <ul
            aria-label="Imported counts"
            className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-2"
          >
            {importSummary.autoFilledName && (
              <li>
                Name:{" "}
                <strong className="text-ink">
                  {importSummary.autoFilledName}
                </strong>
              </li>
            )}
            <li>
              {pluralLabel(importSummary.counts.skills, "skill", "skills")}
            </li>
            <li>
              {pluralLabel(
                importSummary.counts.projects,
                "project",
                "projects",
              )}
            </li>
            <li>
              {pluralLabel(
                importSummary.counts.education,
                "education entry",
                "education entries",
              )}
            </li>
            <li>
              {pluralLabel(
                importSummary.counts.employers,
                "employment entry",
                "employment entries",
              )}
            </li>
            {importSummary.counts.interests > 0 && (
              <li>
                {pluralLabel(
                  importSummary.counts.interests,
                  "interest",
                  "interests",
                )}
              </li>
            )}
          </ul>

          {importSummary.conflictingName && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-mark/40 bg-surface px-3 py-2.5 text-xs">
              <span className="text-ink-2">
                Resume lists name{" "}
                <strong className="text-ink">
                  {importSummary.conflictingName}
                </strong>{" "}
                (current profile is{" "}
                <strong className="text-ink">{currentDisplayName}</strong>).
                Replace display name?
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onResolveConflictingName(true)}
                  className="btn btn-secondary min-h-8 px-2.5 text-xs"
                >
                  Use {importSummary.conflictingName}
                </button>
                <button
                  type="button"
                  onClick={() => onResolveConflictingName(false)}
                  className="btn btn-ghost min-h-8 px-2.5 text-xs"
                >
                  Keep current
                </button>
              </div>
            </div>
          )}

          {importSummary.summaryContext && (
            <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink-2">
              <p className="font-semibold text-ink-3">
                Resume summary (transient review context)
              </p>
              <p className="mt-0.5 leading-relaxed">
                {importSummary.summaryContext}
              </p>
            </div>
          )}

          {(importSummary.suggestedRoles.length > 0 ||
            importSummary.suggestedIndustries.length > 0) && (
            <div className="rounded-lg border border-line bg-surface px-3 py-2.5 text-xs">
              <p className="font-semibold text-ink-3">
                Optional targeting suggestions from resume statement (click to
                apply)
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {importSummary.suggestedRoles
                  .filter(
                    (role) =>
                      !selectedRoles.some(
                        (r) => r.toLowerCase() === role.toLowerCase(),
                      ),
                  )
                  .map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => onAddSuggestedRole(role)}
                      className="inline-flex min-h-8 items-center gap-1 rounded-full border border-line-strong/60 bg-paper px-2.5 font-medium text-ink hover:border-accent hover:text-accent"
                    >
                      <Plus aria-hidden className="size-3" />
                      Role: {role}
                    </button>
                  ))}
                {importSummary.suggestedIndustries
                  .filter(
                    (ind) =>
                      !selectedIndustries.some(
                        (i) => i.toLowerCase() === ind.toLowerCase(),
                      ),
                  )
                  .map((ind) => (
                    <button
                      key={ind}
                      type="button"
                      onClick={() => onAddSuggestedIndustry(ind)}
                      className="inline-flex min-h-8 items-center gap-1 rounded-full border border-line-strong/60 bg-paper px-2.5 font-medium text-ink hover:border-accent hover:text-accent"
                    >
                      <Plus aria-hidden className="size-3" />
                      Sector: {ind}
                    </button>
                  ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={firstPopulatedHref}
                className="btn btn-secondary min-h-9 px-3 text-xs"
              >
                Review imported information
              </a>
              {pendingCount > 0 && (
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-2">
                  <input
                    type="checkbox"
                    checked={reviewedAll}
                    onChange={(e) => setReviewedAll(e.target.checked)}
                    className="size-4 accent-[var(--accent)]"
                  />
                  I reviewed all imported facts
                </label>
              )}
            </div>

            {pendingCount > 0 && (
              <button
                type="button"
                disabled={!reviewedAll}
                onClick={() => {
                  onConfirmAllPending();
                  setReviewedAll(false);
                }}
                className="btn btn-primary min-h-10 px-4 text-xs sm:text-sm"
              >
                <Check aria-hidden className="size-3.5" />
                Confirm all reviewed facts
              </button>
            )}
          </div>

          {rawText && (
            <details className="border-t border-line pt-2 text-xs">
              <summary className="cursor-pointer font-medium text-ink-3 hover:text-ink">
                Inspect extracted text (memory only)
              </summary>
              <textarea
                aria-label="Extracted text"
                readOnly
                rows={4}
                value={rawText}
                className="field mt-2 min-h-20 bg-surface font-mono text-[11px] text-ink-2"
              />
            </details>
          )}
        </div>
      )}
    </section>
  );
}
