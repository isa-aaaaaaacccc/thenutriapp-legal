# legal.thenutriapp.com

Static legal platform for TheNutriApp — Terms of Use, Privacy Policy, and
Acceptable Use Policy. No build step, no framework, no database. Deployed on
Vercel as static files.

## Structure

```
.
├── index.html              # Article listing page
├── article.html            # Shared template — renders any article by slug
├── vercel.json              # Routes /articles/:slug -> article.html
├── css/
│   └── style.css            # One shared stylesheet for the whole site
├── js/
│   └── main.js               # Markdown renderer, breadcrumbs, save/print/share
└── content/
    ├── manifest.json         # List + order of articles (edit to add/remove a doc)
    ├── terms-of-use.md
    ├── privacy-policy.md
    └── acceptable-use-policy.md
```

## Editing legal content (no HTML knowledge needed)

Every document is a plain **Markdown** file in `/content`. You do not need to
touch any HTML/CSS to update your Terms of Use — just edit the `.md` file.

Each file starts with a small metadata block ("frontmatter") between `---`
lines, followed by the actual content:

```markdown
---
title: Terms of Use
updated: July 16, 2026
readTime: 20 min read
summary: One sentence shown in the article list and in search/social previews.
---

## 1. Agreement to Terms

Regular paragraph text goes here...

- Bullet points work
- Like this

**Bold text**, *italic text*, and [links](/articles/privacy-policy) all work.
```

Supported Markdown:
- `## Heading` / `### Subheading` — section headings (don't use `#`, it's reserved for the page's hero title)
- Blank line between paragraphs
- `- item` for bullet lists, `1. item` for numbered lists
- `**bold**`, `*italic*`, `` `code` ``
- `[link text](/articles/other-doc)` for links
- `---` on its own line for a horizontal divider
- `> text` for a callout/quote block

**Whenever you update a document, update the `updated:` date in its
frontmatter.** That's the date shown in the page hero and in the article
list — nothing else needs to change, the site picks it up automatically.

### Adding a brand-new policy

1. Create `content/your-new-policy.md` with the frontmatter block above.
2. Add an entry to `content/manifest.json`:
   ```json
   { "slug": "your-new-policy", "title": "Your New Policy", "summary": "...", "file": "your-new-policy.md" }
   ```
3. Done — it will appear on the index page and be reachable at
   `/articles/your-new-policy`, with breadcrumbs and prev/next links wired up
   automatically.

## Why Markdown instead of hand-written HTML?

Legal documents get edited often (small wording tweaks, new clauses,
date bumps) usually by someone who isn't a developer. Markdown means:
- You can edit a `.md` file directly on GitHub's website (click the pencil
  icon) with zero risk of breaking the page layout.
- Legal reviewers/lawyers can read and mark up plain text easily.
- There's no way to accidentally delete a `<div>` and break the whole site.

If you'd rather edit through a UI instead of raw files, this same structure
works well with any headless CMS (Notion API, Contentful, Sanity, etc.) later —
you'd just swap `fetch('/content/....md')` in `js/main.js` for a fetch to that
CMS's API. No other change needed.

## Routing

`vercel.json` rewrites clean URLs to the underlying templates:

| URL                              | Serves          |
|-----------------------------------|-----------------|
| `/`                                | `index.html`    |
| `/articles/terms-of-use`          | `article.html` (reads the `terms-of-use` slug from the URL) |
| `/articles/privacy-policy`        | `article.html` |
| `/articles/acceptable-use-policy` | `article.html` |

`article.html` reads the slug from `window.location.pathname`, looks it up in
`content/manifest.json`, fetches the matching Markdown file, and renders it.

## Local preview

Any static file server works, e.g.:

```bash
npx serve .
# or
python3 -m http.server 8080
```

Note: `/articles/:slug` pretty URLs only work once deployed to Vercel (or
another server configured with the same rewrite). For local testing you can
also open `article.html?slug=terms-of-use` directly.

## Deploying

1. Push this repo to GitHub.
2. Import the repo in [Vercel](https://vercel.com/new).
3. Framework preset: **Other** (no build command needed — it's static).
4. Add the domain `legal.thenutriapp.com` in the Vercel project's Domains
   settings and point your DNS `CNAME` at Vercel as instructed there.

## Design tokens

Brand color `#0F3C65` and all type/spacing/color tokens live at the top of
`css/style.css` under `:root`. Change them there and they apply site-wide.
