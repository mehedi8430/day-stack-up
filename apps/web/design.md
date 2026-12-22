---
name: quiet-functional-design-system
source: extracted-from-code
character: "The interface is calm, practical, and focused on steady progress. Clear typography and compact controls keep useful information easy to scan without visual noise."
tokens: "Read token values from src/app/globals.css. Do not duplicate them here."
contrast: "Body text 19.90:1 in light and dark themes. Primary action text 16.97:1 in light and 17.72:1 in dark themes."
---

## Build mandate

Every page is a complete product surface with useful copy, clear hierarchy, and loading, error, and empty states. Use the existing app shell and semantic theme tokens. Do not leave a lone form or a large empty area.

## Character & direction

Use the existing neutral palette and quiet, task focused personality. Let content structure and restrained spacing establish hierarchy. Reserve the primary color for the most important action and use muted surfaces to group supporting information.

## Composition patterns

Pages sit below the fixed app header in a centered, responsive content area. Start with a clear title and short explanation, then organize related work into cards, sections, and responsive grids. Keep frequent actions close to the content they affect. On small screens, stack sections and preserve comfortable space above the bottom navigation.

## Component & usage rules (do's and don'ts)

Use the shared Button, Card, Tabs, Input, Label, and Dialog components. Prefer semantic background, foreground, border, muted, primary, and destructive tokens over custom colors. Use subtle borders for grouping and reserve shadows for fixed or floating surfaces. Keep controls consistent in size, provide visible focus states, and use icons from lucide-react only to clarify an action.

Do not use color as the only status cue, decorative gradients, emoji, or invented token values. Keep cards concise, preserve entered form values on errors, and make destructive actions explicit.

## Responsive & accessibility direction

Build mobile first and adapt grids at the existing small and large screen breakpoints. Keep interactive targets easy to reach, label every control, announce status changes, and use semantic landmarks and headings. Support both light and dark themes through the existing theme tokens.
