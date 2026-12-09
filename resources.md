---
title: Resources
layout: single
classes: wide
redirect_from:
  - /software/
---

{%- assign categories = site.data.resources | group_by: "category" -%}
{%- for category in categories -%}
  <section class="resource-category">
    <h2>{{ category.name }}</h2>
    {%- for resource in category.items -%}
      <article class="resource-entry">
        <h3><a href="{{ resource.url }}" target="_blank" rel="noopener">{{ resource.name }}</a></h3>
        <p>{{ resource.description }}</p>
      </article>
    {%- endfor -%}
  </section>
{%- endfor -%}
