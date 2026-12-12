# 0042 Economics — database test record

Run on 2026-12-12 against the production database inside one DO block that ends in `raise exception 'RESULTS…'`,
so every change rolled back. Result: 18/18 passed.

Covered: own expenses only (read, delete); notes tidied, amounts rounded; future days, zero amounts and a "medicine"
kind refused (medicine costs come from BiLuna Medicine purchases, so nothing is counted twice); direct inserts refused;
budget saved and changed by insert-or-update; another person sees and deletes nothing; patients refused BiLuna finances
and usage totals; the owner refused without two-step sign-in; with it, ledger entries added and removed and both written
to the audit log; unknown categories refused; My data counts expenses and the download includes the budget.
