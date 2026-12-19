ALTER TABLE purchases ADD COLUMN order_code VARCHAR(32) NULL;
ALTER TABLE purchases ADD COLUMN payment_deadline TIMESTAMP(3) NULL;
ALTER TABLE purchases ADD COLUMN delivered_at TIMESTAMP(3) NULL;
ALTER TABLE purchases ADD COLUMN status_before_return VARCHAR(30) NULL;
CREATE UNIQUE INDEX purchases_order_code_unique ON purchases(order_code);

CREATE TABLE order_status_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id CHAR(36) NOT NULL,
  old_status VARCHAR(30) NULL,
  new_status VARCHAR(30) NOT NULL,
  updated_by VARCHAR(255) NOT NULL,
  note VARCHAR(300) NOT NULL DEFAULT '',
  changed_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
);

CREATE INDEX order_status_history_order_idx ON order_status_history(order_id, changed_at);

CREATE TABLE return_requests (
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

CREATE TABLE payments (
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

CREATE TABLE payment_transactions (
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
  CONSTRAINT payment_transactions_txn_unique UNIQUE (transaction_id)
);

CREATE INDEX payment_transactions_order_idx ON payment_transactions(order_id);
