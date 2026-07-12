-- AI Daily Briefing on the dashboard becomes a Pro-only perk. New feature
-- key defaults to enabled (see FEATURE_KEYS), so existing tiers need an
-- explicit override row to turn it off - mirrors the Pro-seeding style used
-- in 0034_plan_tier_limits.sql.

insert into plan_tier_features (plan_tier_id, feature_key, enabled)
select id, 'ai_briefing', false from plan_tiers where name in ('Light', 'Standard')
on conflict (plan_tier_id, feature_key) do update set enabled = false;

insert into plan_tier_features (plan_tier_id, feature_key, enabled)
select id, 'ai_briefing', true from plan_tiers where name = 'Pro'
on conflict (plan_tier_id, feature_key) do update set enabled = true;
