---
title: "Cancer Ecosystems and Metastasis Lab"
layout: splash
---

<section class="home-intro">
  <h1>Cancer Ecosystems and Metastasis Lab</h1>
  <p class="home-tagline">Understanding cancer as a dynamic ecosystem.</p>
</section>

<div class="home-banner">
  <img
    src="{{ '/assets/images/banner/banner.svg' | relative_url }}"
    alt="CEMLab banner"
    loading="eager"
    decoding="async"
    width="2172"
    height="240"
  >
</div>

<section class="home-section home-mission">
  <h2>Scientific Mission</h2>
  <p>
    Cancer is a dynamic ecosystem shaped by cellular heterogeneity, plasticity and interactions between malignant cells and their surrounding environment.
  </p>
  <p>
    At CEMLab, we investigate how these interactions influence tumour progression, metastatic dissemination and systemic immune responses. We combine experimental cancer biology with single-cell and spatial genomics and computational approaches to understand the mechanisms governing cancer progression and therapeutic response.
  </p>
</section>

<section class="home-section">
  <h2>Research Directions</h2>
  <div class="research-list">
    {%- for research in site.research -%}
      <article class="research-list-item">
        <h3><a href="{{ research.url | relative_url }}">{{ research.title }}</a></h3>
        <p>{{ research.summary }}</p>
      </article>
    {%- endfor -%}
  </div>
</section>

<section class="home-section">
  <h2>Institutional Affiliations</h2>
  <div class="home-affiliations">
    <div class="home-affiliations-links">
      {%- for affiliation in site.data.affiliations -%}
        <a href="{{ affiliation.url }}" target="_blank" rel="noopener">{{ affiliation.name }}</a>
      {%- endfor -%}
    </div>
    {%- assign ijb = site.data.affiliations | where: "id", "institut-jules-bordet" | first -%}
    {%- if ijb -%}
    <div class="home-affiliation-logo">
      <img
        src="{{ ijb.logo | relative_url }}"
        alt="{{ ijb.logo_alt | default: ijb.name }}"
        width="1628"
        height="470"
      >
    </div>
    {%- endif -%}
  </div>
</section>
