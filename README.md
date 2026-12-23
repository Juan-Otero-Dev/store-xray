<h1><img src="brand/readme-header.png" alt="Store X-ray by MadaStack. Point at any part of a Shopify store and see what's behind it." width="100%"></h1>

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25139212.svg)](https://doi.org/10.5281/zenodo.25139212)

Every Shopify store owner I have worked with has asked me some version of the same question: why is this part of my
store slow, broken or ugly, and who put it there? The answer is usually buried in a theme file, an app someone installed
two years ago or an image nobody resized.

This extension answers it in one click. Turn it on, point the lens at any part of the store and it tells you which theme section built it, which app added it and what is wrong with it.

![Store X-ray running on Shopify's Dawn demo store: the lens over the hero banner names its section and Liquid file, and the panel lists the theme, sections, scripts and problems](docs/demo.png)

## What the lens tells you

| You point at | It tells you |
|---|---|
| Any part of the page | The theme section that built it and the Liquid file to open, like `sections/image-banner.liquid` |
| An app's widget | Which app added it, read from the block Shopify wraps around every app |
| An image | Whether the file is far bigger than the space it fills, which slows the page down |
| Text, links, buttons and fields | Whether a shopper can read it, and whether a screen reader can name it |

A summary in the corner lists the theme and its version, every section on the page, every app block, the scripts each
app loads and how heavy they are, and the first problems worth fixing, each with a Show button that takes you to it.

## Install it

1. Download this repository and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick this folder.
4. Open any Shopify store, then click the X-ray button in the toolbar. Click it again or press Esc to turn it off.

## What it will never do

It reads the page you are looking at and nothing else. It changes nothing on the store, sends nothing anywhere and only
runs on the tab where you click it, so it never asks to see the other sites you visit.

## Tests

The checks run against a test page built from the markup real stores use.

```sh
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --dump-dom "file://$PWD/test/checks.test.html" | grep -o 'RESULT [0-9][^<]*'
```

## Honest limits

The Liquid file name is a strong guess built from the section's id, not a certainty, so the lens marks it as likely.
Text that sits on a photo gets no contrast verdict, because judging it would take a look at the pixels. Some apps give
their blocks only a number, and the lens says so instead of guessing a name.

## Author

Built by Juan Otero, MadaStack. ORCID [0009-0006-9361-2496](https://orcid.org/0009-0006-9361-2496).
To cite it, use the "Cite this repository" button on GitHub.

## License

MIT. Use it, change it and build on it, and keep my name on the copy you start from.
