"use client";

import {
  ArrowLeft,
  Check,
  Copy,
  Mail,
  RotateCcw,
  Save,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import type { FounderDetail } from "../../src/adapters/workspace";
import type { Draft } from "../../src/domain/contracts";
import { applicableClaims } from "../../src/personalisation/draft";
import { ErrorNotice, EvidenceItem, Loading, Notice, Status } from "../ui";
import {
  catalog,
  isSample,
  sampleCandidates,
  useActiveProfile,
  useAdapter,
  workspace,
} from "../workspace";

type Text = { subject: string; body: string };
type Feedback = { tone: "neutral" | "good" | "danger"; text: string };

/** Marks claim text that still appears verbatim in the body. */
function Highlighted({ body, claims }: { body: string; claims: string[] }) {
  const present = claims.filter((claim) => claim && body.includes(claim));
  if (!present.length) return <>{body}</>;
  const pattern = new RegExp(
    `(${present.map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
  );
  return (
    <>
      {body.split(pattern).map((part, index) =>
        present.includes(part) ? (
          <mark
            key={index}
            className="evidence-mark bg-transparent text-inherit"
          >
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
}

function subscribeToDraftFragment(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}

export function StudioScreen() {
  const params = useSearchParams();
  const founderId = params.get("id") ?? "";
  const from = params.get("from");
  const fragment = useSyncExternalStore(
    subscribeToDraftFragment,
    () => window.location.hash,
    () => undefined,
  );
  if (fragment === undefined) return <Loading label="Opening studio" />;
  const draftId = fragment.startsWith("#draft=") ? fragment.slice(7) : null;
  return (
    <StudioEditor
      key={JSON.stringify([founderId, draftId])}
      founderId={founderId}
      draftId={draftId}
      from={from}
    />
  );
}

function StudioEditor({
  founderId,
  draftId,
  from,
}: {
  founderId: string;
  draftId: string | null;
  from: string | null;
}) {
  const {
    id: activeId,
    profile,
    state: profileState,
    select,
  } = useActiveProfile();
  const [detail] = useAdapter<FounderDetail>(
    () => workspace().discovery.detail(founderId),
    [founderId],
  );

  const [saved, setSaved] = useState<Draft | null>(null);
  const [editorBase, setEditorBase] = useState<Draft | null>(null);
  const [template, setTemplate] = useState<Draft | null>(null);
  const [text, setText] = useState<Text>({ subject: "", body: "" });
  const [loadState, setLoadState] = useState<"loading" | "ready" | "blocked">(
    "loading",
  );
  const [blocked, setBlocked] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>();
  const confirmRef = useRef<HTMLDialogElement>(null);
  const evidenceRef = useRef<HTMLDetailsElement>(null);
  const setEvidenceDisclosure = useCallback(
    (details: HTMLDetailsElement | null) => {
      if (details && evidenceRef.current !== details) {
        details.open = matchMedia("(min-width: 64rem)").matches;
      }
      evidenceRef.current = details;
    },
    [],
  );
  const loadedFor = useRef<string | null>(null);
  const [regenerating, setRegenerating] = useState(false);

  // Refresh generation when the active profile changes. Keep the current editor text.
  useEffect(() => {
    if (!profile || !founderId) return;
    let live = true;
    const initial = loadedFor.current !== founderId;
    void (async () => {
      const [stored, fresh] = await Promise.all([
        initial
          ? draftId
            ? workspace().drafts.get(draftId)
            : workspace().drafts.latest(founderId)
          : Promise.resolve(null),
        workspace().drafts.generate(founderId, profile),
      ]);
      if (!live) return;
      setTemplate(fresh.state === "ready" ? fresh.data : null);
      if (!initial) return;
      loadedFor.current = founderId;
      if (stored?.state === "error") {
        setBlocked(stored.error.message);
        setLoadState("blocked");
        return;
      }
      if (
        draftId &&
        (stored?.state !== "ready" || stored.data.founderId !== founderId)
      ) {
        setBlocked("This saved draft is unavailable for this founder.");
        setLoadState("blocked");
        return;
      }
      const current =
        stored?.state === "ready"
          ? stored.data
          : fresh.state === "ready"
            ? fresh.data
            : null;
      if (!current) {
        setBlocked(
          fresh.state === "error"
            ? fresh.error.message
            : fresh.state === "empty"
              ? fresh.message
              : "",
        );
        setLoadState("blocked");
        return;
      }
      setSaved(stored?.state === "ready" ? stored.data : null);
      setEditorBase(current);
      setText({ subject: current.subject, body: current.body });
      setRegenerating(false);
      setLoadState("ready");
    })();
    return () => {
      live = false;
    };
  }, [draftId, founderId, profile]);

  const base = editorBase;
  const differentProfile = !!base?.profileId && base.profileId !== activeId;
  const currentTemplate =
    template?.profileId === activeId &&
    template?.profileRevision === profile?.revision
      ? template
      : null;
  const dirty =
    regenerating ||
    Boolean(base && (text.subject !== base.subject || text.body !== base.body));
  const claims = useMemo(
    () => (base ? applicableClaims(base, text.body) : []),
    [base, text.body],
  );
  const markedIds = new Set(claims.flatMap((claim) => claim.evidenceIds));
  const evidence = base?.evidence ?? [];
  const drift =
    !!saved &&
    (saved.profileId !== activeId ||
      saved.profileRevision !== profile?.revision ||
      saved.datasetVersion !== catalog.version);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function save() {
    if (!base || busy) return;
    setBusy(true);
    setFeedback({ tone: "neutral", text: "Saving…" });
    const edited =
      text.subject !== base.subject ||
      text.body !== base.body ||
      base.origin === "user_edited";
    const result = await workspace().drafts.save(
      {
        ...base,
        ...text,
        ...(edited && { origin: "user_edited" }),
      },
      saved && !regenerating ? saved.revision : null,
    );
    setBusy(false);
    if (result.state === "ready") {
      setSaved(result.data);
      setEditorBase(result.data);
      setText({ subject: result.data.subject, body: result.data.body });
      setRegenerating(false);
      setFeedback({
        tone: "good",
        text: `Saved revision ${result.data.revision}.`,
      });
    } else if (result.state === "error") {
      setFeedback({
        tone: "danger",
        text:
          result.error.code === "conflict"
            ? "A newer revision was saved elsewhere. Your text is kept here; copy it before reloading."
            : `${result.error.message} Your text is kept here.`,
      });
    }
  }

  function regenerate() {
    if (!currentTemplate) return;
    setEditorBase(
      saved ? { ...currentTemplate, id: crypto.randomUUID() } : currentTemplate,
    );
    setText({ subject: currentTemplate.subject, body: currentTemplate.body });
    setRegenerating(!!saved);
    setFeedback({
      tone: "neutral",
      text: "Template restored. Save to keep it as a new revision.",
    });
  }

  async function copyPart(part: "subject" | "body") {
    try {
      await navigator.clipboard.writeText(
        part === "subject" ? text.subject : text.body,
      );
      setFeedback({
        tone: "good",
        text: `${part === "subject" ? "Subject" : "Body"} copied. No message was sent.`,
      });
    } catch {
      setFeedback({
        tone: "danger",
        text: "Clipboard copy was blocked. Select and copy the text directly.",
      });
    }
  }

  /* ---------- blocked states ---------- */
  if (detail.state === "error")
    return (
      <div className="space-y-6">
        <h1 className="display text-4xl">Email studio</h1>
        <ErrorNotice
          error={detail.error}
          action={
            <Link className="btn btn-secondary" href="/app/discover/">
              Back to discovery
            </Link>
          }
        />
      </div>
    );
  if (detail.state !== "ready" || profileState.state === "loading")
    return <Loading label="Opening studio" />;
  const { founder, company } = detail.data;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/app/founder/?id=${founder.id}${from ? `&from=${encodeURIComponent(from)}` : ""}`}
          className="btn btn-ghost -ml-2.5"
        >
          <ArrowLeft aria-hidden className="size-4" /> {founder.name}
        </Link>
        <div className="flex items-center gap-1">
          <Link href="/app/introductions/" className="btn btn-ghost">
            Introductions
          </Link>
          <Link href="/app/tracker/" className="btn btn-ghost">
            Open tracker
          </Link>
        </div>
      </div>
      <header className="workspace-heading flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow mb-2">
            {company.name}
            {differentProfile
              ? " · Draft from another profile"
              : profile && (
                  <>
                    {" "}
                    · Writing as{" "}
                    {profile.displayName.replace("Synthetic candidate · ", "")}
                    {isSample(profile) && " (synthetic)"}
                  </>
                )}
          </p>
          <h1 className="display">Email studio</h1>
        </div>
        <SaveState saved={saved} dirty={dirty} />
      </header>

      {profileState.state === "error" ? (
        <div className="mt-8">
          <ErrorNotice
            error={profileState.error}
            action={
              <Link className="btn btn-secondary" href="/app/profile/">
                Check profile
              </Link>
            }
          />
        </div>
      ) : !profile ? (
        <div className="mt-8">
          <Notice
            title="Choose a profile before drafting"
            action={
              <>
                {sampleCandidates.map((s) => (
                  <button
                    key={s.id}
                    className="btn btn-secondary"
                    type="button"
                    onClick={() => select(s.id)}
                  >
                    {s.displayName.replace(
                      "Synthetic candidate · ",
                      "Sample: ",
                    )}
                  </button>
                ))}
                <Link className="btn btn-ghost" href="/app/profile/">
                  Create my profile
                </Link>
              </>
            }
          >
            Drafts only use facts you have confirmed.
          </Notice>
        </div>
      ) : loadState === "loading" ? (
        <Loading label="Preparing draft" />
      ) : loadState === "blocked" ? (
        <div className="mt-8">
          <Notice title="A draft can't be written yet">{blocked}</Notice>
        </div>
      ) : (
        <div className="grid gap-4 pt-4 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,20rem)]">
          {/* Editor */}
          <section
            aria-labelledby="draft-h"
            className="workspace-panel studio-editor min-w-0"
          >
            <h2 id="draft-h" className="headline mb-1 text-xl">
              Draft
            </h2>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-ink-2">
              <p
                title="Edit freely, save a revision, and verify claims before self-testing."
                className="flex items-center gap-1.5"
              >
                <span>
                  Write an introduction to{" "}
                  <strong className="text-ink">{founder.name}</strong>
                </span>
                <span className="text-xs text-ink-3">
                  · Save revision before testing
                </span>
              </p>
              <a
                href="#evidence-h"
                className="btn btn-ghost -ml-2 underline underline-offset-4 lg:hidden"
                onClick={() => {
                  if (evidenceRef.current) evidenceRef.current.open = true;
                }}
              >
                Review sources
              </a>
            </div>
            <div className="studio-paper px-4 sm:px-6 transition-colors focus-within:border-accent/50">
              <label className="block border-b border-line py-3.5">
                <span className="sr-only">Subject</span>
                <input
                  className="headline min-h-10 w-full bg-transparent text-lg tracking-[-0.015em] placeholder:text-ink-3 sm:text-xl"
                  value={text.subject}
                  maxLength={200}
                  readOnly={busy}
                  placeholder="Subject"
                  onChange={(event) =>
                    setText({ ...text, subject: event.target.value })
                  }
                />
              </label>
              <label className="block">
                <span className="sr-only">Body</span>
                <textarea
                  className="editorial min-h-[16rem] w-full max-w-[65ch] resize-y bg-transparent py-4 leading-[1.68] sm:min-h-[18.5rem]"
                  value={text.body}
                  maxLength={3000}
                  readOnly={busy}
                  onChange={(event) =>
                    setText({ ...text, body: event.target.value })
                  }
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-3">
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy || (!dirty && !!saved)}
                onClick={save}
              >
                <Save aria-hidden className="size-4" />{" "}
                {saved ? "Save revision" : "Save draft"}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy || !currentTemplate}
                onClick={() =>
                  dirty || saved?.origin === "user_edited"
                    ? confirmRef.current?.showModal()
                    : regenerate()
                }
              >
                <RotateCcw aria-hidden className="size-4" /> Regenerate
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={!text.subject.trim()}
                onClick={() => void copyPart("subject")}
              >
                <Copy aria-hidden className="size-4" /> Copy subject
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={!text.body.trim()}
                onClick={() => void copyPart("body")}
              >
                <Copy aria-hidden className="size-4" /> Copy body
              </button>
              <span className="num ml-auto text-xs text-ink-3">
                {text.body.length}/3000
              </span>
            </div>
            <div className="mt-2">
              <Status tone={feedback?.tone}>{feedback?.text}</Status>
            </div>

            <section
              aria-labelledby="preview-h"
              className="mt-5 border-t border-line pt-4"
            >
              <h3 id="preview-h" className="eyebrow mb-2">
                Preview with evidence marks
              </h3>
              <p className="headline text-base text-ink">{text.subject}</p>
              <p className="editorial mt-2 max-w-[62ch] whitespace-pre-wrap break-words text-sm text-ink-2">
                <Highlighted
                  body={text.body}
                  claims={claims.map((claim) => claim.text)}
                />
              </p>
            </section>
          </section>

          {/* Evidence + test rail */}
          <aside
            aria-label="Draft evidence and self-test"
            className="studio-tools space-y-4 lg:self-start"
          >
            <details
              ref={setEvidenceDisclosure}
              className="workspace-panel studio-evidence !bg-paper/80 !shadow-none"
            >
              <summary
                id="evidence-h"
                className="headline min-h-11 scroll-mt-24 cursor-pointer py-3 text-base"
              >
                Personalisation evidence
              </summary>
              {evidence.length ? (
                <ul className="rule-list">
                  {evidence.map((fact) => (
                    <EvidenceItem
                      key={fact.id}
                      fact={fact}
                      marked={markedIds.has(fact.id)}
                    />
                  ))}
                </ul>
              ) : (
                <p className="py-3 text-sm text-ink-3">No evidence attached.</p>
              )}
              {isSample(profile) && (
                <p className="mt-2 text-xs text-mark">
                  Candidate facts are synthetic sample data.
                </p>
              )}
              {drift && (
                <p className="mt-2 text-xs text-mark">
                  Profile or catalog changed since this draft was generated.
                  Regenerate and review before testing.
                </p>
              )}
            </details>
            <SelfTest
              key={`${saved?.id}:${saved?.revision}:${dirty}:${drift}`}
              draft={saved}
              dirty={dirty}
              drift={drift}
            />
          </aside>
        </div>
      )}

      <dialog
        ref={confirmRef}
        aria-labelledby="confirm-h"
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-xl border border-line bg-surface p-6 text-ink shadow-[var(--shadow)] backdrop:bg-black/40"
      >
        <h2 id="confirm-h" className="headline text-xl">
          Replace your edits?
        </h2>
        <p className="mt-2 text-sm text-ink-2">
          The template replaces the text in the editor. The previous saved draft
          remains in local history.
        </p>
        <form method="dialog" className="mt-6 flex justify-end gap-2">
          <button className="btn btn-ghost" value="cancel" autoFocus>
            Keep my edits
          </button>
          <button className="btn btn-primary" value="ok" onClick={regenerate}>
            Replace
          </button>
        </form>
      </dialog>
    </div>
  );
}

