# RocketAir-Inspired Website

An unofficial single-page frontend study inspired by [RocketAir](https://www.rocketair.com/). It uses a black-and-white palette, a lime accent, oversized serif headlines, video, and scroll-driven motion. The project is built with HTML, CSS, and JavaScript. GSAP and ScrollTrigger handle entrance animations and desktop pinning, while Rellax handles desktop project parallax.

## Run locally

```sh
git clone https://github.com/AshmitSherigar/rocketair.git
cd rocketair
python3 -m http.server 8000
```

Open the address printed by the development server. The code and project imagery are local. The animation libraries, reel, service videos, logo, favicon, and newsletter badge use external HTTPS URLs. Media availability depends on the original CDN.

## Responsive behavior

| Viewport | Layout and interactions |
| --- | --- |
| Below 640px | Four-line portrait hero, a compact safe-area-aware menu, editorial projects, and a two-column footer directory. Service films reveal inside full-width panels as they reach the center of the viewport. |
| 640–1199px | Two-column project grid. Services use a two-column grid with a dedicated preview panel on fine-pointer devices and full-width film panels on touchscreens. |
| 1200px and wider | Staggered projects. Fine-pointer devices get four service panels in a row, a reel cursor, short hero pinning, magnetic links, and Rellax parallax. |

The navigation responds to scroll direction and returns on upward scrolling, keyboard focus, and at the page edges. The mobile menu fills the viewport below the header and locks background scrolling. Section links close the menu and use the measured header height as their scroll offset. The partner carousel supports native horizontal scrolling and snapping, keyboard scrolling, and mouse dragging. On desktop, hovering a service opens its video from the center of the original rotating-ring panel. On touchscreens, the nearest service to the center of the viewport activates its muted inline preview. Tapping the service title toggles playback and provides a fallback when autoplay is blocked. Service previews share one player that pauses offscreen. Reduced-motion mode disables automatic service playback, pinning, parallax, and the moving marquee.

The two marquee rows repeat in opposite directions and can be paused together. Their loop distances follow the measured text widths, including when the layout changes. The marquee also pauses offscreen and when the browser tab is hidden. The newsletter form is a demo with inactive signup controls. It has no submission endpoint.

## Verification

- Passed JavaScript syntax and Git whitespace checks.
- Passed static checks for local assets, fragment and ARIA references, image dimensions, video attributes, and Brand, Product, and Motion source mapping.
- Passed headline and Orbital Design font-metric fit checks at 320, 375, 390, 430, 768, 1024, 1280, 1440, and 1920px. These checks measure the bundled layout formulas against a Times-compatible font.
- Passed isolated JavaScript checks for navigation, missing-library fallback, reel playback state, all three hover mappings, scroll-driven service switching, explicit playback retries, rapid preview changes, reduced-motion changes, and pointer-mode cleanup.
- Compared both marquee phrases with the initial Git version and checked four modeled cycles per row across desktop and phone widths, including a resize back to portrait. The checks covered track coverage, loop distance, playback phase, and pause and reduced-motion state.
- Passed isolated checks for the menu's scroll lock, focus trap, interrupted closing, Escape, breakpoint changes, and smooth versus reduced-motion anchor navigation. Font-metric and breakpoint calculations passed at all six target viewport sizes, two landscape sizes, and 1440 × 900.
- Checked mobile footer fit and project motion geometry at 320, 375, 390, 430, and 440px. The mobile parallax range stays within the reserved image bleed. The serif stack explicitly includes Times New Roman and Liberation Serif. The latter is available in the local environment.
- Checked the root entry point, static asset paths and filename case, internal links, Open Graph image dimensions, HTTPS-only dependency URLs, and disabled newsletter controls. The RocketAir and LinkedIn destinations were reachable through public lookup. Live media, CDN integrity checks in a browser, and generated social previews still require verification.

### Manual browser verification pending

The workspace blocked the local preview server and no hosted preview was available. The checks above did not render the page or capture screenshots.

- Capture and inspect every section at 320 × 568, 375 × 667, 390 × 844, 393 × 852, 430 × 932, and 768 × 1024. Include a desktop comparison at 1440 × 900.
- Exercise the menu, anchor navigation, partner swipes, reel, service previews, marquee pause, and reduced motion. At 440 × 956, check footer centering and scroll the project section in both directions to inspect the image reveals, staggered captions, and parallax. Check portrait and landscape on a mobile browser, including safe areas, live video playback, console errors, and layout shifts.

## Authors

- [Ashmit Sherigar](https://github.com/AshmitSherigar)
- [Prathishta Shetty](https://github.com/prathishta-shetty)

## Acknowledgments

Design, logo, favicon, and original media are credited to [RocketAir](https://www.rocketair.com/). Animation references from [GSAP](https://gsap.com/docs/v3/GSAP/gsap.matchMedia()/) and [Rellax](https://github.com/dixonandmoe/rellax).
