# Security Policy

## Reporting a vulnerability

**Please do not open a public issue, pull request or discussion for security problems.**

Report privately through one of these channels:

1. **GitHub private vulnerability reporting** (preferred): on the repository, go to
   **Security → Report a vulnerability**.
2. If you can't use that, contact the maintainer [@mohamednageh7](https://github.com/mohamednageh7) on GitHub and ask for a private channel. Don't include details in public.

Please include what you found, steps to reproduce, the affected browser and version, and the
impact as you understand it. A proof of concept helps but is not required.

## What to expect

- Acknowledgement within **3 business days**.
- An initial assessment within **7 days**, and regular updates until it is resolved.
- Credit in the changelog and release notes if you want it.
- We ask for a reasonable disclosure window (typically up to **90 days**) so a fix can ship
  before details are public.

## Scope

In scope: the extension code in this repository (content scripts, background worker, options
and popup pages, build and CI configuration).

Out of scope: vulnerabilities in YouTube, Facebook, Instagram or the browsers themselves
(report those to the vendor), and issues that require a user to install a modified build.

## Design notes that matter for reviewers

- The extension requests the minimum permissions: `storage` plus host access only to the sites
  it has an adapter for.
- It makes **no network requests** and sends no data anywhere. Interest profiles stay in
  `storage.sync`.
- Content scripts never trust page data: messages from the page are origin-checked and
  shape-validated, and the background worker validates the sender and every message with zod.
- The extension only hides content client-side. It never clicks, likes, follows or posts.

## Supported versions

Only the latest released version receives security fixes.
