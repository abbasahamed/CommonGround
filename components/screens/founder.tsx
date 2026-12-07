"use client";

import { ArrowLeft, PenLine } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import type { FounderDetail } from "../../src/adapters/workspace";
import {
  classifyContact,
  recommendedOutreachPath,
} from "../../src/catalog/contact-guidance";
import type {
  Contact,
  Evidence,
  Recommendation,
} from "../../src/domain/contracts";
import { BookmarkButton } from "../bookmarks";
import {
  ErrorNotice,
  EvidenceItem,
  FactorTable,
  FitMeter,
  Loading,
  Monogram,
  Notice,
  OverlapMotif,
  SourceLink,
} from "../ui";
import {
  isSample,
  sampleCandidates,
  useActiveProfile,
  useAdapter,
  workspace,
} from "../workspace";

const attributionCopy: Record<Contact["attribution"], [string, string]> = {
  published: [
    "Published by the founder",
    "Attributed directly to the founder on a public first-party page.",
  ],
  company: [
    "Company route",
    "Published by the company for this purpose, not a personal founder inbox.",
  ],
  unconfirmed: [
    "Unconfirmed",
    "A route exists but its owner is not confirmed. Not used for drafting.",
  ],
  unavailable: [
    "No published founder address",
    "No public source attributes a direct email address to this founder. CommonGround never guesses one.",
  ],
};
const routingCopy: Record<Contact["routing"], string> = {
  mx_present:
    "Company domain publishes mail servers (MX). This does not confirm any individual mailbox, catch-all acceptance or deliverability.",
  implicit_possible:
    "Domain may accept mail implicitly. Individual mailboxes and catch-all rules are unknown.",
  no_route: "Domain publishes no mail route.",
  unknown: "Mail routing not checked.",
};

function appropriatenessNote(contact: Contact): string {
  if (contact.scope === "founder" && contact.attribution === "published") {
    if (contact.addressWithheld)
      return "The founder publishes a business email at the linked source. This release omits the address, and mailbox deliverability remains unknown.";
    if (contact.channel === "email")
      return "Founder-published business email. Suitable for direct introductions once reviewed; mailbox deliverability remains unknown.";
    if (contact.channel === "form")
      return "Founder-authored contact form. Suitable for direct enquiries; no email address is published.";
    return "Public profile authored by the founder, not a confirmed email inbox. Useful for reading their work before outreach.";
  }
  if (contact.channel === "careers")
    return "Company careers portal for formal role applications — not a direct founder introduction and does not verify current openings.";
  if (contact.channel === "profile") {
    if (contact.sourceUrl?.includes("github.com/"))
      return "Public open-source repository for reviewing technical work (external contribution policies vary); not an introduction or internship inbox.";
    return "Official company channel for public updates, not a direct introduction or internship inbox.";
  }
  if (/\b(?:support|help)\b/i.test(contact.purpose ?? ""))
    return "Customer or product support portal — not a founder introduction or internship outreach route.";
  return "Company contact form — not a founder-direct inbox. Appropriate for general business enquiries.";
}

function actionLabel(contact: Contact, fallbackOwner: string): string {
  const owner = contact.owner ?? fallbackOwner;
  if (contact.scope === "founder") {
    if (contact.channel === "form") return `Open ${owner} contact form`;
    if (contact.channel === "email") return `Open ${owner} source`;
    return `Open ${owner} profile`;
  }
  if (contact.channel === "careers") return `Open ${owner} careers page`;
  if (contact.channel === "profile") return `Open ${owner} channel`;
  return `Open ${owner} contact page`;
}

