---
layout: default
nav: musings
title: Musings
permalink: /musings/
scripts: [new-musing]
---
{% include topics.html %}
{% assign posts = site.musings | sort: "date" | reverse %}
{% if posts.size > 0 %}{% include entries.html posts=posts years=true topics=true %}{% else %}<p class="nothing">nothing here yet</p>{% endif %}
{% include composer.html %}
