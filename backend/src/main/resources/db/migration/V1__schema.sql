CREATE TABLE account_profiles (
  subject VARCHAR(255) PRIMARY KEY,
  display_name VARCHAR(100) NOT NULL,
  phone VARCHAR(18) NOT NULL DEFAULT '',
  address VARCHAR(300) NOT NULL DEFAULT ''
);

CREATE TABLE books (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  author VARCHAR(100) NOT NULL,
  genre VARCHAR(80) NOT NULL,
  description VARCHAR(4000) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE sku (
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

CREATE TABLE purchases (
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
  UNIQUE (owner, request_key)
);

CREATE INDEX purchases_created_idx ON purchases(created);

CREATE TABLE documents (
  id VARCHAR(100) PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  source VARCHAR(240) NOT NULL,
  body TEXT NOT NULL,
  version INT NOT NULL DEFAULT 1
);
