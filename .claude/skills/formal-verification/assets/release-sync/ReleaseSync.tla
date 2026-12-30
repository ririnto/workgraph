---- MODULE ReleaseSync ----
EXTENDS Naturals, FiniteSets
CONSTANTS N, EarlyWrite
VARIABLES valid, phase, checked, written
vars == <<valid, phase, checked, written>>
Positions == 1..N

Init == /\ valid \in SUBSET Positions
        /\ phase = "preflight"
        /\ checked = 0
        /\ written = {}

Prepare == /\ phase = "preflight"
           /\ checked < N
           /\ checked + 1 \in valid
           /\ checked' = checked + 1
           /\ phase' = IF checked' = N THEN "writing" ELSE phase
           /\ written' = IF EarlyWrite THEN written \cup {checked'} ELSE written
           /\ UNCHANGED valid

Reject == /\ phase = "preflight"
          /\ checked < N
          /\ checked + 1 \notin valid
          /\ phase' = "failed"
          /\ UNCHANGED <<valid, checked, written>>

Write == /\ phase = "writing"
         /\ written # Positions
         /\ written' = written \cup {Cardinality(written) + 1}
         /\ phase' = IF written' = Positions THEN "done" ELSE phase
         /\ UNCHANGED <<valid, checked>>

FinishEarly == /\ EarlyWrite /\ phase = "writing" /\ written = Positions
               /\ phase' = "done" /\ UNCHANGED <<valid, checked, written>>

Terminal == /\ phase \in {"done", "failed"}
            /\ UNCHANGED vars

Next == Prepare \/ Reject \/ Write \/ FinishEarly \/ Terminal
Spec == Init /\ [][Next]_vars

TypeOK == /\ valid \subseteq Positions /\ checked \in 0..N
          /\ written \subseteq Positions
          /\ phase \in {"preflight", "writing", "failed", "done"}
PreflightBeforeWrite == written # {} => checked = N /\ valid = Positions
RejectedUnchanged == phase = "failed" => written = {}
Complete == phase = "done" => written = Positions
====
