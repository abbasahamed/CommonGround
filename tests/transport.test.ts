import { describe, expect, it } from "vitest";

import { prepareSelfTest } from "../src/test-transport/mailto";

const draft = {
  revision: 1,
  subject: "Review & test",
  body: "First line\n?bcc=synthetic@example.test\nLínea",
};
const consent = {
  ownedAddress: "self+sample@example.test",
  confirmsOwnership: true,
  approvedRevision: 1,
};

describe("self-test transport boundary", () => {
  it("prepares one RFC-encoded address and only the subject and body", () => {
    const result = prepareSelfTest(consent, draft, ["postman.com"]);
    const url = new URL(result.mailto);
    expect(url.pathname).toBe("self%2Bsample@example.test");
    expect(Array.from(url.searchParams.keys())).toEqual(["subject", "body"]);
    expect(url.searchParams.get("subject")).toBe("Review & test");
    expect(url.searchParams.get("body")).toBe(
      "First line\r\n?bcc=synthetic@example.test\r\nLínea",
    );
    expect(result.state).toBe("prepared");
  });

  it.each([
    "a@example.test,b@example.test",
    "a@example.test;b@example.test",
    "a@example.test\r\nBcc:a@else.test",
    "a%0d%0a@example.test",
    "a@example.test?cc=b@else.test",
    "a@postman.com",
    "a@staff.postman.com",
    "a..b@example.test",
    "a@example.test\n",
    "a\n@example.test",
  ])("rejects destination %s", (ownedAddress) => {
    expect(() =>
      prepareSelfTest({ ...consent, ownedAddress }, draft, ["postman.com"]),
    ).toThrow();
  });

  it("rejects subject header injection before URL encoding", () => {
    expect(() =>
      prepareSelfTest(
        consent,
        { ...draft, subject: "Hi\r\nBcc:a@else.test" },
        [],
      ),
    ).toThrow();
  });

  it("requires ownership confirmation and a matching revision", () => {
    expect(() =>
      prepareSelfTest({ ...consent, confirmsOwnership: false }, draft, []),
    ).toThrow();
    expect(() =>
      prepareSelfTest({ ...consent, approvedRevision: 0 }, draft, []),
    ).toThrow();
  });
});
