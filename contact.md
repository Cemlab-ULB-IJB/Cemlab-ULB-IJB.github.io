---
title: Contact
layout: single
classes: wide
---

## Laboratory Contact

**Principal Investigator:** Panagiotis Karras

**Institut Jules Bordet**

Brussels, Belgium  
Located on the ULB campus in Anderlecht since November 2021.

**Université libre de Bruxelles**

Av. F.D. Roosevelt 50, 1050 Brussels, Belgium

**General inquiries:**  
All correspondence should be directed through institutional channels.

{% assign positions = site.data.positions | default: nil %}
{% if positions and positions.size > 0 %}
## Available positions

{%- for position in positions -%}
<p>{{ position.title }}</p>
{%- endfor -%}
{% endif %}
