CREATE TABLE IF NOT EXISTS purchases (
  status_before_return VARCHAR(30) NULL,
  delivered_at TIMESTAMP(3) NULL,
  payment_deadline TIMESTAMP(3) NULL,
  order_code VARCHAR(32) NULL,
  voucher_refunded BOOLEAN NOT NULL DEFAULT FALSE,
  discount_total BIGINT NOT NULL DEFAULT 0,
  voucher_code VARCHAR(50) NULL,
  voucher_id INT NULL,
  inventory_deducted BOOLEAN NOT NULL DEFAULT FALSE,
  inventory_reserved BOOLEAN NOT NULL DEFAULT FALSE,
  id CHAR(36) PRIMARY KEY,
  owner VARCHAR(255) NOT NULL,
  request_key VARCHAR(80) NOT NULL,
  request_hash CHAR(64) NOT NULL,
  recipient VARCHAR(100) NOT NULL,
  address VARCHAR(300) NOT NULL,
  phone VARCHAR(18) NOT NULL,
  payment VARCHAR(20) NOT NULL,
  status VARCHAR(30) NOT NULL,
  total BIGINT NOT NULL DEFAULT 0,
  lines_json LONGTEXT NOT NULL,
  created TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE (owner, request_key),
  INDEX purchases_created_idx (created),
  UNIQUE INDEX purchases_order_code_unique (order_code)
);

CREATE TABLE IF NOT EXISTS vouchers (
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

CREATE TABLE IF NOT EXISTS user_vouchers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  owner VARCHAR(255) NOT NULL,
  voucher_id INT NOT NULL,
  claimed_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (voucher_id) REFERENCES vouchers(id) ON DELETE CASCADE,
  CONSTRAINT user_vouchers_owner_voucher_unique UNIQUE (owner, voucher_id)
);

CREATE TABLE IF NOT EXISTS voucher_usages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  voucher_id INT NOT NULL,
  order_id CHAR(36) NOT NULL,
  owner VARCHAR(255) NOT NULL,
  discount_amount BIGINT NOT NULL,
  used_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (voucher_id) REFERENCES vouchers(id),
  CONSTRAINT voucher_usages_order_unique UNIQUE (order_id)
);

CREATE TABLE IF NOT EXISTS order_status_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id CHAR(36) NOT NULL,
  old_status VARCHAR(30) NULL,
  new_status VARCHAR(30) NOT NULL,
  updated_by VARCHAR(255) NOT NULL,
  note VARCHAR(300) NOT NULL DEFAULT '',
  changed_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX order_status_history_order_idx (order_id, changed_at)
);

CREATE TABLE IF NOT EXISTS return_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id CHAR(36) NOT NULL,
  owner VARCHAR(255) NOT NULL,
  reason VARCHAR(1000) NOT NULL,
  status VARCHAR(20) NOT NULL,
  refund_amount BIGINT NOT NULL DEFAULT 0,
  admin_note VARCHAR(500) NOT NULL DEFAULT '',
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT return_requests_order_unique UNIQUE (order_id)
);

CREATE TABLE IF NOT EXISTS payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id CHAR(36) NOT NULL,
  method VARCHAR(20) NOT NULL,
  status VARCHAR(20) NOT NULL,
  amount BIGINT NOT NULL,
  received_amount BIGINT NOT NULL DEFAULT 0,
  transaction_id VARCHAR(100) NULL,
  reconciliation_note VARCHAR(500) NOT NULL DEFAULT '',
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT payments_order_unique UNIQUE (order_id)
);

CREATE TABLE IF NOT EXISTS payment_transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  transaction_id VARCHAR(100) NOT NULL,
  source VARCHAR(20) NOT NULL,
  amount BIGINT NOT NULL,
  order_code_received VARCHAR(64) NULL,
  order_id CHAR(36) NULL,
  outcome VARCHAR(30) NOT NULL,
  order_status VARCHAR(30) NULL,
  received_total BIGINT NOT NULL DEFAULT 0,
  received_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT payment_transactions_txn_unique UNIQUE (transaction_id),
  INDEX payment_transactions_order_idx (order_id)
);
