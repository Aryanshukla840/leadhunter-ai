# Attribution

The files in `core/` are derived from **Dioramas** — https://github.com/blendi-remade/dioramas — which is
released under the MIT License. Upstream commit: `868539fb5b64a843071a2247d5d8bacb706a07b1`.

Copied with only the changes needed to ship inside Next.js:

- `engine.js` gains a `destroy()` method for React lifecycle cleanup.
- `ui.js` is trimmed to the preloader and cursor helpers; gallery-only code and its global stylesheet are
  removed.

The Signal Room scene, globe, interaction model, page design, and copy in this directory are original to
LeadHunter AI.
