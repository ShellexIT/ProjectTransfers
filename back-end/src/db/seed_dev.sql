-- =============================================================
-- Dev-only seed data
-- Inserted automatically on first boot of an empty postgres-data
-- volume. DO NOT mount this file in production.
--
-- Credentials:  test@local / localpass
-- Hash params:  Argon2id, memoryCost=19456, timeCost=2,
--               outputLen=32, parallelism=1
-- =============================================================

INSERT INTO "user" (
    email,
    username,
    password_hash,
    email_verified,
    auth_provider,
    display_name,
    role
)
VALUES 
(
    'test@local',
    'localdev',
    '$argon2id$v=19$m=19456,t=2,p=1$cjyyAltWbulv7zPj5jzSHg$891J76PlA2XVV1FAQuydlYd3vQqT19iT9OfoAU8XqTk',
    TRUE,
    'local',
    'Local Dev User',
    'superadmin'
),
(
    'test2@local',
    'localuser1',
    '$argon2id$v=19$m=19456,t=2,p=1$cjyyAltWbulv7zPj5jzSHg$891J76PlA2XVV1FAQuydlYd3vQqT19iT9OfoAU8XqTk',
    TRUE,
    'local',
    'Local User 1',
    'user'
),
(
    'test3@local',
    'localuser2',
    '$argon2id$v=19$m=19456,t=2,p=1$cjyyAltWbulv7zPj5jzSHg$891J76PlA2XVV1FAQuydlYd3vQqT19iT9OfoAU8XqTk',
    TRUE,
    'local',
    'Local User 2',
    'user'
)
ON CONFLICT DO NOTHING;
