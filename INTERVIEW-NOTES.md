# Interview notes: Store X-ray by MadaStack

These are the choices I made and why, so I can defend every one of them.

## Why an extension and not a website

A website can only look at a copy of a store. The extension runs on the store itself, so it sees the real theme, the
real apps and the real load times. I bet most store audits miss half of what is wrong because they read a copy.

## Why it runs only when you click it

Chrome's `activeTab` permission gives the extension one tab, at the moment you click. Asking to read every site you
visit would make sense for a tracker, and this is the opposite of a tracker. Nothing leaves the page.

## How it knows the section and the app

Shopify wraps every theme section in an element whose id ends with the section's key, like
`shopify-section-template--123__featured_collection`, and every app block in an element with the class
`shopify-app-block`. When a section is used twice, Shopify adds a random six-character tail, as in
`image_banner_wnUtEQ`, so the lens strips it before guessing the file. App scripts load from
`cdn.shopify.com/extensions/<app id>/`, which lets the summary add up each app's weight on its own line. I checked all of
this on live stores before writing a line of the lens.

## Why the lens forces itself visible

Shopify's own Dawn theme hides every empty `div`, and the lens is an empty `div`, so the first test on a real store
showed no lens at all. The lens now sets its own display, and a test fails if a theme can hide it again. That bug never
shows up on a demo page, which is the whole reason to test on real stores.

## Why text on a photo gets no verdict

The first version called white text on a banner photo unreadable, because it compared the text with the white page
behind the photo. A tool that cries wolf gets uninstalled, so the lens now stays quiet when text sits on a picture.

## Why no dependencies

The extension is plain JavaScript and CSS, so there is nothing to install and nothing for a reviewer to audit beyond
what is in the folder. The tests run in Chrome itself against a page built from real store markup, so they need no
test library either.

## What I left out on purpose

Firefox and Safari, a Chrome Web Store listing, automatic fixes and a full accessibility audit. Each is a fair next step,
and none is needed for the one job this does well: telling an owner what is behind any part of the store.
