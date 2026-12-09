---
title: Research
layout: single
classes: wide
---

## Research Directions

<div class="research-list">
  {%- for research in site.research -%}
    <article class="research-list-item">
      <h3><a href="{{ research.url | relative_url }}">{{ research.title }}</a></h3>
      <p>{{ research.summary }}</p>
    </article>
  {%- endfor -%}
</div>

## Complementary Approaches

Experimental cancer biology, single-cell genomics, spatial biology, and computational modelling support our biological research directions. Metastatic progression is an overarching objective across the laboratory rather than a separate research group.
