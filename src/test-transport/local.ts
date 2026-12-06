export const localCapturePath = "/__commonground_capture";

export async function localCaptureAvailable() {
  if (!["127.0.0.1", "localhost"].includes(globalThis.location?.hostname))
    return false;
  try {
    const response = await fetch(localCapturePath, {
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    return response.ok && (await response.json()).mode === "loopback-mailpit";
  } catch {
    return false;
  }
}

export async function captureLocally(
  approvalId: string,
  subject: string,
  body: string,
) {
  if (!(await localCaptureAvailable()))
    throw new Error("The loopback capture service is unavailable.");
  const response = await fetch(localCapturePath, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ approvalId, subject, body }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok)
    throw new Error(
      "No message was confirmed in the local test inbox. You can retry this approval.",
    );
  const result: unknown = await response.json();
  if (
    !result ||
    typeof result !== "object" ||
    !("messageId" in result) ||
    typeof result.messageId !== "string" ||
    !result.messageId.trim() ||
    result.messageId.length > 200
  ) {
    throw new Error("The capture service did not return a message identifier.");
  }
  return result.messageId;
}
