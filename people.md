---
title: People
layout: single
classes: wide
---

{%- assign roles = site.data.people | group_by: "position" -%}
{%- for role in roles -%}
  <section class="people-group">
    <h2>{{ role.name }}</h2>
    {%- for person in role.items -%}
      <article class="person-profile">
        <h3>{{ person.name }}</h3>
        <p class="person-affiliations">
          {{ person.affiliations | join: " · " }} · {{ person.location }}
        </p>
        {%- if person.research.size > 0 -%}
          <p class="person-research">
            Research:
            {%- for slug in person.research -%}
              {%- assign direction = site.research | where: "slug", slug | first -%}
              {%- if direction -%}<a href="{{ direction.url | relative_url }}">{{ direction.title }}</a>{%- endif -%}{%- unless forloop.last %} · {% endunless -%}
            {%- endfor -%}
          </p>
        {%- endif -%}
        {%- if person.photo -%}
          <img src="{{ person.photo | relative_url }}" alt="{{ person.name }}" class="person-photo">
        {%- endif -%}
        {%- if person.interests -%}
          <p class="person-interests">
            <strong>Research interests:</strong>
            {%- for interest in person.interests -%}
              {{ interest }}{%- unless forloop.last %}, {% endunless -%}
            {%- endfor -%}
          </p>
        {%- endif -%}
        {%- if person.links -%}
          <p class="person-links">
            {%- for link in person.links -%}
              <a href="{{ link.url }}" target="_blank" rel="noopener">{{ link.label }}</a>{%- unless forloop.last %} · {% endunless -%}
            {%- endfor -%}
          </p>
        {%- endif -%}
      </article>
    {%- endfor -%}
  </section>
{%- endfor -%}
