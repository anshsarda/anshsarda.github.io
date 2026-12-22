---
layout: default
nav: musings
title: Musings
permalink: /musings/
scripts: [chart]
---
{% include topics.html %}
{% assign posts = site.musings | sort: "date" | reverse %}
<div class="chart" id="chart" hidden></div>
{% if posts.size > 0 %}{% include entries.html posts=posts years=true topics=true %}{% else %}<p class="nothing">nothing here yet</p>{% endif %}
