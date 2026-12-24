# Mobile review and release plan

## Baseline

The reference build was dad315c. I opened the public site in a fresh Chromium session, inspected sign-in at 320, 375, 390 and 1400 CSS pixels and opened registration. I used an isolated SQLite database locally for actions that change data. The [stories](user-stories.md) describe the behavior to preserve.

| Priority | Observed behavior | Planned change | Stories |
| --- | --- | --- | --- |
| 1 | At 320 × 568, Log in ended at y=589 and Create account at y=645. The form offered no way to check a typed password. | Fit both actions on short screens, make password visibility optional and clarify the entry fields. | 01–04 |
| 1 | At 320 × 568, the library row ended at y=507 with the navigation starting at y=500. At 375 × 667, a save notice intercepted taps on Will do for the duration of Undo. | Size the wheel to available space. Move feedback clear of the main actions and keep offline status out of the way. | 08–13, 28 |
| 1 | The wheel relies on the CSS transition ending. If the browser suppresses it, every action except navigation stays disabled. | Complete a spin even when the transition is skipped. Respect reduced motion. | 08–09 |
| 1 | The plan form scrolled its heading and save action out of view. From Will do reverted to “Choose a saved idea” immediately after a selection. | Keep form actions within reach, retain the chosen idea and test nested date selection. | 14–17, 20 |
| 2 | Will do instructed people to schedule an idea, but required switching tabs and locating it again. The selected calendar day could show “No events” even when a plan existed. | Offer a direct scheduling action on saved ideas and a planner shortcut for the selected date. | 12, 15, 18 |
| 2 | Pick again returned the same restaurant repeatedly despite two candidates. The personal list only filtered by type. | Exclude the current result on reroll. Add search, clear filters and useful transitions between Explore and Places. | 21–24 |
| 2 | Compact screens lost the cherry logo. The Explore search hint disappeared on phones. Some form controls used smaller type than adjacent fields. | Keep the brand visible, improve spacing and touch targets, and align empty views and form controls across tabs. | 01–28 |

## Verification plan

Run the unit and Playwright suites against a clean database. Exercise touch and keyboard use, standard and reduced motion, narrow portraits and desktop layouts. Verify the production build and its service worker, push the commit, stage the static files in a new release, then switch the existing web root and check the public site again. Keep the previous release available for rollback.

## Results

- The sign-in actions and picker controls fit 320 × 568. The library buttons now end 12 CSS pixels above navigation at that size. The save notice allows immediately opening Will do.
- On short landscape screens the illustration and controls share a row. The planner uses a compact toolbar. Both Chromium and WebKit were checked at 14 sizes, including 568 × 320, 667 × 375, 844 × 390, tablets and 1440 × 900.
- Plan opens the selected idea in Planner. The selection remains visible and the date and time come before notes. Saving a new repeating event opens the year chosen, including February 29. Place filters remain readable in WebKit. Pick again excludes the current place.
- Removed the generic motion script and stylesheet from initial page loads and offline precaching. The café illustration is a local SVG and the wheel has a fallback when a transition is interrupted.
- All 11 unit tests and 21 Chromium browser tests passed. Seven new browser tests cover the compact sign-in screen, rotation, immediate scheduling, missing transitions, search, place rerolls and annual events.
- The 19 applicable WebKit checks passed, including a rerun of the landscape test using actual bounds to avoid fractional intersection rounding. Chromium alone ran the Chrome DevTools Protocol drag test. WebKit’s simulated offline mode returned an internal navigation error, so the outage check used a stopped local server. An event saved during the outage remained visible after a reload and in a new tab.
- The mobile checks used browser emulation. Physical phones, OS push delivery and real customer accounts were outside the test run.
