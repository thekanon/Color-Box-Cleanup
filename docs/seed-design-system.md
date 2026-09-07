# SEED design-system adoption

This is a native existing-stack adapter informed by the supplied guide; it does not install or claim full official `@seed-design/react` integration.

## Source-backed SEED values
- SEED semantic colors separate foreground, background, and stroke roles and include dark-theme values: `fg.neutral #f3f4f5`, `bg.layer-default #16171b`, and `stroke.neutral-subtle #ffffff0d`.
- The spacing scale includes 4, 8, 12, 16, 24, and 32px. Radius tokens include 8, 12, and 16px. d3 motion is 150ms.
- The supplied guide supports `data-seed-color-mode="dark-only"`. This matches the existing game’s deliberate dark visual environment and viewport declaration.
- Target guidance is 44×44px where practical (24×24px constrained minimum), with a dedicated focus stroke and reduced-motion equivalent feedback.

## Product adaptations
- Existing game state, board input, color-symbol-pattern identification, modal focus trapping, and timer behavior remain unchanged. The token layer only maps UI roles used by the current components.
- Game controls keep their compact board density but receive semantic surface, border, focus, and action aliases. Score/Fever colors remain separate from normal selection and errors.
- Motion continues to describe match/selection feedback; reduced-motion handling remains in the existing stylesheet and component behavior.
