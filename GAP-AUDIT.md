# Ink Link gap audit

17 December 2026 · Release 2026-12-17-audit-r1

The audit examines the current client path and its verification process. It records observed failures, source-confirmed omissions, known product limits and untested risks separately. A complete inventory of the inspected scope cannot establish absence of every possible defect.

## Failure chains

| Trigger | Immediate failure | Downstream consequence | Earlier test gap | Correction |
| --- | --- | --- | --- | --- |
| Enter 125.50 | Display becomes 126 | Client copies or discusses the wrong figure | Tests checked computed data | Assert visible money and portable output |
| Enter a fractional deposit | Floating-point tie rounds down | Credited deposit is a cent short | Whole-number deposit fixtures | Integer products plus boundary oracle |
| Change notes after price acceptance | Acceptance remains checked | A changed design carries an earlier approval | Fingerprint omitted scope inputs | Include notes, boundaries, timing and requested date |
| Undo a sleeve suggestion | Derived size remains | Later example prices use a removed scope | Undo checked direct fields only | Capture post-derivation state |
| Change one cm field | Rounded sibling overwrites original | Untouched measurement drifts | Tests checked first conversion only | Update the actual edited field |
| Edit description before debounce | Old checkbox indexes apply to new text | Source and selection consent diverge | Only settled text was tested | Refresh and require a new application click |
| Switch currency | Old budget is relabelled | Client appears to authorize a different monetary preference | Labels changed, intent was not tested | Keep per-currency budget state |
| Step forward | Focus leaves active content | Screen-reader navigation loses context | Width checks alone | Active-heading focus and structured main content |

## Verification

The new audit suite covers monetary boundary examples and roughly 80,000 deposit/total combinations using an exact integer oracle. It checks cent conservation, undo dependencies, source timing, unit preservation, budget currency, tentative language, date capture, result download and release identity. Automated accessibility scans cover the four steps and result state. Existing suggestion, pricing and reference suites are rerun.

The implementation uses integer cents and basis points for entered-price products. That does not validate the model used for planning illustrations.

An exit notice and text download improve recovery. They do not restore a complete draft after refresh or operating-system termination. Snapshot identifiers identify copies. They do not revoke copies that have already been shared.

## Register

Status counts · Fixed 13, Improved 1, Mitigated 3, Open 9, Dependency 1, Limited 3, Risk untested 1, Untested 5, Outside current scope 2, Bounded 1.

