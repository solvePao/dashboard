import { defineConfig } from "cf/config";

export default defineConfig({
  accountId: "eb7edc81b33d5f40d1f026bfd37f3a49",
  worker: {
    name: "dashboard-nest",
    compatibilityDate: "2026-09-29",
    workersDev: false,
    previewUrls: false,
    domains: ["nest.solvepao.com"],
    assets: {
      notFoundHandling: "single-page-application",
    },
  },
});
