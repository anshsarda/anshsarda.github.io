---
layout: default
nav: path
title: Path
permalink: /path/
---
{% if site.data.path %}
<ol class="path">
  {% for step in site.data.path %}
  <li>
    <p class="gutter">{{ step.when }}</p>
    <h2>{{ step.what }}</h2>
    <p class="where">{{ step.where }}</p>
    {% if step.note %}<p class="note">{{ step.note }}</p>{% endif %}
  </li>
  {% endfor %}
</ol>
{% else %}
<p class="nothing">nothing here yet</p>
{% endif %}
