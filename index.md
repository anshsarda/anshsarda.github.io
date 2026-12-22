---
layout: default
nav: home
title: Home
permalink: /
scripts: [name]
---
<h1 class="name" id="name" aria-label="{{ site.username }}"><span>{{ site.username | replace: " ", "</span> <span>" }}</span></h1>

{% comment %} An introduction can go here, as plain text. {% endcomment %}

<ul class="elsewhere">
  <li><a href="{{ site.linkedin }}" target="_blank" rel="noopener">linkedin</a></li>
  <li><a href="{{ site.resume | relative_url }}" target="_blank" rel="noopener">resume</a></li>
  <li><a href="mailto:{{ site.email }}">email</a></li>
</ul>

{% assign posts = site.musings | sort: "date" | reverse | slice: 0, 3 %}
{% if posts.size > 0 %}
<section class="recents">
  <h2 class="label">recents</h2>
  {% include entries.html posts=posts topics=true %}
</section>
{% endif %}
