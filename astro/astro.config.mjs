import { defineConfig, fontProviders } from "astro/config";

export default defineConfig({
  site: "https://cemlab-ulb-ijb.github.io",
  // a page is fetched while the pointer rests on its link
  prefetch: { prefetchAll: true },
  fonts: [
    {
      name: "Schibsted Grotesk Variable",
      cssVariable: "--font",
      provider: fontProviders.npm({ remote: false }),
      weights: ["400 900"],
      styles: ["normal"],
      subsets: ["latin", "latin-ext"],
      fallbacks: ["sans-serif"],
    },
  ],
  // favicons and the social preview
  publicDir: "../static",
  vite: { server: { fs: { allow: [".."] } } },
  // addresses of earlier versions of the site
  redirects: {
    "/teams": "/research/",
    "/resources": "/publications/#resources",
    "/software": "/publications/#resources",
    "/teams/cellular-heterogeneity": "/research/cancer-cell-plasticity/",
    "/teams/metastatic-progression": "/research/cancer-cell-plasticity/",
    "/teams/cancer-ecosystems": "/research/cancer-ecosystems/",
    "/teams/systemic-immunity": "/research/systemic-immunity/",
  },
});
