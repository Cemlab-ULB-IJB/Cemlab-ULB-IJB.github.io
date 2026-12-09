---
title: Publications
layout: single
classes: wide
---

{%- assign publications = site.data.publications -%}
{%- if publications.size > 0 -%}
  {%- assign years = publications | group_by: "year" -%}
  {%- for year in years -%}
    <section class="publication-year">
      <h2>{{ year.name }}</h2>
      {%- for publication in year.items -%}
        <article class="publication-entry">
          <h3>{{ publication.title }}</h3>
          <p>{{ publication.authors }}</p>
          <p>{{ publication.venue }} · {{ publication.year }}</p>
          {%- if publication.doi -%}
            <p><a href="https://doi.org/{{ publication.doi }}">doi:{{ publication.doi }}</a></p>
          {%- endif -%}
          {%- for link in publication.links -%}
            <p><a href="{{ link.url }}">{{ link.label }}</a></p>
          {%- endfor -%}
        </article>
      {%- endfor -%}
    </section>
  {%- endfor -%}
{%- else -%}
  <p>The CEMLab bibliography is being prepared. Verified publications will be listed here.</p>
{%- endif -%}