function ContactRow({
  contact,
  evidence,
  fallbackOwner,
}: {
  contact: Contact;
  evidence: Evidence[];
  fallbackOwner: string;
}) {
  const [label, description] = attributionCopy[contact.attribution];
  const sourceFact = contact.evidenceIds
    .map((id) => evidence.find((fact) => fact.id === id))
    .find(Boolean);
  const owner = contact.owner ?? fallbackOwner;
  const scopeTag =
    contact.scope === "founder" ? "Founder scope" : "Company scope";
  const heading =
    contact.attribution === "unavailable"
      ? "Direct founder email"
      : (contact.purpose ??
        (contact.scope === "founder" ? "Direct" : "Company"));

  const { label: categoryLabel } = classifyContact(contact);

  return (
    <li className="py-3.5">
      <p className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-semibold text-ink">
          {heading}
          <span className="font-normal text-ink-3">, {label}</span>
        </span>
        <span className="num text-xs text-ink-3">
          {categoryLabel} · checked {contact.checkedAt}
        </span>
      </p>
      <p className="mt-1 text-xs text-ink-3">
        Owner: <span className="font-medium text-ink-2">{owner}</span> ·{" "}
        {scopeTag}
        {contact.channel ? ` · ${contact.channel}` : ""}
      </p>
      {contact.address && (
        <p className="num mt-1.5 text-sm font-medium text-ink">
          {contact.address}
        </p>
      )}
      <p className="mt-1 text-sm text-ink-2">
        {contact.attribution === "unavailable"
          ? description
          : appropriatenessNote(contact)}
      </p>
      {contact.sourceUrl && (
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <SourceLink standalone href={contact.sourceUrl}>
            {actionLabel(contact, fallbackOwner)}
          </SourceLink>
          {sourceFact?.locator && (
            <span className="text-xs text-ink-3">
              Source: {sourceFact.locator}
            </span>
          )}
        </p>
      )}
    </li>
  );
}

