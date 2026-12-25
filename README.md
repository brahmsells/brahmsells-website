# brahmsells.com

Plain HTML, CSS and JavaScript. No build step, no libraries, no dependencies.

    index.html        the site
    house.html        The House: home ideas, room by room
    legal.html        terms, privacy and disclosures (wording unchanged)
    css/site.css      all styles, with a numbered contents list at the top
    js/site.js        all behaviour, with settings at the top
    assets/           photographs, portrait, monogram

## Publishing

GitHub Pages serves `main` at brahmsells.com. Anything pushed to `main` is live within minutes.
Have LPT Realty approve new wording first, as with any advertising.

## Settings (top of js/site.js)

- `formEndpoint`: URL from your form service or CRM. It receives a standard form POST.
  While empty, a finished form offers text, WhatsApp or email, each already written.
- `idxUrl`: your live IDX results page. When set, the search sentence sends visitors there with
  `?type=&area=&max=`. Rename those in the search handler to match your provider.
  Then remove the "Live MLS search is coming" line in `index.html`.

## IDX embed

Paste the provider's code inside `<div id="idx-mount">` in `index.html`. Colours and type
come from the variables at the top of `css/site.css`. Keep the provider's required listing brokerage
and board attribution visible.

## Calculators

Insurance premium tiers and minimum down payment rules sit together in `js/site.js`.
Review them once a year.

## Photographs

All under the Unsplash License (free for commercial use), colour graded for this site.
Homes and interiors are illustrative, not listings. Replace with your own shoots over time.

| File | Photographer | Unsplash photo ID |
|---|---|---|
| hero, hero-1600 | Justin Hu | kczeUEAhDZI |
| hero-mobile | Alex Pugliese | u2tSj5H3rXQ |
| river-valley | Darby P. | KShlB8T3Omo |
| southwest-valley | Darby P. | a5A4ShidRPg |
| fountains | Darin Wicentowich | 5mOJg39hQHA |
| skyline-east | Derek Otway | PrmS75_I2QI |
| skyline-autumn | Redd Francisco | XfpSr1OBtio |
| bridge | Condor Wei | l_C_R1cULnA |
| house-dusk | George Barros | t4FMbSdmeR0 |
| interior-kitchen | Monaz Hastam | lkgWqhHbhwI |
| interior-hearth | Franco Debartolo | 7xA4Pe7sWLY |
| interior-dining | Franco Debartolo | jt-Pld5EU2s |
| skyline, skyline-1200, skyline-1600, skyline-mobile (home page hero) | Justin Hu | kczeUEAhDZI |
| kitchen | Monaz Hastam | 7oyqLYvnbts |
| hearth | Franco Debartolo | 7xA4Pe7sWLY |
| closet (fetched at publish) | Franco Debartolo | CXDLmHqhLmk |
| living-portrait (fetched at publish) | Franco Debartolo | VB6h-h54qIk |
| sofa (fetched at publish) | Franco Debartolo | KLEF4bIFvr0 |
| doorway (fetched at publish) | Franco Debartolo | w4NlzF8N8-8 |
| lounge, lounge-1200 (fetched at publish) | Franco Debartolo | AEXgOReTzoM |
| living-1600 (fetched at publish) | Franco Debartolo | Q07PAFaPkB0 |
| garden (fetched at publish) | Yael Yañez | Uuz7lCQWpyo |

Each photo page is unsplash.com/photos/<ID> and says "Free to use under the Unsplash License".
Photos marked "fetched at publish" are not stored here: .github/workflows/publish.yml downloads them
from images.unsplash.com into the published site at the sizes the pages use, with one warm, moody
colour grade (the MOOD settings in the workflow) so the real photos match the site.

The river line is traced from OpenStreetMap (ODbL). Keep the credit under the map.

## Elevation pass (December 2026)

- Hero: small-caps eyebrow with a gold rule, slow 14-second settle on the photograph, scroll cue (desktop).
- Numbered section markers (01 Search to 10 Contact) with gold rules that draw in on scroll.
- New "The practice" statement after the search: Brahm's positioning, a monogram watermark and
  three true figures (12 communities, 6 guides, 1 person from first call to keys).
- Reveals now rise slightly as they fade in; photographs ease in under the pointer.
- Phone: a fixed Call / Text / Book a call bar appears after the hero and steps aside at Contact.
- Everything new switches off under "reduce motion". New styles are section 18 of css/site.css;
  the dock script is at the end of js/site.js.

## Couture pass (December 2026)

Section 19 of css/site.css, styles only, no content changes:
more space between sections, wider headline tracking, small uppercase button labels,
caption-style field labels, taller neighbourhood photographs, a numbered index for the
twelve communities and the services, champagne calculator figures, and the guides and
valuation forms framed by a single gold line instead of a box.
A custom cursor was considered and left out: it slows touch and keyboard users and reads as a template trick.

