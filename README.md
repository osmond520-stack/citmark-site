# citmark-site

## Automated QA Checks

This repository enforces automated quality checks through GitHub Actions workflows:
- **QA Fast Checks**: Consistency, links, banned words, SEO (runs on every PR)
- **QA Visual Checks**: Width scanning and screenshot comparisons (runs on every PR)
- **QA E2E Tests**: Backend smoke tests (runs on every PR, full tests nightly)
- **QA Nightly Checks**: Full QA on production every night at 03:00 CST

All PRs must pass these checks before merging to main.

## Development Setup

1. Clone the repository
2. Install Node.js 20
3. Run `npm install` to install dependencies
4. Use the workflows in `.github/workflows/` for automated testing

For detailed check specifications, see the [QA documentation](#qa-documentation).

## QA Documentation

- **Known Failures**: Track in `qa/known-failures.json`
- **Allowlist**: Exceptions in `qa/allowlist/`
- **Baselines**: Screenshot references in `qa/baselines/` (managed via Git LFS)
