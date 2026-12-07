-- Write one SELECT (or WITH) query.
SELECT COUNT(*) as signups  ,
  COUNT(referral_code) as with_code ,
  COUNT(DISTINCT(referral_code)) as codes 
FROM signups