## Private office pass (December 2026)

Section 20 of css/site.css plus two small additions in index.html:
- About: licensing and brokerage set as a three-part credentials row (gold labels, serif values).
- The plan: each side's steps marked I, II, III as a private three-part process.
- Guides: numbered as volumes (Vol. I to VI); the sign-up opens with "The Insider list".
- Contact: Brahm's name set as a quiet gold signature under the promise; contact rows ease on hover.
- Hero: a thin gold line frames the introduction and calls to action.

## Final finishing pass (December 2026)

- Hero: removed the scroll cue; the gold rule over the introduction already leads the eye. The small label above the headline now reads "Brahm Josan · LPT Realty" instead of repeating "Edmonton".
- Phone bar: also steps aside over the footer, so the legal text ends cleanly.
- Images: lazy images decode off the main thread (decoding="async"). The JPEGs were already well compressed, so they are unchanged.

## Finishing within the brown and cream design (December 23, 2026)

- Hero: Edmonton at night (skyline and Walterdale Bridge) instead of a stock living room,
  so the first screen is local and personal. Files: assets/skyline.jpg, skyline-1600.jpg, skyline-mobile.jpg.
- Calls to action: thin gold lines (deep gold on cream) that fill on hover, in place of the
  brushed-gold and solid-brown blocks.
- Stock interiors carry class="stock" and share one quiet colour grade. To replace a photo,
  drop your own file in assets/ under the same name (or change the src) and remove class="stock".
- Ready for content: a commented slot for your story in the About section, and a commented-out
  "In their words" section (styled, section 23 of css/site.css) for real client reviews.

## Hop Report blog (December 24, 2026)

- notes.html lists every post (newest first); key-notes-1.html is the first post.
- To add a post: copy key-notes-1.html to key-notes-2.html, change the title, date, description
  and text, then copy one <li> in notes.html. Add the new page to sitemap.xml.
- Each post signs off with "Brahm Josan, real estate associate with LPT Realty" (RECA: brokerage
  named in all advertising). Keep REALTOR® and MLS® only in their proper trademark sense.
- "Market notes" is in the header, the phone menu and the footer of every page. The header switches
  to the Menu button below 1408px so the links stay on one line.

## Brahm FM podcast page (December 24, 2026)

- podcast.html: introduction, "Episode 1, coming soon" and a sign-up to hear when it goes live.
- When episodes are published, replace the commented block in podcast.html with the podcast host's
  player embed (or an <audio> tag) and list episodes newest first.
- Linked from the phone menu, every footer and the Hop Report page.

## Homes for sale from REALTOR.ca DDF® (December 24, 2026)

- homes.html shows the newest Greater Edmonton listings (up to 300) from the brahmsells.com
  National Shared Pool feed. js/homes.js draws them, filters them, opens a home in a dialog,
  and asks for a sign-up after three homes.
- scripts/ddf.mjs pulls the listings; .github/workflows/listings.yml runs it daily (3:17 AM
  Edmonton) and on demand (Actions > Refresh listings > Run workflow). It uses the repository
  secrets DDF_USERNAME and DDF_PASSWORD, which are never written to any file.
- DDF® rules kept: listing brokerage and REALTOR.ca link on every listing, refreshed every
  24 hours, visitor terms of use on the page and in legal.html section 4.4, no ads.
- To change the areas or how many homes show, edit CITIES and KEEP at the top of scripts/ddf.mjs.

## Listings, hourly and never stored (December 24, 2026)
- `.github/workflows/publish.yml` publishes the whole site on every push and every hour, with current
  REALTOR.ca DDF® listings built into the published copy only. Listings are never saved in this project,
  and the build bundle is deleted after each publish, so no old or sold listings are kept anywhere.
