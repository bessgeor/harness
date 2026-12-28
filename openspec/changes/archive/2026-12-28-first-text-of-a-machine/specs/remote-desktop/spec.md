## ADDED Requirements

### Requirement: A fresh machine draws its first text before the work
A remote machine SHALL draw rotated text once before it captures or tests anything, since Windows renders the first such text on a fresh machine differently from every later one. The comparison SHALL stay exact.

#### Scenario: The first case shows a chart
- **WHEN** the first case of a fresh machine shows a chart with a rotated title, and the original is taken live
- **THEN** a build that changed nothing is equal to the original in every pixel
