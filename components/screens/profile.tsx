"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Compass,
  Edit3,
  Lightbulb,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Wrench,
} from "lucide-react";
import {
  candidateProfileSchema,
  type CandidateProfile,
  type Evidence,
} from "../../src/domain/contracts";
import {
  parseResumeDocument,
  type ResumeDocumentResult,
} from "../../src/resume/suggest";
import {
  ACTIVE_PROFILE,
  PROFILE_CHANGE,
  catalog,
  sampleCandidates,
  workspace,
  writeLocal,
} from "../workspace";
import { clearShortlist } from "../../src/persistence/bookmarks";
import { setProfileFormDirty } from "../local-pointers";
import { ProfileSwitcher } from "../profile-switcher";
import { ErrorNotice, Loading, Notice, PageHeader, Status } from "../ui";
import { PendingChipTray, SearchableMultiSelect } from "../profile-controls";
import {
  EducationSection,
  ExperienceSection,
  ProfileOverviewCard,
  ProjectSection,
  ResumeImportSection,
  SectionCard,
  type EvidenceRow,
  type ResumeImportSummary,
} from "../profile-editors";
import {
  CITY_OPTIONS,
  INDUSTRY_OPTIONS,
  INTEREST_OPTIONS,
  ROLE_OPTIONS,
  SKILL_OPTIONS,
  addUniqueChip,
  formatSkillLabel,
  parseEducationSummary,
  parseExperienceSummary,
} from "../../src/profile/structured";

const PERSONAL_ID = "personal-candidate";

type Intent = NonNullable<CandidateProfile["preferences"]["intent"]>;

type ProfileFormState = {
  displayName: string;
  roles: string[];
  industries: string[];
  cities: string[];
  remote: boolean;
  intent: Intent;
  confirmedSkills: string[];
  pendingSkills: string[];
  confirmedInterests: string[];
  pendingInterests: string[];
  projects: EvidenceRow[];
  experience: EvidenceRow[];
  education: EvidenceRow[];
};

const emptyForm = (): ProfileFormState => ({
  displayName: "",
  roles: [],
  industries: [],
  cities: [],
  remote: true,
  intent: "internship",
  confirmedSkills: [],
  pendingSkills: [],
  confirmedInterests: [],
  pendingInterests: [],
  projects: [],
  experience: [],
  education: [],
});

function toEvidenceRow(fact: Evidence): EvidenceRow {
  return {
    id: fact.id,
    summary: fact.summary,
    origin: fact.origin,
    quality: fact.quality,
    locator: fact.locator,
  };
}

function splitChipSummaries(
  ids: string[],
  evidenceMap: Map<string, Evidence>,
  formatter?: (raw: string) => string,
): { confirmed: string[]; pending: string[] } {
  const confirmed: string[] = [];
  const pending: string[] = [];

  for (const id of ids) {
    const item = evidenceMap.get(id);
    if (!item) continue;
    const parts = item.summary.includes(",")
      ? item.summary.split(",")
      : [item.summary];
    for (const part of parts) {
      const label = formatter ? formatter(part) : part.trim();
      if (!label) continue;
      if (item.quality === "confirmed") {
        confirmed.push(label);
      } else {
        pending.push(label);
      }
    }
  }

  return {
    confirmed: [...new Set(confirmed)],
    pending: [...new Set(pending)],
  };
}

function toForm(profile: CandidateProfile): ProfileFormState {
  const evidenceMap = new Map(profile.evidence.map((e) => [e.id, e]));
  const skills = splitChipSummaries(
    profile.skills,
    evidenceMap,
    formatSkillLabel,
  );
  const interests = splitChipSummaries(profile.interests, evidenceMap);

  const mapIds = (ids: string[]): EvidenceRow[] =>
    ids
      .map((id) => evidenceMap.get(id))
      .filter((item): item is Evidence => Boolean(item))
      .map(toEvidenceRow);

  return {
    displayName: profile.displayName,
    roles: [...profile.preferences.roles],
    industries: [...profile.preferences.industries],
    cities: [...profile.preferences.cities],
    remote: profile.preferences.remote ?? false,
    intent: profile.preferences.intent ?? "internship",
    confirmedSkills: skills.confirmed,
    pendingSkills: skills.pending,
    confirmedInterests: interests.confirmed,
    pendingInterests: interests.pending,
    projects: mapIds(profile.projects),
    experience: mapIds(profile.employers),
    education: mapIds(profile.education),
  };
}

