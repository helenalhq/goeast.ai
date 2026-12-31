// This module is used only by the server-rendered preview product page.
// Never expose sandbox checkout on production, staging, local dev or another PR.
const TEST_BRANCH = "feat/goeast-guide-first-pdf-kit-20261231";
const TEST_PRODUCT_URL = "https://creem.io/test/product/prod_5wpoOlJqBN2CdjGaX8Dif1";
export function backupKitTestCheckout(env: NodeJS.ProcessEnv = process.env): string | null {
  return env.VERCEL_ENV === "preview" && env.VERCEL_GIT_COMMIT_REF === TEST_BRANCH ? TEST_PRODUCT_URL : null;
}
