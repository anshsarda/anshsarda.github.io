---
layout: default
nav: cool
title: Life
description: Conway's Game of Life, starting from your first name.
permalink: /cool/life/
scripts: [life]
---
<noscript><p>This page needs JavaScript.</p></noscript>
<div class="life" id="life" hidden>
  <form class="life-ask" id="ask">
    <label for="first-name">what is your first name?</label>
    <input type="text" id="first-name" maxlength="24" autocomplete="given-name" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go">
    <button type="submit">start</button>
  </form>
  <canvas id="cells" tabindex="0" role="img" aria-label="Conway's Game of Life"></canvas>
  <div class="life-bar">
    <button type="button" id="play">play</button>
    <button type="button" id="step">step</button>
    <button type="button" id="clear">clear</button>
    <button type="button" id="again">start over</button>
    <span class="count" id="count"></span>
  </div>
  <p class="note">Conway’s Game of Life, starting from your name. A cell with two or three neighbors lives on, an empty one with exactly three comes alive, and the rest go dark. Draw on it.</p>
</div>
