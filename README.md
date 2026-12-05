<div align="center">
  <img src="assets/icons/PromptKingLogo_1.svg" alt="Prompt King logo" width="72">

  # Prompt King

  **Think clearly. Prompt boldly. Win the duel.**

  A responsive, story-driven prototype for a competitive prompt-writing community.
</div>

## The idea

Prompt King turns prompt engineering into a game. Players discover themed challenges, write a prompt to match a creative brief, compare results, and climb through tournaments and leaderboards.

The current repository is a polished front-end concept: an interactive landing experience that demonstrates the product vision, its player journey, and the arena-style visual identity.

## The goal

Make strong prompting more learnable, social, and fun.

- **Train by doing** — solve short, focused creative challenges.
- **Learn in context** — compare prompts, results, and techniques.
- **Compete with purpose** — join duels, tournaments, and weekly rankings.
- **Create together** — share inspiration and ideas with a growing community.

## Product vision

Prompt King is designed for designers, developers, marketers, students, and curious creators who want to improve how they communicate with AI systems. The experience combines the rhythm of competitive gaming with practical skill-building.

> The future product is not just about who writes the prettiest prompt. It is about who communicates intent with the most clarity, control, and creativity.

## Current experience

| Area | What it demonstrates |
| --- | --- |
| **Arena discovery** | Tournament cards, challenge search, keyboard shortcut support, and an empty search state |
| **How to play** | A simple three-step journey: choose, write, improve |
| **Rankings** | A sample leaderboard and a clearly labeled sample state |
| **Player profile** | A demo registration form with native validation and honest delivery messaging |
| **Prompt gallery** | Swipeable prompt examples with clipboard copy support and accessible status feedback |
| **Community** | A testimonial carousel with keyboard-friendly controls and responsive layouts |
| **Feedback** | A validated feedback page; submissions are explicitly not sent or stored |
| **Location** | An embedded map of the fictional project HQ in Lviv, Ukraine |

## Live demo

Open `index.html` directly in a modern browser, or serve the repository locally:

```bash
python3 -m http.server 8000
```

Visit **http://localhost:8000**.

The feedback page is available at **http://localhost:8000/feedback.html**.

## Project status

This is a **front-end demo, not a live game service**.

- Duels, profiles, scores, rankings, and testimonials are sample content.
- Profile and feedback forms do not create accounts or send data.
- No database, authentication, API, or multiplayer backend is implemented.
- Clipboard copy requires browser permission and a secure context; the interface provides a fallback status when unavailable.
- External assets and CDN services require network access.

## Tech stack

- **HTML5** — semantic page structure and accessible controls
- **CSS3** — responsive layout, design tokens, states, and motion
- **Tailwind CSS CDN** — utility classes and responsive styling
- **Vanilla JavaScript** — search, carousels, clipboard actions, and demo form behavior
- **Typed.js** — animated input placeholders
- **Google Maps** — Lviv location embed

No application build is required. Prettier is included as a development dependency for formatting.

```bash
npm install
npx prettier --write .
```

## Repository map

```text
.
├── index.html                  # Main product experience
├── feedback.html               # Validated demo feedback form
├── css/
│   └── styles.css              # Design system and component styles
├── assets/
│   ├── icons/                  # Brand mark and SVG icon set
│   ├── images/                 # Hero artwork, gallery media, and promo video
│   └── js/
│       ├── prompt-gallery.js   # Prompt carousel and copy behavior
│       ├── testimonials-carousel.js
│       ├── typed-inputs.js     # Typed placeholder inputs
│       └── validation.js       # Feedback form validation
├── package.json
└── package-lock.json
```

## The road ahead

<table>
  <tr>
    <td><strong>Phase 1 — Foundations</strong></td>
    <td>Accounts, authentication, profiles, persistent results, and moderation</td>
  </tr>
  <tr>
    <td><strong>Phase 2 — Real duels</strong></td>
    <td>Timed rounds, submitted prompts, generated outputs, judging, and match history</td>
  </tr>
  <tr>
    <td><strong>Phase 3 — Competition</strong></td>
    <td>Live brackets, seasons, team events, fair matchmaking, and verified rankings</td>
  </tr>
  <tr>
    <td><strong>Phase 4 — Learning loop</strong></td>
    <td>Prompt feedback, reusable patterns, creator portfolios, courses, and community showcases</td>
  </tr>
  <tr>
    <td><strong>Phase 5 — Ecosystem</strong></td>
    <td>Public APIs, organizer tools, API/provider integrations, and third-party tournaments</td>
  </tr>
</table>

The long-term destination is a trustworthy competitive learning network: fast enough to feel like a game, structured enough to make every prompt more useful, and social enough to turn individual insight into shared progress.

## Contributing

Contributions should preserve the existing visual language and make the demo progressively more complete.

1. Fork the repository and create a focused branch.
2. Keep changes responsive, keyboard accessible, and respectful of reduced-motion preferences.
3. Never imply that sample data or demo forms are live functionality.
4. Format changed files with Prettier.
5. Verify the main and feedback pages in a local browser.

## Content and product principles

- **Clarity over complexity** — explain the next move immediately.
- **Progress through practice** — every interaction should teach or refine a skill.
- **Transparent demos** — sample scores and unavailable services stay clearly labeled.
- **Accessible competition** — strong hierarchy, readable contrast, focus states, and motion restraint.
- **Community with character** — a warm frontier aesthetic where creativity feels like a sport.
