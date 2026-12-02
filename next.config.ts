import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // libSQL ships a native driver for local files; keep it out of the bundle.
  serverExternalPackages: ["@libsql/client", "libsql"],
};

export default nextConfig;
