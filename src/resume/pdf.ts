import type { TextContent } from "pdfjs-dist/types/src/display/api";
import {
  parseResumeDocument,
  suggestResume,
  type ResumeDocumentResult,
} from "./suggest";

export type ResumeImport = {
  text: string;
  pageCount: number;
  nextStep: "manual_review";
  suggestions: ReturnType<typeof suggestResume>;
  insights?: ResumeDocumentResult;
};

export class ResumeImportError extends Error {
  constructor(
    readonly code: "unsupported" | "invalid_input",
    message: string,
  ) {
    super(message);
  }
}

export async function importResume(file: File): Promise<ResumeImport> {
  if (
    !file.name.toLowerCase().endsWith(".pdf") ||
    (file.type && file.type !== "application/pdf")
  ) {
    throw new ResumeImportError(
      "unsupported",
      "Choose a text PDF or enter your profile manually.",
    );
  }
  if (!file.size || file.size > 5 * 1024 * 1024) {
    throw new ResumeImportError(
      "invalid_input",
      "Choose a nonempty PDF up to 5 MiB.",
    );
  }
  const data = new Uint8Array(await file.arrayBuffer());
  const header = new TextDecoder().decode(data.subarray(0, 1024));
  if (!header.includes("%PDF-")) {
    throw new ResumeImportError(
      "invalid_input",
      "This file could not be read as a PDF.",
    );
  }

  const { GlobalWorkerOptions, getDocument } = await import("pdfjs-dist");
  GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
  const task = getDocument({ data, stopAtErrors: true, useSystemFonts: true });
  const timeout = setTimeout(() => void task.destroy().catch(() => {}), 10_000);

  try {
    const pdf = await task.promise;
    if (pdf.numPages > 10)
      throw new ResumeImportError(
        "invalid_input",
        "Use a CV of ten pages or fewer.",
      );
    const pages: string[] = [];
    let remaining = 100_000;
    for (let index = 1; index <= pdf.numPages; index++) {
      const page = await pdf.getPage(index);
      const reader = page
        .streamTextContent()
        .getReader() as ReadableStreamDefaultReader<TextContent>;
      const rawItems: {
        str: string;
        x: number;
        y: number;
        w: number;
        h: number;
        hasEOL: boolean;
      }[] = [];
      try {
        for (;;) {
          const chunk = await reader.read();
          if (chunk.done) break;
          for (const item of chunk.value.items) {
            if (!("str" in item)) continue;
            remaining -= item.str.length + 1;
            if (remaining < 0) {
              throw new ResumeImportError(
                "invalid_input",
                "This PDF contains too much text. Use a shorter CV or enter facts manually.",
              );
            }
            const t = Array.isArray(item.transform) ? item.transform : [];
            const x = typeof t[4] === "number" ? t[4] : 0;
            const y = typeof t[5] === "number" ? t[5] : 0;
            const scaleY = typeof t[3] === "number" ? Math.abs(t[3]) : 0;
            const h = item.height > 0 ? item.height : scaleY > 0 ? scaleY : 10;
            const w = typeof item.width === "number" ? item.width : 0;
            rawItems.push({
              str: item.str,
              x,
              y,
              w,
              h,
              hasEOL: Boolean(item.hasEOL),
            });
          }
        }
      } finally {
        reader.releaseLock();
      }
      const parts: string[] = [];
      let prev:
        { x: number; y: number; w: number; h: number; str: string } | undefined;
      let pendingEOL = false;
      for (const cur of rawItems) {
        if (!cur.str.trim()) {
          if (cur.hasEOL) pendingEOL = true;
          else if (cur.str && parts.length > 0 && !pendingEOL) {
            parts.push(" ");
          }
          continue;
        }
        if (prev) {
          const lineH = Math.max(Math.min(prev.h, cur.h), 1);
          const tol = Math.max(lineH * 0.45, 0.4);
          const yDiff = Math.abs(cur.y - prev.y);
          if (pendingEOL || yDiff > tol) {
            const paraGap =
              prev.y - cur.y > lineH * 1.7 ||
              cur.y - prev.y > Math.max(lineH * 2.5, 24);
            parts.push(paraGap && parts.length > 0 ? "\n\n" : "\n");
          } else {
            const xGap = cur.x - (prev.x + prev.w);
            if (xGap > Math.max(cur.h * 2.2, 16)) {
              parts.push("  ");
            } else if (xGap > Math.max(cur.h * 0.12, 0.8)) {
              parts.push(" ");
            }
          }
        }
        parts.push(cur.str);
        prev = { x: cur.x, y: cur.y, w: cur.w, h: cur.h, str: cur.str };
        pendingEOL = cur.hasEOL;
      }
      pages.push(parts.join("").trim());
    }
    const text = pages.join("\n\n").trim();
    if (!text)
      throw new ResumeImportError(
        "unsupported",
        "No text was found. Enter your profile manually.",
      );
    const insights = parseResumeDocument(pages);
    return {
      text,
      pageCount: pdf.numPages,
      nextStep: "manual_review",
      suggestions: {
        displayName: insights.displayName,
        facts: insights.facts,
      },
      insights,
    };
  } catch (error) {
    if (error instanceof ResumeImportError) throw error;
    if (error instanceof Error && error.name === "PasswordException")
      throw new ResumeImportError(
        "unsupported",
        "This PDF is password-protected. Use an unlocked copy or enter facts manually.",
      );
    throw new ResumeImportError(
      "invalid_input",
      "The PDF could not be read. Try another file or enter your profile manually.",
    );
  } finally {
    clearTimeout(timeout);
    if (!task.destroyed) await task.destroy();
  }
}
