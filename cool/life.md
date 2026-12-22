---
layout: default
nav: cool
title: Life
description: Conway's Game of Life, starting from a name.
permalink: /cool/life/
scripts: [life]
---
<noscript><p>This page needs JavaScript.</p></noscript>
<div class="life" id="life" hidden>
  <canvas id="cells" tabindex="0" role="img" aria-label="Conway's Game of Life, starting from the name ansh sarda"></canvas>
  <div class="life-bar">
    <button type="button" id="play">play</button>
    <button type="button" id="step">step</button>
    <button type="button" id="clear">clear</button>
    <button type="button" id="again">start over</button>
    <span class="count" id="count"></span>
  </div>
  <p class="note">Conway’s Game of Life. A cell with two or three neighbors lives on, an empty one with exactly three comes alive, and the rest go dark. Draw on it.</p>
</div>
