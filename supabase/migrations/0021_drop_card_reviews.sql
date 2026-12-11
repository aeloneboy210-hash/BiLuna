-- 11 Dec 2026: the owner decided against doctors checking guideline cards (with many doctors, one dissent among
-- many approvals cannot be settled by a vote). Cards instead show their source and the date BiLuna last updated
-- them from it. 0020's table and functions are removed; no checks had been saved.
drop function if exists public.admin_card_reviews();
drop function if exists public.card_checks(jsonb);
drop table if exists public.card_reviews;
drop function if exists private.touch_card_review();
