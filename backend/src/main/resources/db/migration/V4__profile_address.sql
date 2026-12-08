ALTER TABLE account_profiles ADD COLUMN province_code CHAR(2);
ALTER TABLE account_profiles ADD COLUMN ward_code CHAR(5);
ALTER TABLE account_profiles ADD COLUMN locality VARCHAR(80);
ALTER TABLE account_profiles ADD COLUMN address_detail VARCHAR(150);
