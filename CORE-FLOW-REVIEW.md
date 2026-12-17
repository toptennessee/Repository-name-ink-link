Latest review · [17 December gap audit](GAP-AUDIT.md) records failures, corrections and remaining evidence limits.

# Ink Link core flow review

This review responds to client confusion about duplicated sizing inputs and missing pricing choices. It covers the existing description, placement, scope, estimate and share flow. It does not certify complete knowledge of tattoo practice.

## Mechanisms and implementation decisions

| Part of the experience | Mechanism | Gap found | Change |
| --- | --- | --- | --- |
| Description | Preserve the client's words and propose structured meaning | Defaults can appear to be client decisions | Keep source phrases, selectable suggestions, manual edits and revision holds |
| Placement | Resolve a relationship to the body | Region names alone omit side, surface and boundaries | Retain per-area placement, visual torso guide, conflicts and connected-area clarification |
| Size | Recognition and a single source of truth | Width, height and size band compete | Choose a visual footprint or enter dimensions. Derive the internal band from measurements |
| Measurement | One value expressed in different units | Inches appear repeatedly and exclude clients who use cm | Shared unit selector, canonical values, automatic conversion and derived band |
| Uncertainty | Permit an unresolved state | An implicit medium size can look settled | Start at Artist to advise. Unpriced requests remain useful |
| Pricing authority | State who supplied the terms | Client-selected artist class drives assumed prices | Keep preset rates in an explicit example mode. Default to asking the artist |
| Billing | Apply the correct arithmetic for each agreement | Only a preset hourly model exists | Hourly rate and time range, fixed piece total, or session rate times count |
| Budget | Treat a constraint separately from an estimate | No client price preference | Optional budget slider plus exact amount and maximum indicator |
| Fit | Compare constraints against the result | A slider could falsely lower an artist's price | Show whether the budget covers the entered total or range. Ask about changing scope when it does not |
| Changes | Invalidate a dependent acceptance | An older price can follow a revised design | Changes to scope or currency require entered terms to be checked again |
| Deposit | Account for the same money once | An arbitrary suggestion can look like policy | Entered percentage, or unknown. Show the remaining balance. Piece and session prices do not receive additional detail multipliers |
| Mobile interaction | Progressive disclosure | Long repeated controls crowd the primary path | Visual references, optional measurement panel, optional artist terms and a compact disclosure for timing and currency |
| Output | Carry assumptions and provenance to the artist | Price alone hides its basis | Share billing method, budget, exact scope, price source, deposit status and open questions |

## Sources and interpretation

- [Claire Hecko tattoo FAQ](https://www.claireheckotattoo.com/faqs) describes flat rates per piece and hourly pricing for large work. This supports separate billing models. Its rates are not used as universal defaults.
- [Lea Ligot tattoo FAQ](https://lealigottattoos.com/frequently-asked-questions/) describes hourly and day arrangements with artist-specific terms. A day can have limits. This release calculates a supplied session total. It does not infer overtime policies.
- [Nielsen Norman Group on recognition and recall](https://www.nngroup.com/articles/recognition-and-recall/) supports providing recognizable choices. The particular footprints and interface are design decisions made for Ink Link.
- Existing repository presets remain available only as labelled examples. They are uncalibrated and cannot establish an artist's actual price or time.

Visual footprints describe approximate space. Hands and bodies vary. Measurements and an artist's fit review remain necessary for exact work. Illustrations are not displayed at physical scale.

## Acceptance checks

- No second client-facing size selector after entering width and height.
- Inches and cm convert without silently changing the underlying footprint on unit switches.
- Entering 20.32 by 30.48 cm selects the large-coverage band.
- A visual reference clears prior exact measurements explicitly.
- A client can leave size, pricing or budget open and produce a useful artist request.
- Hourly calculation uses rate times the supplied hours plus any explicit design fee, subject to the entered minimum.
- Piece price is not multiplied by style, placement or palette.
- Session total is rate times the number of sessions.
- Deposit values of 0 and 100 percent reconcile, an omitted policy stays unknown, and out-of-range percentages are held.
- A budget change does not alter the calculated price.
- After a scope change the prior entered terms require review.
- Source suggestions and exact placements remain in the flow.
- Touch-layout checks cover widths 320, 375, 390, 430 and 768 pixels.

## Remaining product work

- Real artist profiles, verified rates and published deposit policies are not connected.
- Example time assumptions are not calibrated against completed tattoos.
- Curved-surface coverage and design density need artist judgment.
- Reference images can be added and shared from this browser. Scheduling, payment and account sync are not implemented.
- Native iPhone Safari and assistive-technology testing still need a physical device.
- A commercial artist setting prices needs a signed-in workspace. The entered-terms form is a local planning input and does not authenticate an artist.

## Reference and planning update

Image intake accepts up to four supported photos, checks type signatures and decoding, preserves the original File objects and keeps prior images if a new batch fails. Each reference has an explicit purpose and a note from the client. Pixel colors are measured locally and include backgrounds. These measurements are not image interpretation. An image-reading language model is not connected.

Original images can accompany text through a supported share sheet. When the browser cannot attach them, the client is told to send them separately. Reference names and client notes travel in the text brief. Changing a reference invalidates prior acceptance of entered price terms.

A cover-up reference paired with “No cover-up” requires clarification. Clients can select artist assessment rather than claiming to know cover-up complexity.

For an unpriced request in USD, small-to-large footprints can display an explicitly labelled planning illustration. The assumed time uses the existing size, detail, style, palette, placement and cover-up coefficients with a broader time interval. Rates of $180–$250/hour and the example design fees are inherited app assumptions. They are not an empirical market average. The UI and portable brief disclose that the model is uncalibrated. Other currencies require entered artist terms.

Whole limbs, full backs and the largest coverage band receive individual-session guidance rather than a price inferred from the small-piece model. When a large-coverage request has a budget below a hypothetical four-hour session, the planner shows what time the budget might buy at example rates and asks which constraint matters most. That comparison is not a minimum price or a promised session count.

[Wild Life Tattoo’s published pricing](https://wildlifetat.com/pages/pricing) illustrates how one artist distinguishes hourly work, full-day sessions and multi-session sleeves or backs. It is a concrete example of why a universal size-to-price lookup would be misleading. Its project prices are not used in this app’s planning calculation.

[MDN’s Web Share documentation](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share) and [file support check](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/canShare) inform the share fallback.

Additional regression checks cover invalid image preservation, neutral pixel measurement, cover-up contradictions, original download, share payload attachments, changed-reference price invalidation, a full sleeve with a $300 budget and mobile layouts.

## Working-method record

The private project records Tenn’s instruction “run it through membrane” as a bounded review of objective, source, assumptions, alternatives, dependencies, consequences, preservation and verification. It does not claim integration with a complete historical runtime. It also records a stopping condition so review produces an implemented result instead of repeated loops.
