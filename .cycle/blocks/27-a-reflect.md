---CYCLE SUMMARY BLOCK---
Scope: Time Clock payroll seam — 20_timeclock.js's pay statement, pay-period close card, Team Punches, export holiday list, overtime, roster StartDate/EndDate, ADJ- writers / column K, the resume conversion, time-off approval; with the Time Clock views (targeted audit → A1–A6, then the operator's FO-27-2 and FO-27-5) | Cycle: 27 / 2026-12-11
Production fixes: 3 — severity: 1 Medium (A1 — November's close card credited holiday hours to every rep offboarded before end dates existed, against the export's list), 2 Low (A2 — any approved resume labelled the converted Lunch Out with the Clock Out's old reason and the Lunch In with none; A4 — Team Punches called December's coming holidays "credited")
New capabilities/features: 1 (FO-27-5 — Offboard asks for the last day worked, today by default)
Defensive/structural: 5 (A3 time-off approval re-asks the closed-day rule; A5 the pay statement says a holiday calendar it could not read; A6 a roster email beside a past EndDate is named; FO-27-2 the app's overtime said to be its own reading, ADP's the paid one; FO-27-1 the R18 DOM fixture dated relative to today)
New failure modes: 0 — severity: none
Net score: 3 − 0 = +3
Invariant candidates: INV-542 (offboarding writes the admin's last day as the EndDate; after today or before the start refused before any write; blank is today) · INV-543 (a time-off approval on a day the closed-day rule names is refused before the lock and any write; deny and un-approve never asked) · INV-544 (every overtime figure the app shows is labelled its own reading — ADP's calculation is the paid one) · INV-545 (the pay statement's thrown holiday read ships holidayError and is drawn)
Most structurally significant change: `payHolidayCovers_` as the ONE holiday-subject rule, held by DERIVED nets (empDatesCover_'s only caller; every ADJ- writer writes column K) that replace hand-kept lists — the hand lists were exactly why INV-507 and INV-524 failed.
Should-have-been-deferred: A6 — a detector and a Team Members chip for a state (a hand re-onboard over an EndDate) that cannot have occurred yet, the EndDate column being a day old.
---END CYCLE SUMMARY BLOCK---