| ID | Area | Status | Priority | Finding |
| --- | --- | --- | --- | --- |
| F01 | Money | Fixed | P1 | Display rounded cents away. A 125.50 piece appeared as 126 and 0.01 as 0. |
| F02 | Money | Fixed | P1 | Floating-point deposit products rounded some half-cent boundaries down. |
| F03 | Dependencies | Fixed | P1 | Changing design notes or boundary descriptions preserved approval of earlier price terms. |
| F04 | Suggestions | Fixed | P2 | Undoing a full-sleeve suggestion removed the arm but retained extra-large sizing. |
| F05 | Measurements | Fixed | P2 | Editing height after a unit switch changed an untouched width. |
| F06 | Measurements | Fixed | P2 | Phrase extraction rounded centimetre conversions before storing them. |
| F07 | Suggestions | Fixed | P2 | A click before the description debounce completed could apply stale checkbox indexes to fresh suggestions. |
| F08 | Suggestions | Fixed | P2 | A question about a style could be treated as a declared preference. |
| F09 | Timing | Fixed | P2 | Specific date / event had no date field. |
| F10 | Accessibility | Fixed | P2 | Pages lacked a main landmark and their headings skipped hierarchy. |
| F11 | Accessibility | Fixed | P2 | Entry fade briefly lowered readable text contrast. |
| F12 | Accessibility | Fixed | P2 | Navigation blurred focus without placing it in the active content. |
| F13 | Currency | Fixed | P2 | Changing currency relabelled the same client budget as a different monetary preference. |
| F14 | Recovery | Improved | P2 | Clipboard and print were the only portable text exits. |
| F15 | Lineage | Mitigated | P2 | Earlier downloaded copies lacked a clear revision identity. |
| F16 | Recovery | Mitigated | P1 | Refresh or tab closure loses the active draft and image state. |
| F17 | Privacy | Mitigated | P2 | Original image attachments can retain camera metadata. |
| K01 | Estimation | Open | P1 | Time and price illustrations have no calibration dataset. |
| K02 | Authority | Dependency | P2 | Entered artist rates and approval are self-reported. |
| K03 | Data quality | Open | P2 | Some creative fields start at defaults even when the client has not described them. |
| K04 | Image understanding | Open | P2 | Pixel measurements do not interpret design content. |
| K05 | Pricing policy | Open | P2 | Fixed deposits and separate booking fees are not represented. |
| K06 | Pricing policy | Open | P2 | Taxes, travel, overtime, touch-ups and other charges have no structured policy. |
| K07 | Pricing policy | Open | P2 | A session/day count does not describe its duration or overtime policy. |
| K08 | Geometry | Open | P2 | Flat dimensions cannot determine wrapped coverage or anatomical fit. |
| K09 | Language | Limited | P2 | Phrase matching is English and covers a finite vocabulary. |
| K10 | Source interpretation | Limited | P2 | Corrections and manual edits still require human review. |
| K11 | Images | Risk untested | P1 | Large compressed files can consume substantial memory before dimensions are rejected. |
| K12 | Browser support | Untested | P2 | HEIC support, orientation and malformed-file behavior vary by browser. |
| K13 | Sharing | Untested | P2 | Native file sharing was validated with a simulated share API. |
| K14 | Physical access | Untested | P2 | Viewport emulation does not establish physical iPhone usability. |
| K15 | Accessibility | Untested | P2 | An automated scan does not establish complete accessibility. |
| K16 | Release testing | Open | P2 | Regression tests are present but do not run automatically on every change. |
| K17 | Test realism | Open | P2 | Earlier tests favored successful examples and derived values over displayed outcomes. |
| K18 | Live version | Limited | P2 | A long-lived tab can continue using an earlier release. |
| K19 | Usability evidence | Untested | P2 | There is no measured evidence that the interface is best or faster for real clients. |
| K20 | Booking and delivery | Outside current scope | P2 | The planner does not reserve appointments, collect payment or deliver to an artist inbox. |
| K21 | Governed execution | Outside current scope | P2 | The full private processing architecture is not a verified runtime in this page. |
| K22 | Completeness | Bounded | P2 | Further defects can exist outside this audit’s states and examples. |

## Evidence and acceptance conditions

### F01 · Display rounded cents away. A 125.50 piece appeared as 126 and 0.01 as 0.

Evidence — Original formatter maximumFractionDigits was zero. Browser reproduction returned $0 and $126.

Acceptance — Display and portable output preserve cents.

### F02 · Floating-point deposit products rounded some half-cent boundaries down.

Evidence — Original result for a 7.50 total at 17.4% was 1.30. Exact half-up arithmetic gives 1.31.

Acceptance — Use integer rounding for monetary products and conserve total = credited deposit + balance.

### F03 · Changing design notes or boundary descriptions preserved approval of earlier price terms.

Evidence — Original browser flow left termsOK checked after new notes requested a dragon and more coverage.

Acceptance — Relevant scope and timing changes invalidate the prior acceptance.

### F04 · Undoing a full-sleeve suggestion removed the arm but retained extra-large sizing.

Evidence — Original browser result was empty areas with extra_large after undo. Snapshot was captured before derived updates.

Acceptance — Capture the resulting derived state before undo comparison. Restore dependent fields together.

### F05 · Editing height after a unit switch changed an untouched width.

Evidence — Original width 1.57 became 1.5708661417322833 after editing only the displayed centimetre height.

Acceptance — Only the edited field may change canonical dimensions.

### F06 · Phrase extraction rounded centimetre conversions before storing them.

Evidence — Source rounded 4 cm to 1.57 inches, then later conversions used that reduced precision.

Acceptance — Keep source precision behind rounded display values.