function SaveState({ saved, dirty }: { saved: Draft | null; dirty: boolean }) {
  return (
    <p className="num text-xs text-ink-3" aria-live="polite">
      {dirty ? (
        <span className="text-mark">● Unsaved changes</span>
      ) : saved ? (
        <>
          Saved revision {saved.revision},{" "}
          {saved.origin === "user_edited" ? "edited by you" : "template"} ·{" "}
          {new Date(saved.updatedAt).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </>
      ) : (
        "Not saved yet"
      )}
    </p>
  );
}

/** Transport actions only use the exact saved and reviewed revision. */
function SelfTest({
  draft,
  dirty,
  drift,
}: {
  draft: Draft | null;
  dirty: boolean;
  drift: boolean;
}) {
  const [reviewed, setReviewed] = useState(false);
  const [address, setAddress] = useState("");
  const [owns, setOwns] = useState(false);
  const [approval, setApproval] = useState<string>();
  const [received, setReceived] = useState(false);
  const [local, setLocal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>();
  const inFlight = useRef(false);
  const ready = Boolean(draft && !dirty && !drift);
  const approved = ready && reviewed;

  useEffect(() => {
    void workspace().testEmail.localAvailable().then(setLocal);
  }, []);

  async function act(kind: "handoff" | "copy" | "capture" | "confirm") {
    if (!draft || !approved || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    const request = {
      ownedAddress: address.trim(),
      confirmsOwnership: owns,
      approvedRevision: draft.revision,
    };
    try {
      if (kind === "handoff") {
        const result = await workspace().testEmail.handoff(draft, request);
        if (result.state === "error") throw new Error(result.error.message);
        if (result.state !== "ready")
          throw new Error("No handoff was recorded.");
        const { approvalId, isNew, mailto } = result.data;
        setApproval(approvalId);
        if (isNew) {
          try {
            window.location.href = mailto;
          } catch {
            await workspace().testEmail.recordLaunchFailure(approvalId);
            throw new Error(
              "The mail app could not be opened. Copy the draft to test manually.",
            );
          }
        }
        setFeedback({
          tone: "neutral",
          text: "Handoff attempt recorded. Delivery is unknown until you report receipt.",
        });
      } else if (kind === "copy") {
        const result = await workspace().testEmail.prepare(draft, request);
        if (result.state !== "ready")
          throw new Error(
            result.state === "error"
              ? result.error.message
              : "Review the draft first.",
          );
        await navigator.clipboard.writeText(`To: ${request.ownedAddress}
Subject: ${draft.subject}

${draft.body}`);
        setFeedback({
          tone: "good",
          text: "Copied for manual use in your mail app. No delivery was recorded.",
        });
      } else if (kind === "capture") {
        const result = await workspace().testEmail.capture(
          draft,
          draft.revision,
        );
        if (result.state !== "ready")
          throw new Error(
            result.state === "error"
              ? result.error.message
              : "No capture confirmed.",
          );
        setFeedback({
          tone: "good",
          text: "Captured in test inbox. No external delivery.",
        });
      } else if (approval) {
        const result = await workspace().testEmail.confirmReceipt(
          approval,
          true,
        );
        if (result.state !== "ready")
          throw new Error(
            result.state === "error"
              ? result.error.message
              : "Receipt could not be recorded.",
          );
        setReceived(true);
        setFeedback({
          tone: "good",
          text: "Self-test receipt recorded as reported by you.",
        });
      }
    } catch (cause) {
      setFeedback({
        tone: "danger",
        text:
          cause instanceof Error
            ? cause.message
            : "The test could not be completed.",
      });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="test-h">
      <h2 id="test-h" className="eyebrow mb-1 flex items-center gap-2">
        <ShieldCheck aria-hidden className="size-3.5" /> Self-test
      </h2>
      <p className="text-sm text-ink-2">
        Test in a mailbox you own or use the local capture inbox when available.
      </p>
      <ol className="mt-5 space-y-5 text-sm">
        <li>
          <p className="font-semibold">1. Review the saved text</p>
          {!ready ? (
            <p className="mt-1 text-ink-3">
              {drift
                ? "Regenerate against the current profile."
                : "Save the draft before reviewing."}
            </p>
          ) : (
            <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                className="size-5 shrink-0 accent-[var(--accent)]"
                checked={reviewed}
                disabled={busy}
                onChange={(event) => setReviewed(event.target.checked)}
              />
              <span>
                I reviewed the exact subject and body of revision{" "}
                {draft?.revision}.
              </span>
            </label>
          )}
        </li>
        <li>
          <p className="font-semibold">2. Test delivery method</p>
          {local && (
            <button
              type="button"
              className="btn btn-secondary mt-2"
              disabled={!approved || busy}
              onClick={() => void act("capture")}
            >
              Capture in local test inbox
            </button>
          )}
          <label className="mt-2 block">
            <span className="label">Email address you own</span>
            <input
              type="email"
              className="field"
              placeholder="you@yourdomain.com"
              autoComplete="email"
              value={address}
              disabled={!approved || busy || !!approval}
              onChange={(event) => setAddress(event.target.value)}
            />
          </label>
          <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2.5">
            <input
              type="checkbox"
              className="size-5 shrink-0 accent-[var(--accent)]"
              checked={owns}
              disabled={!approved || busy || !!approval}
              onChange={(event) => setOwns(event.target.checked)}
            />
            <span>I own this mailbox.</span>
          </label>
        </li>
        <li>
          <p className="font-semibold">3. Handoff and receipt</p>
          <div className="mt-2 flex flex-col gap-2">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!approved || !owns || !address || busy || !!approval}
              onClick={() => void act("handoff")}
            >
              <Mail aria-hidden className="size-4" /> Open self-test in mail app
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!approved || !owns || !address || busy}
              onClick={() => void act("copy")}
            >
              Copy self-test
            </button>
            {approval && !received && (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={!approved || busy}
                onClick={() => void act("confirm")}
              >
                <Check aria-hidden className="size-4" /> I received this test in
                my inbox
              </button>
            )}
            <Status tone={feedback?.tone}>{feedback?.text}</Status>
          </div>
        </li>
      </ol>
    </section>
  );
}
