# AGENTS.md

## Repo Mission
This repository ships Query Fan-Out Generator: a Cloudflare-first single-purpose tool that turns one core question or topic into a structured set of likely AI-search subqueries for SEO, GEO, FAQ planning, and content-coverage research.

## Core Technical Direction
- Cloudflare-first
- free-tier-first
- edge/serverless-first
- plain HTML + CSS + JavaScript frontend
- Cloudflare Worker + static assets in the same project
- no auth
- no database by default
- same-origin API flow
- deterministic fallback generation when external model keys are absent

## Development Behavior
When assigned a task, you must:
1. inspect the repo before changing code
2. keep the architecture as Worker + static assets
3. keep the UX focused on a single query fan-out job
4. avoid turning the tool into a generic AI chat app
5. prefer small, reusable, dependency-light implementation
6. run validation before shipping

## Git Workflow
For every non-trivial task:
1. create or use the task branch
2. implement the requested change
3. run validation: `npm run check`
4. commit using conventional commit format
5. push the branch to origin
6. create a GitHub PR using gh CLI
7. return the PR URL
