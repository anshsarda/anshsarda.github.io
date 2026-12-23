---
layout: default
nav: cool
title: Tarot
description: Pick three pixel tarot cards and get a reading.
permalink: /cool/tarot/
scripts: [tarot]
---
<noscript><p>This page needs JavaScript.</p></noscript>
<div class="tarot" id="tarot" hidden>
  <p class="ask" id="ask" role="status" tabindex="-1"></p>
  <ol class="spread">
    {% assign places = "past,present,future" | split: "," %}{% for place in places %}<li class="slot">
      <p class="label">{{ place }}</p>
      <button type="button" class="card" disabled aria-label="{{ place }}, no card yet"></button>
      <p class="card-name"></p>
    </li>{% endfor %}
  </ol>
  <div class="deck" id="deck" role="group" aria-label="the deck"></div>
  <section class="reading" id="reading" tabindex="-1" aria-label="your reading" hidden>
    <ol class="finds" id="told"></ol>
    <button type="button" id="shuffle">shuffle again</button>
  </section>
  <dialog class="closer" id="closer" aria-label="the card, larger"></dialog>
</div>
