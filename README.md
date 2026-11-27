# ArriaOne: in-app upgrade prototypes

> **These are prototypes, not a roadmap.** They are illustrative concepts built to start a conversation about in-app upgrade prompts in ArriaOne. Plans, prices and features are fictional. Source: [ArriaOne-In-App-Premium-Upgrade](https://github.com/alihabbache/ArriaOne-In-App-Premium-Upgrade). Nothing here is connected to a real product, tenant, licence service or sales system.

## The problem these prototypes explore

ArriaOne is sold in tiers (Basic, Hero, Champion). Today, a user who would benefit from a higher tier has no good way to find that out while they work:

- **Upgrades happen outside the product.** Moving up a tier means leaving the workflow, finding a sales contact or a pricing page, and starting a separate conversation. Most users never do.
- **Users do not see what they are missing.** Features outside a plan are hidden or simply absent, so a team cannot judge their value.
- **A generic "Upgrade" button ignores context.** It shows the same message whether the user has just finished a sprint forecast, hit a limit, or is staring at a broken build.
- **Interrupting people costs trust.** A badly timed prompt that blocks work teaches users to ignore or resent upgrade messages.

The question behind this work: **can ArriaOne offer the right upgrade at the right moment, in the user's own workflow, without getting in the way?**

## The hypothesis

People upgrade when the moment of need is clear and the next step is one click away. Three moments look promising, and each calls for a different kind of prompt:

| Moment | Journey type | Why it should work |
|---|---|---|
| The user has just achieved something | **Milestone & Momentum** (value-based) | They feel success, so the next tier reads as a reward rather than a pitch. |
| The user hits a plan limit | **Usage Wall** (friction-based) | The need is real and immediate. A grace option keeps the work moving. |
| The user is curious about an advanced feature | **Feature Tease** (curiosity-based) | A live preview using their own data shows the value before any commitment. |

## What each prototype shows

| # | Path | Capability | Journey | What the user does | File |
|---|---|---|---|---|---|
| 1 | Basic to Hero | Plan: sprint forecast | Milestone & Momentum | Generates and finalizes a Sprint 42 forecast. A celebration modal pitches Hero for multi-sprint velocity prediction and capacity balancing. **Start 7-Day Hero Trial** switches to *Hero Trial Active* and unlocks a preview of advanced metrics. **Maybe Later** dismisses cleanly. | `prototype-1-plan-sprint-forecast.html` |
| 2 | Basic to Champion | Control: policy-as-code | Usage Wall | A quota meter shows 9 / 10 active policies. Adding the 10th works. An 11th is intercepted with an upgrade modal. **Upgrade to Champion (1-Click)** removes the cap and completes the action. **Use 1-Time Grace Pass** lets them finish once, then shows a reminder banner. | `prototype-2-control-policy-as-code.html` |
| 3 | Basic to Champion | Build: failure root cause | Feature Tease | Root cause analysis stays fully usable on Basic. A Champion-badged **AI Auto-Remediation Patch** opens a live preview built from the failed build on screen. The top 20% is readable and the rest is frosted. **Unlock Champion Preview** removes the blur. | `prototype-3-build-failure-root-cause.html` |

Each prototype is based on an ArriaOne screenshot in `screenshots/`.

## Fictional plans

| Plan | Positioning | Price |
|---|---|---|
| Basic | Plan, build and ship as a team | USD 19 per user per month |
| Hero | Adds forecasting, impact analysis and speed | USD 49 per user per month |
| Champion | Adds enforcement, safe rollouts and audit evidence | Contact sales |

`plans.html` shows the full feature comparison, generated from the same feature list the prototypes use.

## Try it

No build step and no dependencies. Open `index.html` in a browser.

- Each prototype shows the current tier as a badge in the top bar.
- **Reset Demo State** (floating, bottom-left) returns a prototype to Basic and clears its quota, previews and modals. Use it between test sessions or stakeholder demos.
- Engagement events such as `prompt_viewed`, `prompt_cta_clicked`, `trial_started`, `limit_hit`, `upgrade_completed` and `champion_preview_unlocked` are written to the browser console.

## Design principles

- **Informative, not disruptive.** Every prompt can be dismissed and the product stays usable.
- **Contextual.** The prompt appears at the moment of need, in a format that suits the task.
- **Honest.** Each prompt names the plan the user is on, the plan they would move to, and what changes.
- **Accessible.** Focus is managed in dialogs, Esc closes them, controls are labelled, and animation is reduced when the user asks for it.
- **Measurable.** Each interaction produces an analytics event.

## What this is not

- Not a roadmap item, commitment or delivery plan.
- Not connected to real tenant, licence or entitlement data.
- Not sending anything. Every upgrade, trial and unlock is simulated.
- Not final design. The styling approximates the ArriaOne concept screens.
- All plans, prices, metrics, work items and names are made-up sample data.

## Repository layout

```
index.html                 Overview of the three prototypes
plans.html                 Fictional plan and feature comparison
prototype-*.html           The three prototypes
assets/arria-upgrade.js    Shared engine: app shell, plan state, dialogs, event log
assets/arria-upgrade.css   Shared styles
screenshots/               ArriaOne screens each prototype is based on
```
