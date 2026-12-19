CREATE TABLE stock_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  book_id INT NOT NULL,
  sku_id INT NOT NULL,
  order_id CHAR(36) NULL,
  type VARCHAR(30) NOT NULL,
  quantity INT NOT NULL,
  stock_after INT NOT NULL,
  performed_by VARCHAR(255) NOT NULL,
  note VARCHAR(300) NOT NULL DEFAULT '',
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
);

CREATE INDEX stock_logs_sku_idx ON stock_logs(sku_id, created_at);
CREATE INDEX stock_logs_order_idx ON stock_logs(order_id);

CREATE TABLE vouchers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(50) NOT NULL,
  discount_type VARCHAR(20) NOT NULL,
  discount_value DECIMAL(19, 2) NOT NULL,
  min_order_value BIGINT NOT NULL DEFAULT 0,
  max_discount_amount BIGINT NULL,
  start_date TIMESTAMP(3) NOT NULL,
  end_date TIMESTAMP(3) NOT NULL,
  quantity INT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  applicable_genre VARCHAR(80) NULL,
  usage_limit_per_user INT NULL,
  visibility VARCHAR(20) NOT NULL DEFAULT 'PUBLIC',
  CONSTRAINT vouchers_code_unique UNIQUE (code)
);

CREATE TABLE user_vouchers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  owner VARCHAR(255) NOT NULL,
  voucher_id INT NOT NULL,
  claimed_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (voucher_id) REFERENCES vouchers(id) ON DELETE CASCADE,
  CONSTRAINT user_vouchers_owner_voucher_unique UNIQUE (owner, voucher_id)
);

CREATE TABLE voucher_usages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  voucher_id INT NOT NULL,
  order_id CHAR(36) NOT NULL,
  owner VARCHAR(255) NOT NULL,
  discount_amount BIGINT NOT NULL,
  used_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (voucher_id) REFERENCES vouchers(id),
  CONSTRAINT voucher_usages_order_unique UNIQUE (order_id)
);

ALTER TABLE purchases ADD COLUMN inventory_reserved BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE purchases ADD COLUMN inventory_deducted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE purchases ADD COLUMN voucher_id INT NULL;
ALTER TABLE purchases ADD COLUMN voucher_code VARCHAR(50) NULL;
ALTER TABLE purchases ADD COLUMN discount_total BIGINT NOT NULL DEFAULT 0;
ALTER TABLE purchases ADD COLUMN voucher_refunded BOOLEAN NOT NULL DEFAULT FALSE;
