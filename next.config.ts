import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@resvg/resvg-js"],
  async redirects() {
    return [
      // 将裸域名 (goeast.ai) 永久重定向到 www 版本，解决重复内容问题
      {
        source: "/:path*",
        has: [{ type: "host", value: "goeast.ai" }],
        destination: "https://www.goeast.ai/:path*",
        permanent: true,
      },
      // Move only the public landing page; keep order links, logins and payment returns intact.
      {
        source: "/shanghai-arrival-check",
        destination: "/china-arrival-check",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
