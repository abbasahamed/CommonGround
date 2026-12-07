"use client";

import { ChevronRight, FileText, PencilLine } from "lucide-react";
import { useState } from "react";

import type { Recommendation } from "../src/domain/contracts";
import { DirectoryReason, DirectoryScore } from "./directory-match";
import { SourceLink } from "./ui";

export type PreviewFounder = {
  recommendation: Recommendation;
  name: string;
  role: string;
  company: string;
  founderBg?: string;
  source?: { summary: string; url: string };
  draft?: { subject: string; body: string };
};

export function FounderPreview({ founders }: { founders: PreviewFounder[] }) {
  const [selected, setSelected] = useState(0);
  const founder = founders[selected];
  if (!founder) return null;

  return (
    <section
      id="showcase"
      tabIndex={-1}
      data-product-preview
      className="product-preview"
      aria-labelledby="preview-heading"
    >
      <header className="product-preview-title">
        <h2 id="preview-heading">Founder discovery</h2>
        <p>Sample profile · Aarav Kulkarni (Platform engineering)</p>
      </header>
      <div className="product-preview-body">
        <div className="preview-shortlist">
          <p>Ranked founders</p>
          <ul>
            {founders.map((item, index) => (
              <li key={item.recommendation.founderId}>
                <button
                  type="button"
                  aria-controls="preview-founder"
                  aria-pressed={index === selected}
                  onClick={() => setSelected(index)}
                >
                  <span>
                    <strong>{item.name}</strong>
                    <span>{item.company}</span>
                  </span>
                  <ChevronRight aria-hidden size={15} />
                </button>
              </li>
            ))}
          </ul>
        </div>
        <article
          className="preview-inspector"
          id="preview-founder"
          aria-labelledby="preview-founder-name"
          aria-live="polite"
        >
          <div
            key={founder.recommendation.founderId}
            className="preview-detail"
          >
            <header>
              <h3 id="preview-founder-name">{founder.name}</h3>
              <p>
                {founder.role} at {founder.company}
              </p>
            </header>
            <div className="preview-match">
              <div className="preview-reason">
                <DirectoryReason row={founder.recommendation} />
              </div>
              <DirectoryScore row={founder.recommendation} />
            </div>
            {founder.founderBg && (
              <p className="text-xs leading-relaxed text-ink-2">
                {founder.founderBg}
              </p>
            )}
            {founder.source && (
              <div className="preview-evidence">
                <p className="preview-evidence-label">
                  <FileText aria-hidden size={14} /> Product evidence
                </p>
                <p>{founder.source.summary}</p>
                <SourceLink href={founder.source.url}>
                  Read the source
                </SourceLink>
              </div>
            )}
          </div>
        </article>
        <PreviewIntroduction
          key={founder.recommendation.founderId}
          founder={founder}
        />
      </div>
    </section>
  );
}

function PreviewIntroduction({ founder }: { founder: PreviewFounder }) {
  const [opened, setOpened] = useState(false);
  const draft = opened ? founder.draft : undefined;
  const unavailable = opened && !founder.draft;

  return (
    <section
      className="preview-introduction"
      aria-labelledby="preview-introduction"
    >
      <h3 id="preview-introduction">
        <PencilLine aria-hidden size={17} /> Introduction
      </h3>
      {draft ? (
        <div className="preview-draft">
          <label>
            Subject
            <input className="field" defaultValue={draft.subject} />
          </label>
          <label>
            Message
            <textarea className="field" rows={7} defaultValue={draft.body} />
          </label>
          <p>Sample edits reset when you select another founder.</p>
        </div>
      ) : (
        <>
          <p>
            Start an editable draft for {founder.name} using the sample profile
            and verified public sources.
          </p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setOpened(true)}
          >
            Preview draft
          </button>
          {unavailable && (
            <p role="status">The preview draft is unavailable. Try again.</p>
          )}
        </>
      )}
      <span className="sr-only" role="status">
        {draft ? "Sample draft ready." : ""}
      </span>
    </section>
  );
}
