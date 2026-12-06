import type { CandidateProfile, Contact } from "../domain/contracts";

export type ContactCategory =
  | "DIRECT CONTACT"
  | "PROFESSIONAL PROFILE"
  | "CAREER ROUTE"
  | "COMMUNITY ROUTE"
  | "BUSINESS SUPPORT"
  | "UNKNOWN";

export type OutreachRecommendation = {
  category: ContactCategory;
  heading: string;
  guidance: string;
  secondaryNote?: string;
  primaryRoute?: Contact;
};

export function classifyContact(contact: Contact): {
  category: ContactCategory;
  label: string;
} {
  if (
    contact.scope === "founder" &&
    contact.attribution === "published" &&
    (contact.channel === "email" || contact.channel === "form")
  ) {
    return { category: "DIRECT CONTACT", label: "Direct contact" };
  }
  if (
    contact.scope === "founder" &&
    contact.attribution === "published" &&
    contact.channel === "profile"
  ) {
    return {
      category: "PROFESSIONAL PROFILE",
      label: "Professional profile",
    };
  }
  if (contact.attribution === "company" && contact.channel === "careers") {
    return { category: "CAREER ROUTE", label: "Career route" };
  }
  if (contact.attribution === "company" && contact.channel === "profile") {
    return { category: "COMMUNITY ROUTE", label: "Community route" };
  }
  if (contact.attribution === "company" && contact.channel === "form") {
    return { category: "BUSINESS SUPPORT", label: "Business support" };
  }
  return { category: "UNKNOWN", label: "Unknown" };
}

export function recommendedOutreachPath(
  contacts: readonly Contact[],
  intent?: CandidateProfile["preferences"]["intent"],
): OutreachRecommendation {
  const directForm = contacts.find(
    (c) =>
      c.scope === "founder" &&
      c.attribution === "published" &&
      c.channel === "form" &&
      c.sourceUrl,
  );
  const directEmail = contacts.find(
    (c) =>
      c.scope === "founder" &&
      c.attribution === "published" &&
      c.channel === "email" &&
      c.sourceUrl,
  );
  const founderProfile = contacts.find(
    (c) =>
      c.scope === "founder" &&
      c.attribution === "published" &&
      c.channel === "profile" &&
      c.sourceUrl,
  );
  const careers = contacts.find(
    (c) =>
      c.attribution === "company" && c.channel === "careers" && c.sourceUrl,
  );
  const communityRepo = contacts.find(
    (c) =>
      c.attribution === "company" &&
      c.channel === "profile" &&
      c.sourceUrl?.includes("github.com/"),
  );
  const communityOther = contacts.find(
    (c) =>
      c.attribution === "company" && c.channel === "profile" && c.sourceUrl,
  );
  const businessSupport = contacts.find(
    (c) => c.attribution === "company" && c.channel === "form" && c.sourceUrl,
  );

  if (intent === "internship" && careers) {
    return {
      category: "CAREER ROUTE",
      heading: "Start with the official careers portal",
      guidance:
        "Use the company's official careers page for formal applications. Listing a careers link does not verify current openings for your role.",
      secondaryNote: founderProfile
        ? "Use the founder's public profile to read their technical work; it is not a confirmed direct inbox."
        : undefined,
      primaryRoute: careers,
    };
  }

  if (directForm) {
    return {
      category: "DIRECT CONTACT",
      heading: "Founder-published contact form",
      guidance:
        "This form is published by the founder. Review its stated purpose before making an enquiry.",
      primaryRoute: directForm,
    };
  }

  if (directEmail) {
    return {
      category: "DIRECT CONTACT",
      heading: "Founder-published email source",
      guidance:
        "The founder publishes a business email at the linked source. Review it carefully; mailbox deliverability remains unknown.",
      primaryRoute: directEmail,
    };
  }

  if (intent === "collaboration" && communityRepo) {
    return {
      category: "COMMUNITY ROUTE",
      heading: "Open-source project repository",
      guidance:
        "Review the repository and any published guidelines to inspect technical work. Accepting external contributions is unverified unless stated there; do not post unsolicited pitches in issues.",
      primaryRoute: communityRepo,
    };
  }

  if (founderProfile) {
    return {
      category: "PROFESSIONAL PROFILE",
      heading: "Founder-authored public profile",
      guidance:
        "Public profile authored by the founder, not a confirmed email inbox. Read their technical work for context; direct reply availability is unverified.",
      secondaryNote: careers
        ? "A separate official careers portal is listed below for formal applications (active hiring is not verified)."
        : undefined,
      primaryRoute: founderProfile,
    };
  }

  if (careers) {
    return {
      category: "CAREER ROUTE",
      heading: "Official company careers portal",
      guidance:
        "Use the company's official careers page for formal role applications. Listing a careers link does not verify current openings.",
      primaryRoute: careers,
    };
  }

  const community = communityRepo ?? communityOther;
  if (community) {
    return {
      category: "COMMUNITY ROUTE",
      heading: communityRepo
        ? "Open-source engineering repository"
        : "Official company community channel",
      guidance:
        "Explore public engineering work or community updates for context. Avoid posting unsolicited introduction pitches in issues or forums.",
      primaryRoute: community,
    };
  }

  if (businessSupport) {
    return {
      category: "BUSINESS SUPPORT",
      heading: "No introduction channel established",
      guidance:
        "This company channel is intended for customer or commercial assistance and is not recommended for internship outreach.",
      secondaryNote:
        "Explore other relevant founders or official company hiring pages before sending a cold enquiry.",
    };
  }

  return {
    category: "UNKNOWN",
    heading: "No contact route established",
    guidance:
      "No suitable founder contact method was established. Explore other relevant founders or the company's official hiring channels.",
  };
}
