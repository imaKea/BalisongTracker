-- BalisongTracker: retire email OTP sign-in
-- Sign-in is now email + password only, so the transient OTP table is unused.
-- Optional: this only drops short-lived login codes, no user data.

DROP TABLE IF EXISTS otp_codes;
