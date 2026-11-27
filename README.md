# IBM DevOps Loop: In-app Premium upgrade prototypes

> **This is a prototype, not a roadmap.** It is an illustrative concept built to start a conversation about [LOOP-264](https://ibm-software.atlassian.net/browse/LOOP-264). It does not represent a commitment, a plan, a timeline or a priority for any release of IBM DevOps Loop. Nothing here is connected to a real product, tenant, licence service or sales system.

## The idea

Users on the **Essential** and **Standard** plans sometimes reach a capability that only **Premium** includes, with no clear way to learn more. This prototype explores a contextual, non-disruptive prompt that:

- explains what Premium adds, at the moment the user reaches for it
- offers a **Contact sales** action
- links to the public [IBM DevOps Loop pricing page](https://www.ibm.com/products/devops-loop/pricing)
- never appears for Premium tenants
- records engagement (views, clicks, contact requests) so the idea can be evaluated

## Plan coverage used

| Plan | Includes | List price |
|---|---|---|
| Essential | Plan, Control, Code | USD 25 per user per month |
| Standard | Essential, plus Build, Test, Deploy | USD 150 per user per month |
| Premium | Standard, plus Measure and Release | Contact sales |

Sources: the DevOps Loop licensing documentation and the public pricing page. Test and Deploy include capabilities that need additional licences.

## The five prototypes

Open `index.html` for an overview. Each prototype is based on a different Loop area and shows a different Premium capability and a different way of presenting the prompt.

| # | Loop area | Premium capability | Pattern | File |
|---|---|---|---|---|
| 1 | Plan | AI delivery-risk analytics | Risk lens scan, blurred scores, spotlight coach-mark | `prototype-1-plan-risk-lens.html` |
| 2 | Build | Release orchestration and metrics-based gates | Animated pipeline that stops at a locked gate, inline card | `prototype-2-build-promote-to-release.html` |
| 3 | Test | Release readiness reports | 3D flip card with blurred report, snackbar | `prototype-3-test-readiness-report.html` |
| 4 | Deploy | Release calendar and orchestration | Ghost releases on a calendar, bottom sheet preview | `prototype-4-deploy-release-calendar.html` |
| 5 | Loop | DORA metrics and delivery risk | Loop Genie chat with an upgrade card in the conversation | `prototype-5-loop-genie-chat.html` |

## Try it

No build step and no dependencies. Open `index.html` in a browser.

Each prototype has a **Prototype controls** panel (bottom-left) with:

- a **tier switcher** for Essential, Standard and Premium. On Premium, the prompts disappear
- live counters and an event log: `prompt_viewed`, `prompt_cta_clicked`, `pricing_link_clicked`, `contact_sales_submitted`, `prompt_dismissed`
- a reset button

The selected tier is kept for the browser session.

## Design principles

- **Informative, not disruptive.** Every prompt can be dismissed and the product stays usable.
- **Contextual.** The prompt appears where the user is, not in a generic pop-up.
- **Accessible.** Focus is managed in dialogs, Esc closes them, controls are labelled, and animation is reduced when the user asks for it.
- **Measurable.** Each interaction produces an analytics event.

## What this prototype is not

- Not a roadmap item, commitment or delivery plan.
- Not connected to real tenant, licence or entitlement data.
- Not sending anything. The Contact sales form is simulated.
- Not final design. The styling approximates the IBM Carbon look and does not use the Carbon library.
- All metrics, risk scores, release names and gate thresholds are made-up sample data.

## Repository layout

```
index.html                 Overview of the five prototypes
prototype-*.html           The five prototypes
assets/loop-upgrade.js     Shared engine: tier, prompts, contact flow, event log
assets/loop-upgrade.css    Shared styles
screenshots/               Loop screenshots each prototype is based on
archive/                   First round of three prototypes, kept for reference
```

## Context

Prepared by Ali Habbache, Technical Product Manager, IBM DevOps Loop.
