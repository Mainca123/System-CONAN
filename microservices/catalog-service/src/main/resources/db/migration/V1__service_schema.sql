CREATE TABLE IF NOT EXISTS books (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  author VARCHAR(100) NOT NULL,
  genre VARCHAR(80) NOT NULL,
  description VARCHAR(4000) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS sku (
  sale_percent INT NOT NULL DEFAULT 0,
  id INT AUTO_INCREMENT PRIMARY KEY,
  book_id INT NOT NULL,
  volume INT NOT NULL,
  edition VARCHAR(80) NOT NULL,
  price INT NOT NULL,
  on_hand INT NOT NULL,
  held INT NOT NULL DEFAULT 0,
  FOREIGN KEY (book_id) REFERENCES books(id),
  UNIQUE (book_id, volume, edition),
  CHECK (price > 0 AND on_hand >= held AND held >= 0)
);

CREATE TABLE IF NOT EXISTS promotion_campaigns (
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
  version INT NOT NULL DEFAULT 0,
  INDEX promotion_campaigns_active_idx (status, start_at, end_at)
);

CREATE TABLE IF NOT EXISTS promotion_targets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  campaign_id INT NOT NULL,
  target_type VARCHAR(20) NOT NULL,
  target_value VARCHAR(150) NOT NULL,
  FOREIGN KEY (campaign_id) REFERENCES promotion_campaigns(id) ON DELETE CASCADE,
  INDEX promotion_targets_campaign_idx (campaign_id)
);

CREATE TABLE IF NOT EXISTS promotion_usages (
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

CREATE TABLE IF NOT EXISTS stock_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  book_id INT NOT NULL,
  sku_id INT NOT NULL,
  order_id CHAR(36) NULL,
  type VARCHAR(30) NOT NULL,
  quantity INT NOT NULL,
  stock_after INT NOT NULL,
  performed_by VARCHAR(255) NOT NULL,
  note VARCHAR(300) NOT NULL DEFAULT '',
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX stock_logs_sku_idx (sku_id, created_at),
  INDEX stock_logs_order_idx (order_id)
);

CREATE TABLE IF NOT EXISTS catalog_reservations (
  order_id VARCHAR(36) PRIMARY KEY,
  state VARCHAR(16) NOT NULL DEFAULT 'NEW',
  owner VARCHAR(255),
  items_json TEXT,
  quote_json TEXT
);
