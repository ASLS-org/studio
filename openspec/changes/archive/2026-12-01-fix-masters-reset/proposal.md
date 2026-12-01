# Proposal

## Why

The grand master and DBO keep their state when another show is opened: with DBO on, the next show
opens dark, and a lowered grand master stays lowered. The `master` spec says every show opens with
every master at full and DBO off; only the groups (created afresh) do.

## What Changes

- Opening or starting a show puts the grand master back at full and DBO off, like the group knobs.
- The epic plan marks unit 4b (`add-master-panel`) as dropped for now.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `master`: "Masters are not saved" gains the scenario of a show opened after DBO.

## Impact

- **Code:** `Master.restore()`, called by `Show.clearShowData()`.
- **Showfile:** none. **Unsaved marker:** none. **Live:** none.
- **Output, visualizer:** the new show is sent at full. **Web vs Electron:** none.

## Out of scope

- Anything else about the masters.

Manual: n/a, the manual already says a show opens with every master at full.
