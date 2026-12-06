import type { Draft, TestTransportState } from "../domain/contracts";

export type SelfTestRequest = {
  ownedAddress: string;
  confirmsOwnership: boolean;
  approvedRevision: number;
};

const localPart = /^[a-z0-9_+.-]{1,64}$/i;
const dnsName = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

export function prepareSelfTest(
  input: SelfTestRequest,
  draft: Pick<Draft, "revision" | "subject" | "body">,
  blockedDomains: readonly string[],
): Extract<TestTransportState, { state: "prepared" }> {
  if (!input.confirmsOwnership || input.approvedRevision !== draft.revision) {
    throw new Error("Confirm the owned mailbox and current draft revision.");
  }
  const [local, domain, extra] = input.ownedAddress.split("@");
  if (
    input.ownedAddress.length > 254 ||
    /[\s\u0000-\u001f\u007f]/.test(input.ownedAddress) ||
    extra !== undefined ||
    !domain ||
    !localPart.test(local) ||
    /^\.|\.$|\.\./.test(local) ||
    !dnsName.test(domain)
  ) {
    throw new Error(
      "Provide one standard email address for a mailbox you own.",
    );
  }

  const hostname = domain.toLowerCase();
  if (
    blockedDomains.some(
      (blocked) => hostname === blocked || hostname.endsWith(`.${blocked}`),
    )
  ) {
    throw new Error("A catalog domain cannot be a test recipient.");
  }
  if (
    !draft.subject.trim() ||
    draft.subject.length > 200 ||
    /[\u0000-\u001f\u007f]/.test(draft.subject) ||
    !draft.body.trim() ||
    draft.body.length > 3000 ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(draft.body)
  ) {
    throw new Error(
      "Use a plain-text subject and body within the test limits.",
    );
  }

  const recipient = `${encodeURIComponent(local)}@${hostname}`;
  const subject = encodeURIComponent(draft.subject);
  const body = encodeURIComponent(draft.body.replace(/\r\n|\r|\n/g, "\r\n"));
  return {
    state: "prepared",
    mailto: `mailto:${recipient}?subject=${subject}&body=${body}`,
  };
}
