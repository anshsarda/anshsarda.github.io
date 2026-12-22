---
layout: default
nav: contact
title: Contact
permalink: /contact/
---
<p class="address"><a href="mailto:{{ site.email }}">{{ site.email | replace: "@", "<wbr>@" }}</a></p>

<ul class="elsewhere">
  <li><button type="button" data-copy="{{ site.email }}">copy address</button></li>
  <li><a href="{{ site.linkedin }}" target="_blank" rel="noopener">linkedin</a></li>
</ul>
