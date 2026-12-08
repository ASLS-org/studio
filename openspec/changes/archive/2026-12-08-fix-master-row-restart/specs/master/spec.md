# Spec Delta

## ADDED Requirements

### Requirement: Master rows start and stop
A Master row's button SHALL start the chase on that row in every group, and a second click SHALL
stop them. When every chase of the row has ended on its own, the row SHALL no longer be playing:
its button SHALL go dark, and the next click SHALL start the row again.

#### Scenario: Restart after the chases end
- **GIVEN** a Master row whose chases are One Shot
- **WHEN** the row is started, its chases end, and the operator clicks the row's button
- **THEN** the row's chases start again, and its button lights
