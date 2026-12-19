ALTER TABLE sku ADD COLUMN sale_percent INT NOT NULL DEFAULT 0;

CREATE TABLE promotion_campaigns (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  description VARCHAR(500) NOT NULL DEFAULT '',
  discount_type VARCHAR(20) NOT NULL,
  discount_value DECIMAL(19, 2) NOT NULL,
  start_at TIMESTAMP(3) NOT NULL,
  end_at TIMESTAMP(3) NOT NULL,
  status VARCHAR(20) NOT NULL,
  priority INT NOT NULL DEFAULT 0,
  usage_limit INT NULL,
  used_count INT NOT NULL DEFAULT 0,
  version INT NOT NULL DEFAULT 0
);

CREATE INDEX promotion_campaigns_active_idx ON promotion_campaigns(status, start_at, end_at);

CREATE TABLE promotion_targets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  campaign_id INT NOT NULL,
  target_type VARCHAR(20) NOT NULL,
  target_value VARCHAR(150) NOT NULL,
  FOREIGN KEY (campaign_id) REFERENCES promotion_campaigns(id) ON DELETE CASCADE
);

CREATE INDEX promotion_targets_campaign_idx ON promotion_targets(campaign_id);

CREATE TABLE promotion_usages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  campaign_id INT NOT NULL,
  order_id CHAR(36) NOT NULL,
  owner VARCHAR(255) NOT NULL,
  units INT NOT NULL,
  discount_amount BIGINT NOT NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (campaign_id) REFERENCES promotion_campaigns(id),
  UNIQUE (campaign_id, order_id)
);