export function FounderScreen() {
  const id = useSearchParams().get("id") ?? "";
  const from = useSearchParams().get("from");
  const { profile, state: profileState, select } = useActiveProfile();
  const [detail] = useAdapter<FounderDetail>(
    () => workspace().discovery.detail(id),
    [id],
  );
  const [rows] = useAdapter<Recommendation[]>(
    () =>
      profileState.state === "loading"
        ? new Promise<never>(() => {})
        : workspace().discovery.list(profile),
    [
      profileState.state === "loading" ? "loading" : "settled",
      profile?.id,
      profile?.revision,
    ],
  );
  const back = `/app/discover/${from ? `?${from}` : ""}`;

  if (detail.state === "loading") return <Loading label="Loading founder" />;
  if (detail.state !== "ready")
    return (
      <div className="space-y-6">
        <h1 className="display text-4xl">Founder not found</h1>
        {detail.state === "error" && (
          <ErrorNotice
            error={detail.error}
            action={
              <Link className="btn btn-secondary" href="/app/discover/">
                Back to discovery
              </Link>
            }
          />
        )}
      </div>
    );

  const { founder, company, contacts, evidence } = detail.data;
  const facts = (ids: string[]) =>
    evidence.filter((item) => ids.includes(item.id));
  const background = facts(founder.experience);
  const companyFacts = facts(company.evidenceIds);
  const row =
    rows.state === "ready"
      ? rows.data.find((r) => r.founderId === founder.id)
      : undefined;
  const careers = contacts.find((c) => c.channel === "careers");
  const directRoutes = contacts.filter(
    (c) => c.scope === "founder" && c.channel !== "profile",
  );
  const founderProfiles = contacts.filter(
    (c) => c.scope === "founder" && c.channel === "profile",
  );
  const companyRoutes = contacts.filter((c) => c.scope === "company");
  const hasDirectFounderRoute = directRoutes.some(
    (c) => c.attribution === "published",
  );
  const routingContact = contacts.find(
    (c) => c.routing !== "unknown" && c.routingSourceUrl,
  );
  const outreach = recommendedOutreachPath(
    contacts,
    profile?.preferences.intent,
  );

  return (
    <article>
      <Link href={back} className="btn btn-ghost -ml-2.5 mb-6">
        <ArrowLeft aria-hidden className="size-4" /> Discovery
      </Link>

      <header className="founder-identity grid gap-4 lg:grid-cols-[1fr_auto] lg:items-center">
        <div className="flex min-w-0 items-start gap-3 sm:gap-5">
          <Monogram name={founder.name} size={64} />
          <div>
            <h1 className="display">{founder.name}</h1>
            <p className="mt-3 text-lg text-ink-2">
              {founder.role},{" "}
              <a
                href={company.website}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-ink underline decoration-line-strong underline-offset-4 hover:decoration-accent"
              >
                {company.name}
              </a>
            </p>
            <p className="mt-2 text-sm text-ink-3">
              {company.location ?? "Location unavailable"},{" "}
              {company.industries.join(", ")}
            </p>
            <p className="num mt-1 text-xs text-ink-3">
              Checked {founder.checkedAt}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-start gap-2.5 lg:items-end">
          <div className="flex flex-wrap items-center gap-2">
            <BookmarkButton
              founderId={founder.id}
              founderName={founder.name}
              variant="pill"
            />
            {profileState.state === "loading" ? (
              <button
                type="button"
                disabled
                className="btn btn-secondary h-12 px-5 text-[15px]"
              >
                Checking profile…
              </button>
            ) : profile ? (
              <Link
                href={`/app/studio/?id=${founder.id}${from ? `&from=${encodeURIComponent(from)}` : ""}`}
                className="btn btn-primary h-12 px-5 text-[15px]"
              >
                <PenLine aria-hidden className="size-4" /> Draft introduction
              </Link>
            ) : (
              <Link
                href={`/app/profile/?next=${encodeURIComponent(`/app/studio/?id=${founder.id}${from ? `&from=${encodeURIComponent(from)}` : ""}`)}`}
                className="btn btn-primary h-12 px-5 text-[15px]"
              >
                <PenLine aria-hidden className="size-4" /> Set up profile to
                draft
              </Link>
            )}
          </div>
          {profileState.state === "loading" && (
            <p className="text-xs text-ink-3">
              Checking active profile before drafting.
            </p>
          )}
          {profileState.state !== "loading" && !profile && (
            <p className="max-w-xs text-xs text-ink-2 lg:text-right">
              Drafts only cite confirmed candidate facts. Select a sample or
              save your profile first.
            </p>
          )}
        </div>
      </header>

      {profile && (
        <section
          aria-labelledby="common-ground-h"
          className="workspace-panel mt-5 grid gap-4 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)_minmax(0,0.8fr)] md:items-center"
        >
          <div className="flex min-w-0 items-center gap-3">
            <Monogram
              name={profile.displayName.replace("Synthetic candidate · ", "")}
              size={40}
            />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-ink-3">
                Your profile{isSample(profile) ? " · sample" : ""}
              </p>
              <p className="truncate text-sm font-semibold text-ink">
                {profile.displayName.replace("Synthetic candidate · ", "")}
              </p>
            </div>
          </div>

          <div className="min-w-0 border-y border-line py-3 md:border-x md:border-y-0 md:px-5 md:py-1">
            <div className="flex items-center gap-2">
              <OverlapMotif
                size={18}
                tone={
                  row && row.factors.some((f) => (f.score ?? 0) > 0)
                    ? "default"
                    : "muted"
                }
              />
              <h2
                id="common-ground-h"
                className="text-xs font-semibold tracking-[-0.01em] text-ink"
              >
                Common ground
              </h2>
            </div>
            {row && row.factors.some((f) => (f.score ?? 0) > 0) ? (
              <ul className="mt-2 flex flex-wrap gap-1.5 text-xs">
                {row.factors
                  .filter((f) => (f.score ?? 0) > 0)
                  .map((f) => (
                    <li
                      key={f.factor}
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-medium ${
                        f.factor === "background"
                          ? "bg-accent-soft text-accent-strong ring-1 ring-accent/20"
                          : "bg-paper text-ink-2 ring-1 ring-line"
                      }`}
                    >
                      {f.factor === "background"
                        ? "Shared background"
                        : f.factor === "skills"
                          ? "Company topic overlap"
                          : f.factor === "role"
                            ? "Company role alignment"
                            : f.factor === "industry"
                              ? "Shared sector"
                              : "Shared city"}
                    </li>
                  ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-xs leading-relaxed text-ink-3">
                No shared background or product overlap established from public
                catalog records.
              </p>
            )}
          </div>

          <div className="flex min-w-0 items-center gap-3 md:justify-end md:text-right">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-ink-3">
                {company.name}
              </p>
              <p className="truncate text-sm font-semibold text-ink">
                {founder.name}
              </p>
            </div>
            <Monogram name={founder.name} size={40} />
          </div>
        </section>
      )}

      <div className="grid gap-5 pt-5 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,20rem)]">
        <div className="space-y-5">
          <section aria-labelledby="match-h" className="workspace-panel">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 id="match-h" className="headline text-lg mb-2">
                  Match explanation
                </h2>
                <p
                  className="text-sm text-ink-2"
                  title="Fit describes how well available facts match. Coverage shows how much evidence could be compared."
                >
                  {profileState.state === "loading" ? (
                    "Checking active profile…"
                  ) : profile ? (
                    <>
                      Against {profile.displayName}
                      {isSample(profile) && (
                        <span className="text-mark"> (synthetic)</span>
                      )}
                    </>
                  ) : profileState.state === "error" ? (
                    "Active profile could not be loaded."
                  ) : (
                    "No profile selected."
                  )}
                </p>
                {row && row.fit !== null && (
                  <p
                    className={`mt-1 text-xs ${row.coverage < 0.5 ? "text-mark" : "text-ink-3"}`}
                  >
                    Supported score:{" "}
                    <strong className="num text-ink">
                      {Math.round(row.fit * row.coverage)} / 100 pts
                    </strong>{" "}
                    ({Math.round(row.fit)} fit ·{" "}
                    {Math.round(row.coverage * 100)}% coverage
                    {row.coverage < 0.5
                      ? " · limited evidence, not hiring odds"
                      : ""}
                    )
                  </p>
                )}
              </div>
              {row && (
                <FitMeter fit={row.fit} coverage={row.coverage} size="lg" />
              )}
            </div>
            {(profileState.state === "loading" || rows.state === "loading") && (
              <Loading label="Checking match" />
            )}
            {profileState.state === "error" && (
              <ErrorNotice
                error={profileState.error}
                action={
                  <Link
                    className="btn btn-secondary"
                    href={`/app/profile/?next=${encodeURIComponent(`/app/founder/?id=${founder.id}${from ? `&from=${encodeURIComponent(from)}` : ""}`)}`}
                  >
                    Check profile
                  </Link>
                }
              />
            )}
            {profile && row && (
              <FactorTable
                factors={row.factors}
                evidence={[...evidence, ...(profile?.evidence ?? [])]}
              />
            )}
            {profileState.state === "empty" && (
              <Notice
                title="Choose a profile to see the match"
                action={
                  <>
                    {sampleCandidates.map((sample) => (
                      <button
                        key={sample.id}
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => select(sample.id)}
                      >
                        {sample.displayName.replace(
                          "Synthetic candidate · ",
                          "Sample: ",
                        )}
                      </button>
                    ))}
                    <Link
                      className="btn btn-ghost"
                      href={`/app/profile/?next=${encodeURIComponent(`/app/founder/?id=${founder.id}${from ? `&from=${encodeURIComponent(from)}` : ""}`)}`}
                    >
                      Open profile
                    </Link>
                  </>
                }
              >
                Choose a synthetic sample for immediate scoring or create a
                personal profile to preserve your match context.
              </Notice>
            )}
          </section>

          <section aria-labelledby="company-h" className="workspace-panel">
            <h2 id="company-h" className="headline text-lg mb-3">
              The company
            </h2>
            <p className="headline text-2xl sm:text-[1.75rem]">
              {company.description}
            </p>
            <dl className="mt-6 grid gap-5 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-semibold">India connection</dt>
                <dd className="mt-1 text-ink-2">{company.indiaRelation}</dd>
              </div>
              <div>
                <dt className="font-semibold">Why it is in the catalog</dt>
                <dd className="mt-1 text-ink-2">
                  {company.selectionRationale}
                </dd>
              </div>
              {company.stage && (
                <div>
                  <dt className="font-semibold">Company stage</dt>
                  <dd className="mt-1 text-ink-2">
                    {
                      {
                        "early-stage": "Early stage",
                        "growth-stage": "Growth stage",
                        scaleup: "Scaleup",
                      }[company.stage]
                    }
                  </dd>
                </div>
              )}
            </dl>
            <ul className="rule-list mt-5 border-t border-line">
              {companyFacts.slice(0, 3).map((fact) => (
                <EvidenceItem key={fact.id} fact={fact} />
              ))}
            </ul>
            {companyFacts.length > 3 && (
              <details className="border-t border-line pt-2.5 text-xs">
                <summary className="cursor-pointer font-medium text-accent hover:underline">
                  Show {companyFacts.length - 3} more public sources
                </summary>
                <ul className="rule-list mt-1">
                  {companyFacts.slice(3).map((fact) => (
                    <EvidenceItem key={fact.id} fact={fact} />
                  ))}
                </ul>
              </details>
            )}
          </section>

          <section aria-labelledby="bg-h" className="workspace-panel">
            <h2 id="bg-h" className="headline text-lg mb-3">
              Background
            </h2>
            {background.length ? (
              <ul className="rule-list border-y border-line">
                {background.map((fact) => (
                  <EvidenceItem key={fact.id} fact={fact} />
                ))}
              </ul>
            ) : (
              <Notice title="No sourced background yet" />
            )}
            {founder.profileUrl && (
              <p className="mt-2 text-sm">
                <SourceLink standalone href={founder.profileUrl}>
                  Public profile
                </SourceLink>
              </p>
            )}
          </section>
        </div>

        <aside
          aria-label="Founder contact details"
          className="space-y-4 lg:sticky lg:top-8 lg:self-start"
        >
          <section aria-labelledby="outreach-h" className="workspace-panel">
            <h2 id="outreach-h" className="eyebrow mb-2">
              Recommended outreach path
            </h2>
            <p className="font-semibold text-ink">{outreach.heading}</p>
            <p className="mt-1 text-sm text-ink-2">{outreach.guidance}</p>
            {outreach.secondaryNote && (
              <p className="mt-1.5 text-xs text-ink-3">
                {outreach.secondaryNote}
              </p>
            )}
            {outreach.primaryRoute?.sourceUrl && (
              <p className="mt-1 text-sm">
                <SourceLink standalone href={outreach.primaryRoute.sourceUrl}>
                  {actionLabel(
                    outreach.primaryRoute,
                    outreach.primaryRoute.scope === "founder"
                      ? founder.name
                      : company.name,
                  )}
                </SourceLink>
              </p>
            )}
          </section>

          <section aria-labelledby="contact-h" className="workspace-panel">
            <h2 id="contact-h" className="headline text-lg mb-1">
              Contact and routing
            </h2>
            <p className="text-xs text-ink-3">
              {hasDirectFounderRoute
                ? "Founder-published route below; mailbox deliverability remains unknown."
                : companyRoutes.length || founderProfiles.length
                  ? `No direct founder email is published. Verified alternatives below belong to ${company.name} or public founder profiles, not a private inbox.`
                  : `No public direct or alternative contact route is recorded for ${founder.name}.`}
            </p>
            <ul className="rule-list mt-1">
              {directRoutes.map((contact) => (
                <ContactRow
                  key={contact.id}
                  contact={contact}
                  evidence={evidence}
                  fallbackOwner={founder.name}
                />
              ))}
            </ul>
            {founderProfiles.length > 0 && (
              <div className="mt-3 border-t border-line pt-3">
                <h3 className="eyebrow">Founder public profiles</h3>
                <ul className="rule-list">
                  {founderProfiles.map((contact) => (
                    <ContactRow
                      key={contact.id}
                      contact={contact}
                      evidence={evidence}
                      fallbackOwner={founder.name}
                    />
                  ))}
                </ul>
              </div>
            )}
            {companyRoutes.length > 0 && (
              <div className="mt-3 border-t border-line pt-3">
                <h3 className="eyebrow">Company alternatives</h3>
                <ul className="rule-list">
                  {companyRoutes.map((contact) => (
                    <ContactRow
                      key={contact.id}
                      contact={contact}
                      evidence={evidence}
                      fallbackOwner={company.name}
                    />
                  ))}
                </ul>
              </div>
            )}
            <div className="mt-3 space-y-1.5 border-t border-line pt-3 text-xs text-ink-3">
              {routingContact && (
                <p>
                  Domain routing: {routingCopy[routingContact.routing]}{" "}
                  {routingContact.routingSourceUrl && (
                    <SourceLink href={routingContact.routingSourceUrl}>
                      DNS record
                    </SourceLink>
                  )}
                </p>
              )}
              <p>
                Unknown: individual mailbox deliverability, reply likelihood and
                open-role availability.
              </p>
              {!careers && (
                <p>
                  No public careers route in the catalog for {company.name}.
                </p>
              )}
            </div>
          </section>
          <section className="rounded-xl bg-accent-soft p-4 text-sm text-ink-2">
            <p>
              Drafts are written for you to review and self-test. CommonGround
              never emails founders, probes mailboxes or claims open roles.
            </p>
          </section>
        </aside>
      </div>
    </article>
  );
}
