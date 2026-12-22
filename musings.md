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
{% include entries.html posts=posts years=true topics=true %}
