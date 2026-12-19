# write-ups

Source for my blog posts.

## Post Frontmatter

```yaml
---
slug: precision
date: 2026-09-07
title: "Weaponizing floating-point precision loss"
description: "The far lands"
tags: ["roblox", "luau", "math"]
sites: ["roblox", "swe"]
repo: "https://github.com/..."
---
```

All fields are required except `repo`. Values are either bare (`slug`, `date`) or JSON: quoted strings and string lists. No YAML comments.

## Build

```bash
npm run build
```

Generates `dist/index.json`, `dist/posts/<slug>.json`, and copies `media/` to `dist/media/`.