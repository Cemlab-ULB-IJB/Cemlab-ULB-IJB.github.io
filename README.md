# Cemlab-ULB-IJB.github.io

CEMLab website — Cancer Ecosystems and Metastasis Lab.

Built with Jekyll and Minimal Mistakes v4.28.1.

## Deployment

Native GitHub Pages from `main` branch.

## Structure

- `_config.yml` — site configuration
- `_data/navigation.yml` — main navigation
- `_includes/masthead.html` — header with logo, navigation, theme toggle, GitHub button
- `_sass/_cemlab.scss` — all custom styling
- `assets/images/light/` `assets/images/dark/` — theme-specific assets
- `*.md` — pages (index, research, people, publications, software, contact)

## Local development

```bash
bundle install
bundle exec jekyll serve
```