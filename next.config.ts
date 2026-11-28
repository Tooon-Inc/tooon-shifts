import type { NextConfig } from "next";

const config: NextConfig = {
  // Tooon のキーはサーバーだけで使う。ブラウザーに出る環境変数（NEXT_PUBLIC_）にしない
  poweredByHeader: false,
  // @tooon-inc/ui は TypeScript のまま配っている
  transpilePackages: ["@tooon-inc/ui"],
};

export default config;
