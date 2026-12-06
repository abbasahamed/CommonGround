import type { TextContent } from "pdfjs-dist/types/src/display/api";
import { suggestResume } from "./suggest";

export type ResumeImport = {
  text: string;
  pageCount: number;
  nextStep: "manual_review";
  suggestions: ReturnType<typeof suggestResume>;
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
      const parts: string[] = [];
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
            parts.push(item.str + (item.hasEOL ? "\n" : " "));
          }
        }
      } finally {
        reader.releaseLock();
      }
      pages.push(parts.join("").trim());
    }
    const text = pages.join("\n\n").trim();
    if (!text)
      throw new ResumeImportError(
        "unsupported",
        "No text was found. Enter your profile manually.",
      );
    return {
      text,
      pageCount: pdf.numPages,
      nextStep: "manual_review",
      suggestions: suggestResume(pages),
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
