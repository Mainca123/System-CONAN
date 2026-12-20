ALTER TABLE account_profiles ADD COLUMN IF NOT EXISTS province_code CHAR(2);
ALTER TABLE account_profiles ADD COLUMN IF NOT EXISTS ward_code CHAR(5);
ALTER TABLE account_profiles ADD COLUMN IF NOT EXISTS locality VARCHAR(80);
ALTER TABLE account_profiles ADD COLUMN IF NOT EXISTS address_detail VARCHAR(150);