- Settings > Pages > Source is "GitHub Actions". If a download fails, nothing is published and the last
  good version stays up; homes.html hides listings once they are 24 hours old (CREA's limit).
- Cards and the detail view carry CREA's official "Powered by REALTOR.ca" logo, linked to the listing.
- To take listings down at once, delete the DDF_PASSWORD secret and run the workflow.
- GitHub pauses hourly jobs after 60 days with no changes to the project; if that happens, turn the
  workflow back on under Actions.

## CREA DDF compliance pass (December 24, 2026)
- CREA Analytics Web Service: js/homes.js sends a "view" event to analytics.crea.ca when a listing
  opens (DestinationID 68545, per-browser UUID ending in -68545). Required by DDF rule 5(c).
- Terms of use (legal.html 4.4) hold the four DDF notices (trademarks, liability, operated by a CREA
  member, copyright); listing pages say "By using this page you accept the terms of use".
- Photos are shown whole (object-fit: contain, no rounding or overlays) so CREA's watermark is never hidden.
- Added information (collections, price comparisons, payment estimates) is labelled "Added by Brahm
  Josan, not part of the listing"; payment estimates show only when the visitor turns on the switch.
- Public remarks are shown in full. Deleting DDF_PASSWORD publishes the site with no listings.
- Home page: quick search bar in the hero and "Homes for sale today"; header "Homes for sale".
- Full audit documentation: the "brahmsells.com: technical and compliance documentation" doc.
- Still to do: the LPT Realty logo on every page (rule 6(c)).

## Find My Home™ search tools (December 24, 2026)
- homes.html: quick searches (shown only when 2+ homes fit), More filters (type, baths, size, condo fee, year built, keyword, garage, suite, sort), saved homes (♡, kept in the visitor's browser only), a map view (Leaflet from cdnjs, OpenStreetMap tiles, loaded only when the visitor opens the map), and a Home alerts sign-up.
- The web address follows the filters (homes.html?city=Edmonton&type=house&beds=3&garage=1), so any search can be bookmarked or texted.
- Home alerts arrive by email through Formspree with the search in words and its link. Brahm sends the matching homes himself; nothing is sent automatically.
- scripts/ddf.mjs adds kind (house, attached, condo), garage and suite to each listing.
- mortgage-calculator.html: the calculator on its own page; "See homes around this price" opens Find My Home at that price.

## Home value page (December 24, 2026)
- home-value.html: detailed seller form (address, community, type, beds, baths, size, condition, garage/basement/suite, timeline, listed-with-a-brokerage note, contact, optional market-updates consent). Arrives by email through Formspree as "Home value request (detailed)".
- The page promises a reply "usually within one business day". Change that line in home-value.html if it doesn't suit.
- Linked from the menu, every footer (Tools > Home value) and the home page's value section.

## Home Buying Playbook (December 24, 2026)
- assets/guides/home-buying-playbook.pdf. Picking it in the Free guides form (index.html#guides) shows a download button the moment the form is sent; Brahm also gets the sign-up by email. Other guides are still sent by Brahm.
- Fixed: the guides form never sent, because its guide checkboxes sit outside the form (site.js now reads fields with form.elements).
- The guides form's marketing consent is now optional, so getting a guide never depends on saying yes to marketing.
- "Salesperson" replaced by "real estate associate", the RECA licence title, in the CREA operator statement.

## Playbook, 2026 edition (December 24, 2026)
- Rebuilt in the site's brown-and-gold style: 16 pages, contents page and a new 12-month plan. Facts checked against CRA and federal sources in December 2026 (older GST rebate thresholds and Home Buyers' Plan repayment timing corrected).
- Source: scripts/playbook/playbook.html (not published). Edit it, then run `node scripts/playbook/render.js` and copy the PDF to assets/guides/home-buying-playbook.pdf.
- Copyright: Josan Realty Group Ltd. (Brahm's corporation) now owns the site content and brand names; legal.html 10 says it is not a brokerage.

## Ads and search setup (December 24, 2026)
- Ad landing pages (not in search results, noindex): sell.html (sellers, home value) and first-home.html (first-time buyers, instant playbook download). One form each, no menu.
- Every form now carries a hidden "Lead source" line: Google Ads / Meta / utm source, medium, campaign, keyword and first page. Kept 90 days in the visitor's browser only.
- Google Ads: set SITE.googleAds ("AW-…") and SITE.googleAdsLeadLabel in js/site.js. Loads only after "Accept" in the cookie banner, same as the Meta Pixel. A conversion fires on every successful form.
- Search: home page title and description aimed at "Edmonton real estate agent"; RealEstateAgent structured data with every community served; FAQ structured data on home-value.html; sitemap with dates.

## Cookie choices and free account (December 24, 2026)
- Cookie banner (shows only once a Meta Pixel or Google Ads ID is set): Accept all, Essential only, or Manage choices with switches (Essential and Statistics always on, Advertising off by default). "Cookie choices" in every footer reopens it.
- After consent, Google and Meta also get audience signals: the kind of page (seller, first-time buyer, home search, calculator), call/text taps and use of the search. Never listing details or form contents.
- Homes: the first 2 homes open freely; the 3rd asks for a free account (name plus email or phone). Marketing consent is optional. Cards, prices, brokerages and REALTOR.ca links stay visible to everyone.

## My homes profile (December 24, 2026)
- account.html (noindex): showing availability (tap days and times, sent by email as "Showing availability"), top picks (matched to saved homes, recent views and saved searches), saved homes, saved searches, recently viewed, my details (sent as "Profile update"), privacy and settings (cookie choices, clear my data).
- Stored in the visitor's browser only. True sign-in across devices needs a login service (for example Supabase or Firebase, free tiers); Brahm creates that account, then it can be connected.
- Find My Home: "Save this search", "My homes" link; each home's dialog has "Book a showing" (prefills that home).
