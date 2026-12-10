import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["pdfkit", "exceljs"],
  outputFileTracingIncludes: { "/api/**/*": ["./public/fonts/**/*"] },
};

export default nextConfig;
