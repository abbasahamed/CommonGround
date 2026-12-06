import type {
  AdapterState,
  CandidateProfile,
  Company,
  Contact,
  Draft,
  Evidence,
  Founder,
  LocalPersistenceState,
  OutreachEvent,
  Recommendation,
  TestTransportState,
  ThemePreference,
} from "../domain/contracts";
import type { DiscoveryFilters } from "../matching/rank";
import type { ResumeImport } from "../resume/pdf";
import type { SelfTestRequest } from "../test-transport/mailto";

export type FounderDetail = {
  founder: Founder;
  company: Company;
  contacts: Contact[];
  evidence: Evidence[];
};

export interface WorkspaceAdapter {
  profile: {
    get(id: string): Promise<AdapterState<CandidateProfile>>;
    delete(id: string, revision: number): Promise<AdapterState<boolean>>;
    save(
      profile: CandidateProfile,
      expectedRevision: number | null,
    ): Promise<AdapterState<CandidateProfile>>;
  };
  resume: { import(file: File): Promise<AdapterState<ResumeImport>> };
  discovery: {
    list(
      profile?: CandidateProfile,
      filters?: DiscoveryFilters,
    ): Promise<AdapterState<Recommendation[]>>;
    detail(founderId: string): Promise<AdapterState<FounderDetail>>;
  };
  drafts: {
    get(id: string): Promise<AdapterState<Draft>>;
    list(founderId: string): Promise<AdapterState<Draft[]>>;
    latest(founderId: string): Promise<AdapterState<Draft>>;
    generate(
      founderId: string,
      profile: CandidateProfile,
    ): Promise<AdapterState<Draft>>;
    save(
      draft: Draft,
      expectedRevision: number | null,
    ): Promise<AdapterState<Draft>>;
  };
  testEmail: {
    localAvailable(): Promise<boolean>;
    handoff(
      draft: Draft,
      request: SelfTestRequest,
    ): Promise<
      AdapterState<{ approvalId: string; mailto: string; isNew: boolean }>
    >;
    confirmReceipt(
      approvalId: string,
      attested: boolean,
    ): Promise<AdapterState<OutreachEvent>>;
    recordLaunchFailure(
      approvalId: string,
    ): Promise<AdapterState<OutreachEvent>>;
    capture(
      draft: Draft,
      approvedRevision: number,
    ): Promise<AdapterState<OutreachEvent>>;
    prepare(
      draft: Draft,
      request: SelfTestRequest,
    ): Promise<AdapterState<TestTransportState>>;
  };
  outreach: {
    list(): Promise<AdapterState<OutreachEvent[]>>;
    recordOutcome(
      founderId: string,
      outcome: "replied" | "meeting" | "closed",
    ): Promise<AdapterState<OutreachEvent>>;
  };
  theme: {
    get(): Promise<AdapterState<ThemePreference>>;
    save(theme: ThemePreference): Promise<AdapterState<ThemePreference>>;
  };
  storage: { status(): Promise<LocalPersistenceState> };
}