function sanitizeContractText(value: string): string {
  return value
    .replace(/[\u0000-\u001f\u007f<>]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function makeEvidence(
  id: string,
  summary: string,
  quality: Evidence["quality"],
  origin: "cv" | "user",
  locator = "Profile entry",
): Evidence {
  return {
    id,
    subject: "candidate",
    subjectId: PERSONAL_ID,
    summary: sanitizeContractText(summary).slice(0, 2000),
    origin,
    quality,
    locator: sanitizeContractText(locator).slice(0, 200) || undefined,
  };
}

function toProfile(
  form: ProfileFormState,
  existing?: CandidateProfile,
): CandidateProfile {
  const evidence: Evidence[] = [];
  const skills: string[] = [];
  const interests: string[] = [];
  const projects: string[] = [];
  const employers: string[] = [];
  const education: string[] = [];

  form.confirmedSkills.forEach((skill, idx) => {
    const id = `ev-skill-c-${idx + 1}`;
    skills.push(id);
    evidence.push(
      makeEvidence(id, skill, "confirmed", "user", "Confirmed skill"),
    );
  });
  form.pendingSkills.forEach((skill, idx) => {
    const id = `ev-skill-p-${idx + 1}`;
    skills.push(id);
    evidence.push(
      makeEvidence(id, skill, "pending", "cv", "CV skill suggestion"),
    );
  });

  form.confirmedInterests.forEach((interest, idx) => {
    const id = `ev-int-c-${idx + 1}`;
    interests.push(id);
    evidence.push(
      makeEvidence(id, interest, "confirmed", "user", "Confirmed interest"),
    );
  });
  form.pendingInterests.forEach((interest, idx) => {
    const id = `ev-int-p-${idx + 1}`;
    interests.push(id);
    evidence.push(
      makeEvidence(id, interest, "pending", "cv", "CV interest suggestion"),
    );
  });

  form.projects.forEach((row, idx) => {
    const id = `ev-proj-${idx + 1}`;
    projects.push(id);
    evidence.push(
      makeEvidence(
        id,
        row.summary,
        row.quality,
        row.origin === "public" ? "user" : row.origin,
        row.locator ?? "Profile project",
      ),
    );
  });

  form.experience.forEach((row, idx) => {
    const id = `ev-emp-${idx + 1}`;
    employers.push(id);
    evidence.push(
      makeEvidence(
        id,
        row.summary,
        row.quality,
        row.origin === "public" ? "user" : row.origin,
        row.locator ?? "Profile experience",
      ),
    );
  });

  form.education.forEach((row, idx) => {
    const id = `ev-edu-${idx + 1}`;
    education.push(id);
    evidence.push(
      makeEvidence(
        id,
        row.summary,
        row.quality,
        row.origin === "public" ? "user" : row.origin,
        row.locator ?? "Profile education",
      ),
    );
  });

  return {
    id: PERSONAL_ID,
    revision: existing ? existing.revision : 0,
    mode: "personal",
    displayName: sanitizeContractText(form.displayName).slice(0, 100),
    education,
    employers,
    skills,
    interests,
    projects,
    preferences: {
      roles: form.roles.map(sanitizeContractText).filter(Boolean),
      industries: form.industries.map(sanitizeContractText).filter(Boolean),
      cities: form.cities.map(sanitizeContractText).filter(Boolean),
      remote: form.remote,
      intent: form.intent,
    },
    evidence,
  };
}

function buildHeadline(form: ProfileFormState): string {
  const confirmedEdu = form.education.find((r) => r.quality === "confirmed");
  const confirmedExp = form.experience.find((r) => r.quality === "confirmed");
  const segments: string[] = [];

  if (confirmedExp) {
    const exp = parseExperienceSummary(confirmedExp.summary);
    if (exp.role && exp.organisation) {
      segments.push(`${exp.role} at ${exp.organisation}`);
    } else if (exp.organisation) {
      segments.push(exp.organisation);
    }
  }

  if (confirmedEdu) {
    const edu = parseEducationSummary(confirmedEdu.summary);
    const prog =
      edu.degree && edu.field
        ? `${edu.degree} in ${edu.field}`
        : edu.degree || edu.field;
    if (prog && edu.institution) {
      segments.push(
        edu.current
          ? `${prog} student at ${edu.institution}`
          : `${prog} · ${edu.institution}`,
      );
    } else if (edu.institution) {
      segments.push(edu.institution);
    }
  }

  if (segments.length === 0 && form.roles.length > 0) {
    segments.push(`Focused on ${form.roles.slice(0, 2).join(" & ")}`);
  }

  if (form.confirmedSkills.length > 0) {
    segments.push(`Builds with ${form.confirmedSkills.slice(0, 4).join(", ")}`);
  }

  return segments.join(" · ");
}

function serializeForm(form: ProfileFormState): string {
  return JSON.stringify(form);
}

function findSampleById(id: string): CandidateProfile | undefined {
  return sampleCandidates.find((sample) => sample.id === id);
}

const GOAL_LABELS: Record<string, string> = {
  internship: "Internship opportunity",
  networking: "Networking & team intro",
  advice: "Engineering advice",
  learning: "Learning about this space",
  collaboration: "Open-source / collaboration",
  full_time: "Full-time outreach",
  exploratory: "Exploratory conversation",
};

export function ProfileScreen() {
  const [selectedId, setSelectedId] = useState(PERSONAL_ID);
  const [stored, setStored] = useState<CandidateProfile | undefined>();
  const [form, setForm] = useState<ProfileFormState>(emptyForm);
  const [baselineSnapshot, setBaselineSnapshot] = useState<string>(() =>
    serializeForm(emptyForm()),
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [statusMessage, setStatusMessage] = useState<string>();
  const [importSummary, setImportSummary] = useState<ResumeImportSummary>();
  const [importedBatch, setImportedBatch] = useState<{
    skills: Set<string>;
    interests: Set<string>;
    rowIds: Set<string>;
    autoFilledName?: string;
  }>();
  const [extractedText, setExtractedText] = useState<string>();
  const [resumeError, setResumeError] = useState<string>();
  const [readingResume, setReadingResume] = useState(false);
  const [saving, setSaving] = useState(false);
  const [bulkAcknowledge, setBulkAcknowledge] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [editingPreferences, setEditingPreferences] = useState(false);
  const [editingSkills, setEditingSkills] = useState(false);
  const [showAllSkills, setShowAllSkills] = useState(false);
  const [editingInterests, setEditingInterests] = useState(false);

  const activeSample = findSampleById(selectedId);
  const readOnly = Boolean(activeSample);
  const currentSnapshot = useMemo(() => serializeForm(form), [form]);
  const isDirty = !readOnly && currentSnapshot !== baselineSnapshot;

  const totalConfirmed =
    form.confirmedSkills.length +
    form.confirmedInterests.length +
    form.projects.filter((r) => r.quality === "confirmed").length +
    form.experience.filter((r) => r.quality === "confirmed").length +
    form.education.filter((r) => r.quality === "confirmed").length;

  const totalPending =
    form.pendingSkills.length +
    form.pendingInterests.length +
    form.projects.filter((r) => r.quality === "pending").length +
    form.experience.filter((r) => r.quality === "pending").length +
    form.education.filter((r) => r.quality === "pending").length;

  useEffect(() => {
    let alive = true;
    const saved =
      typeof window !== "undefined"
        ? (window.localStorage.getItem(ACTIVE_PROFILE) ?? undefined)
        : undefined;
    const initial = saved ?? PERSONAL_ID;

    async function loadInitial() {
      try {
        const sample = findSampleById(initial);
        if (sample) {
          if (!alive) return;
          setSelectedId(initial);
          const nextForm = toForm(sample);
          setForm(nextForm);
          setBaselineSnapshot(serializeForm(nextForm));
        } else {
          const res = await workspace().profile.get(PERSONAL_ID);
          if (!alive) return;
          setSelectedId(initial);
          if (res.state === "ready") {
            setStored(res.data);
            const nextForm = toForm(res.data);
            setForm(nextForm);
            setBaselineSnapshot(serializeForm(nextForm));
          } else {
            if (res.state === "error") setError(res.error.message);
            setStored(undefined);
            const nextForm = emptyForm();
            setForm(nextForm);
            setBaselineSnapshot(serializeForm(nextForm));
          }
        }
      } catch (err) {
        if (!alive) return;
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (alive) setLoading(false);
      }
    }

    loadInitial();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    setProfileFormDirty(isDirty);
    return () => setProfileFormDirty(false);
  }, [isDirty]);

  useEffect(() => {
    if (!isDirty) return;
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  const selectProfile = useCallback(async (id: string) => {
    setSelectedId(id);
    writeLocal(ACTIVE_PROFILE, id);
    window.dispatchEvent(new Event(PROFILE_CHANGE));
    setError(undefined);
    setStatusMessage(undefined);
    setImportSummary(undefined);
    setImportedBatch(undefined);
    setExtractedText(undefined);
    setResumeError(undefined);
    setBulkAcknowledge(false);
    setEditingPreferences(false);
    setEditingSkills(false);
    setEditingInterests(false);

    const sample = findSampleById(id);
    if (sample) {
      const nextForm = toForm(sample);
      setForm(nextForm);
      setBaselineSnapshot(serializeForm(nextForm));
      return;
    }

    const res = await workspace().profile.get(PERSONAL_ID);
    if (res.state === "ready") {
      setStored(res.data);
      const nextForm = toForm(res.data);
      setForm(nextForm);
      setBaselineSnapshot(serializeForm(nextForm));
    } else {
      setStored(undefined);
      const nextForm = emptyForm();
      setForm(nextForm);
      setBaselineSnapshot(serializeForm(nextForm));
    }
  }, []);

  useEffect(() => {
    function syncFromSwitcher() {
      const nextId =
        typeof window !== "undefined"
          ? (window.localStorage.getItem(ACTIVE_PROFILE) ?? PERSONAL_ID)
          : PERSONAL_ID;
      if (nextId !== selectedId) {
        void selectProfile(nextId);
      }
    }
    window.addEventListener(PROFILE_CHANGE, syncFromSwitcher);
    return () => window.removeEventListener(PROFILE_CHANGE, syncFromSwitcher);
  }, [selectedId, selectProfile]);

  function applyParsedResume(doc: ResumeDocumentResult, rawText: string) {
    if (readOnly) return;

    const noUsableFacts = doc.facts.length === 0 && !doc.displayName;
    const nowSuffix = Date.now().toString(36);
    const addedSkills = new Set<string>();
    const addedInterests = new Set<string>();
    const addedRowIds = new Set<string>();
    let autoFilledName: string | undefined;
    let conflictingName: string | undefined;

    let nextDisplayName = form.displayName;
    if (doc.displayName) {
      if (!form.displayName.trim()) {
        nextDisplayName = doc.displayName.summary;
        autoFilledName = doc.displayName.summary;
      } else if (
        form.displayName.trim().toLowerCase() !==
        doc.displayName.summary.toLowerCase()
      ) {
        conflictingName = doc.displayName.summary;
      }
    }

    let nextPendingSkills = [...form.pendingSkills];
    let nextPendingInterests = [...form.pendingInterests];
    const nextProjects = [...form.projects];
    const nextExperience = [...form.experience];
    const nextEducation = [...form.education];

    doc.facts.forEach((fact, idx) => {
      if (fact.group === "skills") {
        const formatted = formatSkillLabel(fact.summary);
        const inConfirmed = form.confirmedSkills.some(
          (s) => s.toLowerCase() === formatted.toLowerCase(),
        );
        if (!inConfirmed) {
          const added = addUniqueChip(
            nextPendingSkills,
            formatted,
            formatSkillLabel,
          );
          nextPendingSkills = added.items;
          if (added.status === "added" && added.value) {
            addedSkills.add(added.value);
          }
        }
        return;
      }

      if (fact.group === "interests") {
        const inConfirmed = form.confirmedInterests.some(
          (s) => s.toLowerCase() === fact.summary.trim().toLowerCase(),
        );
        if (!inConfirmed) {
          const added = addUniqueChip(nextPendingInterests, fact.summary);
          nextPendingInterests = added.items;
          if (added.status === "added" && added.value) {
            addedInterests.add(added.value);
          }
        }
        return;
      }

      const bucket =
        fact.group === "projects"
          ? nextProjects
          : fact.group === "employers"
            ? nextExperience
            : nextEducation;
      const duplicate = bucket.some(
        (row) =>
          row.summary.trim().toLowerCase() ===
          fact.summary.trim().toLowerCase(),
      );
      if (!duplicate) {
        const rowId = `cv-${fact.group}-${nowSuffix}-${idx}`;
        addedRowIds.add(rowId);
        bucket.push({
          id: rowId,
          summary: fact.summary.trim(),
          origin: "cv",
          quality: "pending",
          locator: fact.locator || "Extracted from CV",
        });
      }
    });

    setForm({
      ...form,
      displayName: nextDisplayName,
      pendingSkills: nextPendingSkills,
      pendingInterests: nextPendingInterests,
      projects: nextProjects,
      experience: nextExperience,
      education: nextEducation,
    });

    setExtractedText(rawText);
    setImportedBatch({
      skills: addedSkills,
      interests: addedInterests,
      rowIds: addedRowIds,
      autoFilledName,
    });
    setImportSummary({
      counts: doc.counts,
      autoFilledName,
      conflictingName,
      summaryContext: doc.summaryContext,
      suggestedRoles: doc.suggestedRoles,
      suggestedIndustries: doc.suggestedIndustries,
      noUsableFacts,
    });
    setBulkAcknowledge(false);
    setStatusMessage(
      noUsableFacts
        ? "Text extracted from resume, but no structured sections matched automatically."
        : "Resume imported into the sections below as pending review.",
    );
  }

  async function handleResumeFile(file: File) {
    setResumeError(undefined);
    setImportSummary(undefined);
    setImportedBatch(undefined);
    setExtractedText(undefined);
    setReadingResume(true);
    try {
      if (file.name.toLowerCase().endsWith(".txt")) {
        const text = await file.text();
        if (!text.trim()) {
          setResumeError("That text file is empty.");
          return;
        }
        const doc = parseResumeDocument([text]);
        applyParsedResume(doc, text);
        return;
      }

      const result = await workspace().resume.import(file);
      if (result.state === "error") {
        setResumeError(result.error.message);
        return;
      }
      if (result.state === "ready") {
        const doc =
          result.data.insights ?? parseResumeDocument([result.data.text]);
        applyParsedResume(doc, result.data.text);
      }
    } catch (err) {
      setResumeError(err instanceof Error ? err.message : String(err));
    } finally {
      setReadingResume(false);
    }
  }

  function discardImportedSuggestions() {
    if (readOnly) return;
    setForm((prev) => {
      if (!importedBatch) {
        return {
          ...prev,
          pendingSkills: [],
          pendingInterests: [],
          projects: prev.projects.filter(
            (r) => !(r.origin === "cv" && r.quality === "pending"),
          ),
          experience: prev.experience.filter(
            (r) => !(r.origin === "cv" && r.quality === "pending"),
          ),
          education: prev.education.filter(
            (r) => !(r.origin === "cv" && r.quality === "pending"),
          ),
        };
      }

      const nextName =
        importedBatch.autoFilledName &&
        prev.displayName.trim() === importedBatch.autoFilledName
          ? ""
          : prev.displayName;

      return {
        ...prev,
        displayName: nextName,
        pendingSkills: prev.pendingSkills.filter(
          (s) => !importedBatch.skills.has(s),
        ),
        pendingInterests: prev.pendingInterests.filter(
          (i) => !importedBatch.interests.has(i),
        ),
        projects: prev.projects.filter(
          (r) => !(importedBatch.rowIds.has(r.id) && r.quality === "pending"),
        ),
        experience: prev.experience.filter(
          (r) => !(importedBatch.rowIds.has(r.id) && r.quality === "pending"),
        ),
        education: prev.education.filter(
          (r) => !(importedBatch.rowIds.has(r.id) && r.quality === "pending"),
        ),
      };
    });
    setImportSummary(undefined);
    setImportedBatch(undefined);
    setExtractedText(undefined);
    setStatusMessage(
      "Discarded imported suggestions without modifying confirmed profile details.",
    );
  }

  function editPendingSkill(oldItem: string, nextItem: string) {
    const formatted = formatSkillLabel(nextItem);
    if (!formatted) return;
    setForm((prev) => ({
      ...prev,
      pendingSkills: prev.pendingSkills.map((item) =>
        item === oldItem ? formatted : item,
      ),
    }));
  }

  function editPendingInterest(oldItem: string, nextItem: string) {
    const clean = nextItem.trim();
    if (!clean) return;
    setForm((prev) => ({
      ...prev,
      pendingInterests: prev.pendingInterests.map((item) =>
        item === oldItem ? clean : item,
      ),
    }));
  }

  function confirmSkill(skill: string) {
    setForm((prev) => ({
      ...prev,
      pendingSkills: prev.pendingSkills.filter((item) => item !== skill),
      confirmedSkills: addUniqueChip(
        prev.confirmedSkills,
        skill,
        formatSkillLabel,
      ).items,
    }));
  }

  function dismissPendingSkill(skill: string) {
    setForm((prev) => ({
      ...prev,
      pendingSkills: prev.pendingSkills.filter((item) => item !== skill),
    }));
  }

  function confirmInterest(interest: string) {
    setForm((prev) => ({
      ...prev,
      pendingInterests: prev.pendingInterests.filter(
        (item) => item !== interest,
      ),
      confirmedInterests: addUniqueChip(prev.confirmedInterests, interest)
        .items,
    }));
  }

  function dismissPendingInterest(interest: string) {
    setForm((prev) => ({
      ...prev,
      pendingInterests: prev.pendingInterests.filter(
        (item) => item !== interest,
      ),
    }));
  }

  function confirmAllPendingItems() {
    if (!bulkAcknowledge) return;
    setForm((prev) => {
      let nextSkills = [...prev.confirmedSkills];
      for (const s of prev.pendingSkills) {
        nextSkills = addUniqueChip(nextSkills, s, formatSkillLabel).items;
      }
      let nextInterests = [...prev.confirmedInterests];
      for (const i of prev.pendingInterests) {
        nextInterests = addUniqueChip(nextInterests, i).items;
      }
      return {
        ...prev,
        confirmedSkills: nextSkills,
        pendingSkills: [],
        confirmedInterests: nextInterests,
        pendingInterests: [],
        projects: prev.projects.map((r) => ({ ...r, quality: "confirmed" })),
        experience: prev.experience.map((r) => ({
          ...r,
          quality: "confirmed",
        })),
        education: prev.education.map((r) => ({ ...r, quality: "confirmed" })),
      };
    });
    setBulkAcknowledge(false);
    setStatusMessage(
      "Confirmed all reviewed resume items. Remember to save your profile to persist changes.",
    );
  }

  function upsertRow(
    key: "projects" | "experience" | "education",
    summary: string,
    confirmed: boolean,
    existingId?: string,
  ) {
    const quality: Evidence["quality"] = confirmed ? "confirmed" : "pending";
    setForm((prev) => {
      const rows = prev[key];
      if (existingId) {
        return {
          ...prev,
          [key]: rows.map((row) =>
            row.id === existingId ? { ...row, summary, quality } : row,
          ),
        };
      }
      const nextRow: EvidenceRow = {
        id: `user-${key}-${Date.now().toString(36)}`,
        summary,
        origin: "user",
        quality,
        locator: "Profile entry",
      };
      return { ...prev, [key]: [...rows, nextRow] };
    });
  }

  function toggleRowConfirm(
    key: "projects" | "experience" | "education",
    id: string,
  ) {
    setForm((prev) => ({
      ...prev,
      [key]: prev[key].map((row) =>
        row.id === id
          ? {
              ...row,
              quality: row.quality === "confirmed" ? "pending" : "confirmed",
            }
          : row,
      ),
    }));
  }

  function removeRow(key: "projects" | "experience" | "education", id: string) {
    setForm((prev) => ({
      ...prev,
      [key]: prev[key].filter((row) => row.id !== id),
    }));
  }

  function resetUnsaved() {
    if (readOnly) return;
    const target = stored ? toForm(stored) : emptyForm();
    setForm(target);
    setBaselineSnapshot(serializeForm(target));
    setError(undefined);
    setStatusMessage("Reverted unsaved changes.");
  }

  async function saveProfile() {
    if (readOnly) return;
    if (!form.displayName.trim()) {
      setError(
        "Enter your display name so your overview and drafts address founders clearly.",
      );
      setEditingPreferences(true);
      setTimeout(() => document.getElementById("candidate-name")?.focus(), 0);
      return;
    }

    setSaving(true);
    setError(undefined);
    setStatusMessage(undefined);

    try {
      const nextProfile = toProfile(form, stored);
      const parsed = candidateProfileSchema.safeParse(nextProfile);
      if (!parsed.success) {
        const msg = parsed.error.issues
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join("; ");
        throw new Error(msg);
      }

      const expectedRevision = stored ? stored.revision : null;
      const res = await workspace().profile.save(parsed.data, expectedRevision);
      if (res.state === "error") {
        setError(res.error.message);
        return;
      }
      if (res.state === "ready") {
        setStored(res.data);
        const cleanForm = toForm(res.data);
        setForm(cleanForm);
        setBaselineSnapshot(serializeForm(cleanForm));
        writeLocal(ACTIVE_PROFILE, PERSONAL_ID);
        window.dispatchEvent(new Event(PROFILE_CHANGE));
        setStatusMessage(`Saved revision ${res.data.revision}.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePersonal() {
    setDeleteConfirmOpen(false);
    if (!stored) return;
    try {
      const res = await workspace().profile.delete(
        PERSONAL_ID,
        stored.revision,
      );
      if (res.state === "error") {
        setError(res.error.message);
        return;
      }
      setStored(undefined);
      clearShortlist(PERSONAL_ID);
      const cleared = emptyForm();
      setForm(cleared);
      setBaselineSnapshot(serializeForm(cleared));
      setImportSummary(undefined);
      setImportedBatch(undefined);
      setExtractedText(undefined);
      writeLocal(ACTIVE_PROFILE, PERSONAL_ID);
      window.dispatchEvent(new Event(PROFILE_CHANGE));
      setStatusMessage("Personal profile and related local history deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  const headline = useMemo(() => buildHeadline(form), [form]);
  const visibleConfirmedSkills = showAllSkills
    ? form.confirmedSkills
    : form.confirmedSkills.slice(0, 10);
  const hiddenSkillCount = Math.max(0, form.confirmedSkills.length - 10);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Candidate profile"
        lede="Local-first portfolio for founder matching and introductions."
        actions={<ProfileSwitcher />}
      />

      {loading ? (
        <Loading label="Loading your profile…" />
      ) : (
        <div className="mt-4 space-y-3.5 pb-24 sm:pb-10">
          {/* Signature Profile Overview */}
          <ProfileOverviewCard
            name={form.displayName}
            headline={headline}
            roles={form.roles}
            cities={form.cities}
            remoteOk={form.remote}
            goal={form.intent}
            confirmedCount={totalConfirmed}
            pendingCount={totalPending}
            isReadOnlySample={readOnly}
            editingPreferences={!readOnly && editingPreferences}
            onEditPreferences={
              readOnly
                ? undefined
                : () => setEditingPreferences((prev) => !prev)
            }
            onSwitchToPersonal={
              readOnly ? () => void selectProfile(PERSONAL_ID) : undefined
            }
          />

          {error && (
            <ErrorNotice error={{ code: "invalid_input", message: error }} />
          )}
          {statusMessage && <Notice title={statusMessage} />}

          {/* Pending Resume Review Banner (only shown for persisted pending items when import summary isn't open) */}
          {!readOnly && !importSummary && totalPending > 0 && (
            <section
              aria-label="Pending extracted evidence review"
              className="rounded-2xl border border-dashed border-mark/50 bg-paper p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {totalPending} extracted item
                    {totalPending === 1 ? "" : "s"} awaiting your review
                  </p>
                  <p className="mt-0.5 text-xs text-ink-2">
                    Review them individually in each section below, or confirm
                    all pending items after inspecting them.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-2">
                    <input
                      type="checkbox"
                      checked={bulkAcknowledge}
                      onChange={(e) => setBulkAcknowledge(e.target.checked)}
                      className="size-4 accent-[var(--accent)]"
                    />
                    I reviewed these extracted facts
                  </label>
                  <button
                    type="button"
                    disabled={!bulkAcknowledge}
                    onClick={confirmAllPendingItems}
                    className="btn btn-secondary min-h-9 px-3 text-xs"
                  >
                    <Check aria-hidden className="size-3.5" />
                    Confirm all {totalPending} pending
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Resume import */}
          <ResumeImportSection
            disabled={readOnly}
            currentDisplayName={form.displayName}
            importSummary={importSummary}
            pendingCount={totalPending}
            selectedRoles={form.roles}
            selectedIndustries={form.industries}
            rawText={extractedText}
            error={resumeError}
            reading={readingResume}
            onFile={handleResumeFile}
            onResolveConflictingName={(accept) => {
              if (accept && importSummary?.conflictingName) {
                setForm((prev) => ({
                  ...prev,
                  displayName: importSummary.conflictingName!,
                }));
              }
              setImportSummary((prev) =>
                prev ? { ...prev, conflictingName: undefined } : undefined,
              );
            }}
            onAddSuggestedRole={(role) =>
              setForm((prev) => ({
                ...prev,
                roles: addUniqueChip(prev.roles, role).items,
              }))
            }
            onAddSuggestedIndustry={(ind) =>
              setForm((prev) => ({
                ...prev,
                industries: addUniqueChip(prev.industries, ind).items,
              }))
            }
            onDiscardImport={discardImportedSuggestions}
            onConfirmAllPending={() => {
              setForm((prev) => {
                let nextSkills = [...prev.confirmedSkills];
                for (const s of prev.pendingSkills) {
                  nextSkills = addUniqueChip(
                    nextSkills,
                    s,
                    formatSkillLabel,
                  ).items;
                }
                let nextInterests = [...prev.confirmedInterests];
                for (const i of prev.pendingInterests) {
                  nextInterests = addUniqueChip(nextInterests, i).items;
                }
                return {
                  ...prev,
                  confirmedSkills: nextSkills,
                  pendingSkills: [],
                  confirmedInterests: nextInterests,
                  pendingInterests: [],
                  projects: prev.projects.map((r) => ({
                    ...r,
                    quality: "confirmed",
                  })),
                  experience: prev.experience.map((r) => ({
                    ...r,
                    quality: "confirmed",
                  })),
                  education: prev.education.map((r) => ({
                    ...r,
                    quality: "confirmed",
                  })),
                };
              });
              setStatusMessage(
                "Confirmed all reviewed resume items. Remember to save your profile to persist changes.",
              );
            }}
          />

          {/* Career Preferences (summary-first) */}
          <SectionCard
            id="section-preferences"
            title="Preferences"
            description="Target roles, industries, cities, and introduction goal."
            icon={
              <SlidersHorizontal aria-hidden className="size-4 text-accent" />
            }
            action={
              !readOnly && (
                <button
                  type="button"
                  onClick={() => setEditingPreferences((prev) => !prev)}
                  className="btn btn-secondary min-h-9 px-3 text-xs"
                >
                  <Edit3 aria-hidden className="size-3.5" />
                  {editingPreferences ? "Done" : "Edit preferences"}
                </button>
              )
            }
          >
            {editingPreferences && !readOnly ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="candidate-name" className="label">
                    Display name
                  </label>
                  <input
                    id="candidate-name"
                    type="text"
                    value={form.displayName}
                    placeholder="e.g. Ananya Iyer"
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        displayName: e.target.value,
                      }))
                    }
                    className="field text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="outreach-goal" className="label">
                    Introduction goal
                  </label>
                  <select
                    id="outreach-goal"
                    value={form.intent}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        intent: e.target.value as Intent,
                      }))
                    }
                    className="field text-sm"
                  >
                    <option value="internship">Internship opportunity</option>
                    <option value="networking">
                      Networking &amp; team intro
                    </option>
                    <option value="advice">Engineering advice</option>
                    <option value="learning">Learning about this space</option>
                    <option value="collaboration">
                      Open-source / collaboration
                    </option>
                  </select>
                </div>

                <SearchableMultiSelect
                  id="desired-roles"
                  label="Desired roles"
                  hint="Select one or more target roles, or type your own."
                  values={form.roles}
                  options={ROLE_OPTIONS}
                  placeholder="Search roles (e.g. Frontend Engineer)…"
                  chipTone="accent"
                  onChange={(next) =>
                    setForm((prev) => ({ ...prev, roles: next }))
                  }
                />

                <SearchableMultiSelect
                  id="industries"
                  label="Industries"
                  hint="Select sectors to prioritize."
                  values={form.industries}
                  options={INDUSTRY_OPTIONS}
                  placeholder="Search industries (e.g. Developer Tools)…"
                  onChange={(next) =>
                    setForm((prev) => ({ ...prev, industries: next }))
                  }
                />

                <SearchableMultiSelect
                  id="preferred-cities"
                  label="Preferred cities"
                  hint="Add locations you can work from or relocate to."
                  values={form.cities}
                  options={CITY_OPTIONS}
                  placeholder="Search cities (e.g. Chennai, Bengaluru)…"
                  onChange={(next) =>
                    setForm((prev) => ({ ...prev, cities: next }))
                  }
                />

                <div className="flex items-end">
                  <label className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-paper px-3 py-2 text-sm text-ink">
                    <input
                      type="checkbox"
                      checked={form.remote}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          remote: e.target.checked,
                        }))
                      }
                      className="size-4 accent-[var(--accent)]"
                    />
                    <span>
                      <strong className="font-semibold">
                        Prefer remote work
                      </strong>
                      <span className="block text-xs text-ink-3">
                        Include remote-friendly teams
                      </span>
                    </span>
                  </label>
                </div>
              </div>
            ) : (
              <dl className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className="font-medium text-ink-3">Desired roles</dt>
                  <dd className="mt-1 text-sm text-ink">
                    {form.roles.length > 0
                      ? form.roles.join(" · ")
                      : "Any role"}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-ink-3">Industries</dt>
                  <dd className="mt-1 text-sm text-ink">
                    {form.industries.length > 0
                      ? form.industries.join(" · ")
                      : "Open"}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-ink-3">Locations</dt>
                  <dd className="mt-1 text-sm text-ink">
                    {[
                      form.cities.length > 0
                        ? form.cities.join(" · ")
                        : undefined,
                      form.remote ? "Remote open" : undefined,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Flexible"}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-ink-3">Goal</dt>
                  <dd className="mt-1 text-sm text-ink">
                    {GOAL_LABELS[form.intent] ?? form.intent}
                  </dd>
                </div>
              </dl>
            )}
          </SectionCard>

          {/* Skills (summary-first chips + always-accessible pending tray) */}
          <SectionCard
            id="section-skills"
            title="Skills"
            description="Confirmed skills power technical matching; pending CV suggestions stay excluded until confirmed."
            icon={<Wrench aria-hidden className="size-4 text-accent" />}
            action={
              !readOnly && (
                <button
                  type="button"
                  onClick={() => setEditingSkills((prev) => !prev)}
                  className="btn btn-secondary min-h-9 px-3 text-xs"
                >
                  <Edit3 aria-hidden className="size-3.5" />
                  {editingSkills
                    ? "Done"
                    : form.confirmedSkills.length > 0
                      ? "Edit skills"
                      : "Add skill"}
                </button>
              )
            }
          >
            {editingSkills && !readOnly ? (
              <SearchableMultiSelect
                id="skills-input"
                label="Confirmed skills"
                hint="Press Enter or pick a suggestion to add."
                values={form.confirmedSkills}
                options={SKILL_OPTIONS}
                placeholder="Add skill (e.g. Python, TypeScript, React, Git)…"
                formatValue={formatSkillLabel}
                chipTone="accent"
                onChange={(next) =>
                  setForm((prev) => ({ ...prev, confirmedSkills: next }))
                }
              />
            ) : form.confirmedSkills.length > 0 ? (
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {visibleConfirmedSkills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent-strong"
                    >
                      {skill}
                    </span>
                  ))}
                  {hiddenSkillCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAllSkills((v) => !v)}
                      className="px-2 py-1 text-xs font-medium text-accent underline underline-offset-2"
                    >
                      {showAllSkills
                        ? "Show fewer"
                        : `Show all ${form.confirmedSkills.length} (+${hiddenSkillCount})`}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <p className="py-1 text-xs text-ink-3">
                No confirmed skills yet.
              </p>
            )}

            <PendingChipTray
              categoryLabel="Skills"
              items={form.pendingSkills}
              disabled={readOnly}
              onConfirm={confirmSkill}
              onEdit={editPendingSkill}
              onDismiss={dismissPendingSkill}
            />
          </SectionCard>

          {/* Projects */}
          <ProjectSection
            rows={form.projects}
            disabled={readOnly}
            onSave={(summary, confirmed, existingId) =>
              upsertRow("projects", summary, confirmed, existingId)
            }
            onToggleConfirm={(id) => toggleRowConfirm("projects", id)}
            onRemove={(id) => removeRow("projects", id)}
          />

          {/* Education & Experience (stacked full-width for clean readability) */}
          <EducationSection
            rows={form.education}
            disabled={readOnly}
            onSave={(summary, confirmed, existingId) =>
              upsertRow("education", summary, confirmed, existingId)
            }
            onToggleConfirm={(id) => toggleRowConfirm("education", id)}
            onRemove={(id) => removeRow("education", id)}
          />

          <ExperienceSection
            rows={form.experience}
            disabled={readOnly}
            onSave={(summary, confirmed, existingId) =>
              upsertRow("experience", summary, confirmed, existingId)
            }
            onToggleConfirm={(id) => toggleRowConfirm("experience", id)}
            onRemove={(id) => removeRow("experience", id)}
          />

          {/* Interests (summary-first) */}
          <SectionCard
            id="section-interests"
            title="Interests"
            description="Themes and engineering spaces you want to explore."
            icon={<Lightbulb aria-hidden className="size-4 text-accent" />}
            action={
              !readOnly && (
                <button
                  type="button"
                  onClick={() => setEditingInterests((prev) => !prev)}
                  className="btn btn-secondary min-h-9 px-3 text-xs"
                >
                  <Edit3 aria-hidden className="size-3.5" />
                  {editingInterests
                    ? "Done"
                    : form.confirmedInterests.length > 0
                      ? "Edit interests"
                      : "Add interest"}
                </button>
              )
            }
          >
            {editingInterests && !readOnly ? (
              <SearchableMultiSelect
                id="interests-input"
                label="Confirmed interests"
                values={form.confirmedInterests}
                options={INTEREST_OPTIONS}
                placeholder="Add an interest (e.g. Cloud Computing, Developer Experience)…"
                onChange={(next) =>
                  setForm((prev) => ({ ...prev, confirmedInterests: next }))
                }
              />
            ) : form.confirmedInterests.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {form.confirmedInterests.map((interest) => (
                  <span
                    key={interest}
                    className="rounded-full border border-line bg-paper px-2.5 py-1 text-xs font-medium text-ink"
                  >
                    {interest}
                  </span>
                ))}
              </div>
            ) : (
              <p className="py-1 text-xs text-ink-3">
                No confirmed interests yet.
              </p>
            )}

            <PendingChipTray
              categoryLabel="Interests"
              items={form.pendingInterests}
              disabled={readOnly}
              onConfirm={confirmInterest}
              onEdit={editPendingInterest}
              onDismiss={dismissPendingInterest}
            />
          </SectionCard>

          {/* Docked bottom save & status bar (never floats over fields) */}
          {!readOnly ? (
            <section
              id="section-save"
              aria-label="Profile save controls"
              className="workspace-panel scroll-mt-20 border-line-strong/50 !p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Status tone={isDirty ? "neutral" : "good"}>
                    {isDirty ? "Unsaved changes" : "All changes saved"}
                  </Status>
                  {stored && (
                    <span className="num text-xs text-ink-3">
                      rev {stored.revision}
                    </span>
                  )}
                  <span className="num text-xs text-ink-3">
                    {totalConfirmed} confirmed · {totalPending} pending
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {stored && (
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmOpen(true)}
                      className="btn btn-ghost min-h-10 px-3 text-xs text-danger hover:bg-danger-soft"
                    >
                      <Trash2 aria-hidden className="size-3.5" />
                      Delete personal profile
                    </button>
                  )}
                  {isDirty && (
                    <button
                      type="button"
                      onClick={resetUnsaved}
                      className="btn btn-secondary min-h-10 px-3 text-xs sm:text-sm"
                    >
                      <RotateCcw aria-hidden className="size-3.5" />
                      Discard edits
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={saving}
                    onClick={saveProfile}
                    className="btn btn-primary min-h-11 px-5 text-sm"
                  >
                    {saving ? "Saving…" : "Save profile"}
                  </button>
                  {stored && !isDirty && (
                    <Link
                      href="/app/discover"
                      className="btn btn-secondary min-h-11 px-4 text-sm"
                    >
                      <Compass aria-hidden className="size-4 text-accent" />
                      Open discovery
                      <ArrowRight aria-hidden className="size-4" />
                    </Link>
                  )}
                </div>
              </div>
            </section>
          ) : (
            <section className="workspace-panel flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-ink-2">
                Ready to see how {form.displayName} ranks across all{" "}
                {catalog.founders.length} founders?
              </p>
              <Link
                href="/app/discover"
                className="btn btn-primary min-h-10 px-4 text-sm"
              >
                <Compass aria-hidden className="size-4" />
                Open discovery
                <ArrowRight aria-hidden className="size-4" />
              </Link>
            </section>
          )}
        </div>
      )}

      {deleteConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-profile-heading"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <AlertTriangle
                aria-hidden
                className="mt-0.5 size-5 shrink-0 text-danger"
              />
              <div>
                <h2
                  id="delete-profile-heading"
                  className="headline text-lg text-ink"
                >
                  Delete personal profile?
                </h2>
                <p className="mt-1.5 text-sm text-ink-2">
                  This removes your saved personal profile, email drafts, and
                  outreach tracker entries from this browser&apos;s IndexedDB.
                  Catalog samples stay intact.
                </p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmOpen(false)}
                className="btn btn-secondary min-h-10 px-4 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeletePersonal}
                className="btn min-h-10 bg-danger px-4 text-sm font-semibold text-white hover:opacity-90"
              >
                Delete profile
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
