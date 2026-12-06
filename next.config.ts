import type { NextConfig } from "next";

const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  generateBuildId: () => "commonground-static-v1",
  turbopack: { root: process.cwd() },
};

export default config;