### F07 · A click before the description debounce completed could apply stale checkbox indexes to fresh suggestions.

Evidence — The original handler parsed new text while reading old checkbox indexes. A controlled-clock regression exercises that transition.

Acceptance — Refresh suggestions and obtain another application click when their source text changes.

### F08 · A question about a style could be treated as a declared preference.

Evidence — Would realism suit my forearm? produced suggestions in the original parser.

Acceptance — Tentative questions and correction language remain unresolved.

### F09 · Specific date / event had no date field.

Evidence — Original input inventory provided only the urgency enum.

Acceptance — Capture a requested date or let the client return to flexible timing. Do not represent a reservation.

### F10 · Pages lacked a main landmark and their headings skipped hierarchy.

Evidence — Axe detected landmark-one-main, region and heading-order across the original steps.

Acceptance — Provide main content and ordered section headings.

### F11 · Entry fade briefly lowered readable text contrast.

Evidence — Original scan found contrast violations during the opacity entry transition.

Acceptance — Keep text opacity stable. Respect reduced motion.

### F12 · Navigation blurred focus without placing it in the active content.

Evidence — The original go function called blur only.

Acceptance — Focus the active step or result heading and label the image dialog.

### F13 · Changing currency relabelled the same client budget as a different monetary preference.

Evidence — Original budget values were retained while the currency label changed.

Acceptance — Keep budgets by currency for this tab. A new currency starts with its budget disabled and restores its own previous amount on return.

### F14 · Clipboard and print were the only portable text exits.

Evidence — Original packet actions lacked a text download.

Acceptance — Download the exact brief as text with its snapshot and release identity.

### F15 · Earlier downloaded copies lacked a clear revision identity.

Evidence — Original brief contained no generated snapshot identifier or release.

Acceptance — Stamp snapshots. A later system is still needed to reconcile copies held outside this tab.

### F16 · Refresh or tab closure loses the active draft and image state.

Evidence — State exists in memory. The form explicitly says refresh clears it. A beforeunload notice is now attached to nonempty work.

Acceptance — Implement full draft save and transactional restore, including original references, or a user-approved persistent store. Mobile lifecycle can bypass exit warnings.

### F17 · Original image attachments can retain camera metadata.

Evidence — Files are shared as the original File objects. There is no metadata stripping stage.

Acceptance — The result now discloses original-file sharing. A clearly labelled privacy-copy option needs design and verification.

### K01 · Time and price illustrations have no calibration dataset.

Evidence — Current ranges use inherited app multipliers, example hourly rates and an assumed spread.

Acceptance — Compare predictions with completed artist work, held-out examples and failure cases before describing predictive accuracy.

### K02 · Entered artist rates and approval are self-reported.

Evidence — There are no authenticated artist accounts or rate records. The brief discloses entered terms.

Acceptance — Connect artist-controlled profiles, signed-in permissions and versioned pricing before treating these entries as official quotes.

### K03 · Some creative fields start at defaults even when the client has not described them.

Evidence — The initial style, detail, palette and design-source selects are populated.

Acceptance — Allow explicit undecided states and distinguish chosen values from defaults throughout estimation.

### K04 · Pixel measurements do not interpret design content.

Evidence — Local analysis counts color bins and stores dimensions. No vision model is connected.

Acceptance — A multimodal integration needs a provider, privacy controls, evidence-based suggestions, ambiguity handling and counterexample evaluation.

### K05 · Fixed deposits and separate booking fees are not represented.

Evidence — The current deposit input is a credited percentage.

Acceptance — Support artist-specific fee types and settlement rules without deducting a separate fee as a deposit.

### K06 · Taxes, travel, overtime, touch-ups and other charges have no structured policy.

Evidence — The calculator includes entered terms and one hourly design fee.

Acceptance — Carry explicit inclusions and exclusions from the artist. Keep unknown charges open rather than calculating jurisdiction-specific amounts.

### K07 · A session/day count does not describe its duration or overtime policy.

Evidence — Session arithmetic is price times count.

Acceptance — Capture what the artist includes per session before making scheduling or final-cost commitments.

