import type { NextConfig } from "next";

const config: NextConfig = {
  outputFileTracingIncludes: { "/install.sh": ["./installer/install.sh", "./installer/SKILL.md"] },
};

export default config;
