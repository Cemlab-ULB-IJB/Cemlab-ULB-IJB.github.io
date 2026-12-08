---
title: "Cancer Ecosystems and Metastasis Lab"
layout: splash
feature_row:
  - title: "Research"
    excerpt: "Experimental models of tumour–microenvironment crosstalk, and computational simulations of metastatic spread."
    url: "/research/"
    button_label: "Browse research areas →"
  - title: "People"
    excerpt: "Principal investigator and laboratory members."
    url: "/people/"
    button_label: "View lab members →"
  - title: "Publications"
    excerpt: "Scientific work, preprints, and published articles."
    url: "/publications/"
    button_label: "See publications →"
---

<div class="home-banner">
  <img
    srcset="
      {{ '/assets/images/banner/banner-1920.webp' | relative_url }} 1920w,
      {{ '/assets/images/banner/banner-3840.webp' | relative_url }} 3840w,
      {{ '/assets/images/banner/banner-7680.webp' | relative_url }} 7680w
    "
    sizes="
      (min-width: 3840px) 3840px,
      (min-width: 1920px) 1920px,
      100vw
    "
    src="{{ '/assets/images/banner/banner-3840.webp' | relative_url }}"
    alt="CEMLab banner"
    fetchpriority="high"
    width="3840"
    height="424"
    decoding="async"
  >
</div>

<section class="home-intro">
  <h1>Cancer Ecosystems and Metastasis Lab</h1>

  <p class="home-lead">
    We investigate how cellular heterogeneity, plasticity and
    interactions within cancer ecosystems shape metastatic
    progression, combining experimental cancer biology with
    computational approaches.
  </p>
</section>

<div class="home-section">
  {% include feature_row %}
</div>

<div class="home-section">
  <h2>Institutional Affiliations</h2>

  <div class="home-affiliations">
    <a href="https://www.bordet.be/" target="_blank" rel="noopener">
      Institut Jules Bordet
    </a>
    ·
    <a href="https://ulb.be/" target="_blank" rel="noopener">
      Université libre de Bruxelles
    </a>
  </div>
</div>
