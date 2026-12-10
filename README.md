# Cancer Ecosystems and Metastasis Lab (CEMLab)

**Institut Jules Bordet & Université libre de Bruxelles**

[Visit the CEMLab website](https://cemlab-ulb-ijb.github.io/)

We study how interactions between cancer cells, surrounding tissue and the immune system shape tumour progression, metastasis and response to treatment. We combine experimental cancer biology with single-cell genomics, spatial biology and computational modelling.

## Research

- [Cancer Cell Plasticity](https://cemlab-ulb-ijb.github.io/research/cancer-cell-plasticity/): how cancer cells change state during tumour progression and treatment.
- [Cancer Ecosystems](https://cemlab-ulb-ijb.github.io/research/cancer-ecosystems/): how tumour cells interact with stromal cells, immune cells and the extracellular matrix.
- [Systemic Immunity](https://cemlab-ulb-ijb.github.io/research/systemic-immunity/): how immune responses beyond the tumour relate to metastatic disease and resistance to immunotherapy.

## Edit the site

- [`content/`](content/) holds page copy and research summaries. Preserve existing slugs and redirect aliases.
- [`data/`](data/) is the source for people, publications, resources and affiliations. Keep unconfirmed profiles labelled as placeholders.
- [`config/_default/`](config/_default/) holds Hugo and Blowfish settings, including the menus.
- [`assets/images/landscapes/`](assets/images/landscapes/) holds the original cellular artwork (SVG) and optimised WebP renders. See [`DESIGN.md`](DESIGN.md) for layout, appearance and artwork conventions.

## Preview and publish

Use Hugo **extended 0.172.0**, matching the [GitHub Pages workflow](.github/workflows/hugo.yml). Initialise the pinned Blowfish submodule after cloning:

```bash
git submodule update --init --recursive
hugo server
```

Open [localhost:1313](http://localhost:1313/). Run `hugo --minify --gc` to check the production build. Site overrides belong in `layouts/` and `assets/css/`; do not edit `themes/blowfish/`.

The Hugo workflow is configured to deploy on pushes to `main`. For it to publish the [live site](https://cemlab-ulb-ijb.github.io/), set the GitHub Pages build source to **GitHub Actions**, not branch-based Jekyll.