### K08 · Flat dimensions cannot determine wrapped coverage or anatomical fit.

Evidence — The planner uses visual references, dimensions and client-described boundaries.

Acceptance — Have the artist confirm fit or add a tested mapping workflow. Preserve client intent independently of any projection.

### K09 · Phrase matching is English and covers a finite vocabulary.

Evidence — Explicit phrase tables and conservative negation rules drive extraction.

Acceptance — Test spelling variants, complex corrections, multiple subjects and supported languages. State abstention clearly.

### K10 · Corrections and manual edits still require human review.

Evidence — Source text is retained and stale applications are held, but semantic correspondence is rule-based.

Acceptance — Evaluate contradictory, indirect and multi-area briefs with an independent review set.

### K11 · Large compressed files can consume substantial memory before dimensions are rejected.

Evidence — The decoder runs before the 50-megapixel check. Tests use a small PNG fixture.

Acceptance — Stress-test large supported images and reject oversized dimensions before decode where formats permit. Verify memory behavior on target phones.

### K12 · HEIC support, orientation and malformed-file behavior vary by browser.

Evidence — HEIC acceptance depends on native decoding. The regression fixture is PNG.

Acceptance — Test real iPhone images, rotated camera files, unsupported formats and failures without losing existing references.

### K13 · Native file sharing was validated with a simulated share API.

Evidence — The test inspects the intended filenames and text payload.

Acceptance — Verify the actual iOS share sheet, cancellation, unsupported destinations and attachment limits.

### K14 · Viewport emulation does not establish physical iPhone usability.

Evidence — Tests cover CSS widths and touch context.

Acceptance — Verify Safari keyboard behavior, safe areas, orientation, zoom, VoiceOver, dictation and camera permissions on a device.

### K15 · An automated scan does not establish complete accessibility.

Evidence — Axe covers the inspected DOM states and focus assertions cover step transitions.

Acceptance — Run a manual keyboard and screen-reader journey with images, errors, sharing and long briefs.

### K16 · Regression tests are present but do not run automatically on every change.

Evidence — There is no verified CI gate for the four test files.

Acceptance — Add a reproducible dependency setup and run the suites before deployment. Record the tested revision.

### K17 · Earlier tests favored successful examples and derived values over displayed outcomes.

Evidence — Price data tests passed while visible money lost cents. Undo tests omitted dependent sizing.

Acceptance — Add boundary, failure, timing and output assertions. Review tests for shared assumptions with the implementation.

### K18 · A long-lived tab can continue using an earlier release.

Evidence — This is a static page. Snapshot release labels now help identify the code that produced a brief.

Acceptance — Provide a safe update notice that lets the user preserve work before reloading.

### K19 · There is no measured evidence that the interface is best or faster for real clients.

Evidence — Current evidence is development testing.

Acceptance — Observe client completion, comprehension, corrections and abandonment. Compare the same tasks under consistent conditions.

### K20 · The planner does not reserve appointments, collect payment or deliver to an artist inbox.

Evidence — It creates and shares a brief with explicit reservation limitations.

Acceptance — Define recipient, availability, cancellation, payment and delivery requirements before implementing booking.

### K21 · The full private processing architecture is not a verified runtime in this page.

Evidence — Several specific checks are implemented. The working-method record distinguishes practice from deployed capability.

Acceptance — Trace any future claimed integration through actual versioned input, decision, action, proof and recovery.

### K22 · Further defects can exist outside this audit’s states and examples.

Evidence — This pass inspected the current source, client fields, calculations, transitions, reference handling and available tests.

Acceptance — Keep the register open to new evidence. Do not treat a finite pass count as universal correctness.


## What remains most consequential

1. Predictive price and time calibration using actual artist outcomes.
2. Complete draft save and restore, with original image handling.
3. Physical iPhone and native sharing validation.
4. Image decoding limits and privacy-copy design.
5. Artist-controlled pricing and fee policies if official quoting is introduced.

The task stops after the reproduced defects have corrections, relevant suites pass, the register is saved and the deployment is verified. New evidence or a selected open item starts the next bounded investigation.
