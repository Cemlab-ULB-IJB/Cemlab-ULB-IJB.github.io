import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://cemlab-ulb-ijb.github.io",
  // favicons and the social preview are shared with the Hugo site
  publicDir: "../static",
  vite: { server: { fs: { allow: [".."] } } },
  // the same addresses the Hugo site redirects
  redirects: {
    "/teams": "/research/",
    "/software": "/resources/",
    "/teams/cellular-heterogeneity": "/research/cancer-cell-plasticity/",
    "/teams/metastatic-progression": "/research/cancer-cell-plasticity/",
    "/teams/cancer-ecosystems": "/research/cancer-ecosystems/",
    "/teams/systemic-immunity": "/research/systemic-immunity/",
  },
});
