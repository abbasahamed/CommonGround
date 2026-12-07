import { ArrowRight, Compass, FileCheck2, PenLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import {
  FounderPreview,
  type PreviewFounder,
} from "../components/founder-preview";
import { SampleEntry } from "../components/sample-entry";
import { Wordmark } from "../components/wordmark";
import { catalog } from "../src/catalog/catalog";
import { sampleCandidates } from "../src/fixtures/candidates";
import { rankFounders } from "../src/matching/rank";
import { generateDraft } from "../src/personalisation/draft";

export const metadata: Metadata = {
  robots: { index: true, follow: true },
};

const preview: PreviewFounder[] = rankFounders(catalog, sampleCandidates[0])
  .filter(({ tier }) => tier === "ranked")
  .slice(0, 4)
  .map((recommendation) => {
    const founder = catalog.founders.find(
      ({ id }) => id === recommendation.founderId,
    )!;
    const company = catalog.companies.find(
      ({ id }) => id === recommendation.companyId,
    )!;
    const source = catalog.evidence.find(
      ({ id }) => id === company.evidenceIds[0],
    );
    const founderRole = catalog.evidence.find(
      ({ id, quality }) =>
        id === `${founder.id}-role` && quality === "confirmed",
    );
    const founderBg = catalog.evidence.filter(
      ({ id, quality }) =>
        founder.experience.includes(id) &&
        quality === "confirmed" &&
        !id.endsWith("-role"),
    );
    const contacts = catalog.contacts.filter(
      ({ founderId }) => founderId === founder.id,
    );
    const draft = founderRole
      ? generateDraft(
          founder,
          company,
          source?.quality === "confirmed" ? source : undefined,
          founderRole,
          catalog.version,
          sampleCandidates[0],
          recommendation,
          contacts,
          founderBg,
        )
      : undefined;
    return {
      recommendation,
      name: founder.name,
      role: founder.role,
      company: company.name,
      founderBg: founderBg[0]?.summary ?? founderRole?.summary,
      source: source?.url
        ? { summary: source.summary, url: source.url }
        : undefined,
      draft: draft ? { subject: draft.subject, body: draft.body } : undefined,
    };
  });

export default function Page() {
  return (
    <div className="product-landing">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-ink px-3 py-2 text-paper focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <main id="main" tabIndex={-1}>
        <div className="marketing-stage">
          <div className="sky-clouds" aria-hidden="true">
            <span className="sky-cloud sky-cloud-a" />
            <span className="sky-cloud sky-cloud-b" />
            <span className="sky-cloud sky-cloud-c" />
            <span className="sky-cloud sky-cloud-d" />
          </div>
          <header className="marketing-wrap product-header">
            <Wordmark />
            <nav className="marketing-links" aria-label="On this page">
              <a className="btn btn-ghost" href="#showcase">
                Live demo
              </a>
              <a className="btn btn-ghost" href="#process-heading">
                How it works
              </a>
            </nav>
            <Link href="/app/" prefetch={false} className="btn btn-secondary">
              Open workspace <ArrowRight aria-hidden size={15} />
            </Link>
          </header>
          <section
            className="marketing-wrap product-hero"
            aria-labelledby="product-heading"
            data-enter
          >
            <div className="product-copy">
              <h1 id="product-heading">
                Find founders <em>worth writing to.</em>
              </h1>
              <p className="product-description">
                Match your background with {catalog.founders.length} Indian
                startup founders and prepare personal introductions grounded in
                public sources.
              </p>
              <div className="product-actions">
                <SampleEntry />
                <Link href="/app/profile/" className="btn btn-secondary">
                  Get started <ArrowRight aria-hidden size={16} />
                </Link>
              </div>
            </div>
            <div className="product-preview-frame">
              <FounderPreview founders={preview} />
            </div>
          </section>
        </div>
        <section
          className="marketing-wrap product-process"
          aria-labelledby="process-heading"
        >
          <h2 id="process-heading" className="marketing-heading">
            From search to first draft.
          </h2>
          <ol className="list-none">
            <li>
              <Compass aria-hidden size={22} />
              <h3>Find work you care about</h3>
              <p>
                Browse by industry or city, or match founders to skills and
                interests you confirm in your profile.
              </p>
            </li>
            <li>
              <FileCheck2 aria-hidden size={22} />
              <h3>Follow the evidence</h3>
              <p>
                See what contributed to a match, how much evidence was
                available, and where each fact came from.
              </p>
            </li>
            <li>
              <PenLine aria-hidden size={22} />
              <h3>Write in your own voice</h3>
              <p>
                Start with a sourced introduction. Edit it, save a revision, and
                run a self-test to your own inbox.
              </p>
            </li>
          </ol>
        </section>
        <section
          className="marketing-wrap product-close"
          aria-labelledby="close-heading"
        >
          <h2 id="close-heading" className="marketing-heading">
            See who shares your interests.
          </h2>
          <Link href="/app/profile/" className="btn btn-primary">
            Create a profile <ArrowRight aria-hidden size={16} />
          </Link>
        </section>
      </main>
      <footer className="marketing-wrap product-footer">
        <Wordmark />
        <span>Profiles and drafts stay in this browser.</span>
      </footer>
    </div>
  );
}
