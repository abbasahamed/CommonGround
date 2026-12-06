import { createLocalAdapter } from "../../src/adapters/local";

const phase2 = createLocalAdapter("commonground-browser-check");
declare global {
  interface Window {
    phase2: typeof phase2;
  }
}
window.phase2 = phase2;
