## MODIFIED Requirements

### Requirement: Master rows start and stop
A Master row's button SHALL start the chase on that row in every group, and a second click SHALL
stop them at once. A row started while another row plays SHALL take over group by group: each
group's playing chase SHALL keep playing until that group's chase on the new row begins (after its
Quantize), and a group with no chase on the new row SHALL keep playing until the first of the new
row's chases begins. When every chase of the row has ended on its own, the row SHALL no longer be
playing: its button SHALL go dark, and the next click SHALL start the row again.

#### Scenario: Restart after the chases end
- **GIVEN** a Master row whose chases are One Shot
- **WHEN** the row is started, its chases end, and the operator clicks the row's button
- **THEN** the row's chases start again, and its button lights

#### Scenario: Next section on the bar
- **GIVEN** row 1 playing in every group, its chases on Quantize **1/1** at 120 BPM
- **WHEN** the operator clicks row 2 half a bar before the next bar
- **THEN** row 1's chases keep playing until the bar, and row 2's chases begin on it while row 1's
  stop

#### Scenario: A group with nothing on the new row
- **GIVEN** row 1 playing in groups A and B, and only group A has a chase on row 2
- **WHEN** the operator clicks row 2
- **THEN** group B's chase stops when group A's row 2 chase begins, not at the click
