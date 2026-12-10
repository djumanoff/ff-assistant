import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: process.env.VERCEL ? undefined : "standalone",
  serverExternalPackages: ["pdfkit", "exceljs"],
  outputFileTracingIncludes: { "/api/**/*": ["./public/fonts/**/*"] },
};

export default nextConfig;
