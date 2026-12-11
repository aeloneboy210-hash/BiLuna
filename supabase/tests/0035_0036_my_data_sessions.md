# Tests for 0035 (my data) and 0036 (sessions)

Run on 12 Dec 2026 against the live database inside DO blocks that end in `raise exception 'RESULTS…'`, so every
change was undone. Results: 0035 7/7 passed, 0036 8/8 passed.

0035 — the summary counts only the caller's own rows; the download contains their medicines and research projects,
carries no internal owner ids, and is empty for another person; signed-out visitors cannot download.

0036 — a person sees only their own sign-ins; the current one is marked; IPv4 addresses show as `a.b.x.x` and IPv6
addresses are cut after two groups; the sign-in in use cannot be ended this way; another person's sign-in cannot be
ended; ending one of your own works and appears in your history; the other person's sign-in is untouched.
