# GR Happenings idea lab

This is a **test-site sandbox** for trying GR Happenings design and feature ideas.

It is **not** the live site. Nothing in this repository deploys to [grhappenings.com](https://grhappenings.com). The live site is built from a different repository (`kjt8bhsyh6-sketch/gr-concerts`) and is released only through that repo's normal pull-request flow, after Bill says yes.

## Preview

- Live preview (GitHub Pages, `main` branch, site root): https://kjt8bhsyh6-sketch.github.io/grh-idea-lab/
- Or open `index.html` locally after cloning.

A red **TEST SITE: ideas only, not grhappenings.com** banner is on every page. Pages are marked `noindex,nofollow` and `robots.txt` disallows crawling, so this copy should not appear in Google.

## What this snapshot is

A starting copy of the public site files, with production-only pieces removed or turned off:

- No `CNAME` (this repo must never claim grhappenings.com)
- No Cloudflare Workers, wrangler config, D1/KV, or deploy scripts
- No production GitHub Actions
- GoatCounter, Cloudflare Web Analytics, and the production click-log endpoint are disabled
- Affiliate program IDs are left out or blanked
- The old github.io to grhappenings.com redirect script is removed, so this preview stays here
- The production profile API is disabled, so sign-in on this test site cannot reach the live worker

## How ideas get to the live site

Aria ports approved ideas into `gr-concerts` through the normal pull request, then waits for Bill's own-words yes before any production ship. Do not merge this repo into `gr-concerts`, and do not give this project Cloudflare or `gr-concerts` deploy access.

## For Neon (and anyone connecting a local folder)

1. On your Mac, clone this repo into an empty folder, for example:

   ```bash
   cd ~
   git clone https://github.com/kjt8bhsyh6-sketch/grh-idea-lab.git ~/grh-idea-lab
   ```

   If GitHub asks you to sign in, use the `kjt8bhsyh6-sketch` GitHub account (the repo is public, so a plain HTTPS clone usually works without signing in).

2. In Neon, go to Settings, Connected Folders, and grant access to `~/grh-idea-lab` (that folder only).

3. Work and commit on this repo. Push to `main` to update the preview.

Do **not** connect the live `gr-concerts` folder, and do not add Cloudflare or production deploy keys to this project.

## Icons and brand image

The icon and cityscape image files are not stored in this repo (the upload path used to create it accepts text files only). The preview pages load those images from the live public site at `https://grhappenings.com/icons/` and `https://grhappenings.com/assets/brand/`. You can add local copies under `icons/` and `assets/brand/` later if you want the preview to work fully offline.
