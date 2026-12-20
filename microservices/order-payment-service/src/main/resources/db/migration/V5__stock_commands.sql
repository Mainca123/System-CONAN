CREATE TABLE IF NOT EXISTS order_stock_commands (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  order_id CHAR(36) NOT NULL,
  action VARCHAR(16) NOT NULL,
  payload VARCHAR(4096) NOT NULL,
  INDEX order_stock_commands_order_idx (order_id, id)
);
