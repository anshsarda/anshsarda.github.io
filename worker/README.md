# outfits service

The private half of the [outfits tab](../outfits.html): a Cloudflare Worker that
checks the password, stores the wardrobe, removes photo backgrounds and asks
Claude to tag each piece. It also publishes entries written in the hidden window
on the [musings page](../musings.md). The page itself is public; everything here needs the
password.

## Set up

Needs Node, a Cloudflare account and a Claude API key.

```sh
cd worker
npm install
npx wrangler login
npm run deploy      # prints the service's address
npm run password    # asks for the password that unlocks the tab
npm run api-key     # asks for the Claude API key
```

`outfits_service` in `_config.yml` holds the printed address. To use a different
Cloudflare account, remove `database_id` from `wrangler.toml` before deploying so
a new database is created, then put its id back in (`npx wrangler d1 list`).

## Publishing musings

The hidden window on the musings page saves each entry as a new file in this
repository, which needs a GitHub token:

1. Make a [fine-grained token](https://github.com/settings/personal-access-tokens/new?name=musings&expires_in=366&contents=write)
   and choose "Only select repositories", then this one. The link fills in the rest.
2. Run `npm run deploy`, then `npm run github-token`, and paste it there.

Until then, the window offers to finish the entry on GitHub instead. When the
token expires, make a new one and run `npm run github-token` again. Whoever knows
the password can publish, so pick a strong one.

Changing the password locks every device again. Never commit a secret:
this repository is public.

## Run locally

Put test values for `OUTFITS_PASSWORD`, `ANTHROPIC_API_KEY` and
`ALLOWED_ORIGINS="http://localhost:4000"` in `worker/.dev.vars` (ignored by git),
run `npm run dev`, and serve the site with `outfits_service` set to
`http://localhost:8787`. Background removal only works once deployed; locally the
page keeps the whole photo.

The outfit rules live in `assets/js/outfit-picker.js`. Test them from the
repository root with `node --test tests/*.mjs`.
