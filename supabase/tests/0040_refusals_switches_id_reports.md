# 0040 refusals, off switches, BiLuna ID, mistake reports — database test record

Run on 2026-12-12 against the production database inside one DO block that ends in
`raise exception 'RESULTS…'`, so every change rolled back. Result: 20/20 passed.

Covered:
- log_refusal: only whitelisted codes are recorded; at most 30 per user per hour; writes `access_refused` to the audit log.
- service_switches: anyone can read service / suspended / changed_at; the reason stays private.
- set_service_switch: refused without admin + two-step (aal2); with it, writes `service_suspended` / `service_resumed`.
- profiles.biluna_id: `BL-` + 10 upper-case hex characters, unique; my_biluna_id returns only your own.
- report_record_mistake: 10–1000 characters, at most 5 open and 10 per day, demo account refused, writes `record_reported`.
- my_record_reports shows only your own reports; admin_record_reports and decide_record_report need admin + aal2;
  decisions write `record_report_fixed` / `record_report_kept`.
