CREATE TABLE IF NOT EXISTS genres (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  description VARCHAR(300) NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO genres (name, description, active)
SELECT 'Trinh thám', 'Truyện phá án, suy luận logic và bí ẩn.', TRUE FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM genres WHERE LOWER(name) = LOWER('Trinh thám'));

INSERT INTO genres (name, description, active)
SELECT 'Kỳ ảo', 'Thế giới phép thuật, siêu nhiên và giả tưởng.', TRUE FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM genres WHERE LOWER(name) = LOWER('Kỳ ảo'));

INSERT INTO genres (name, description, active)
SELECT 'Phiêu lưu', 'Hành trình khám phá những vùng đất và thử thách mới.', TRUE FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM genres WHERE LOWER(name) = LOWER('Phiêu lưu'));

INSERT INTO genres (name, description, active)
SELECT 'Học đường', 'Câu chuyện tuổi học trò, tình bạn và thanh xuân.', TRUE FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM genres WHERE LOWER(name) = LOWER('Học đường'));

INSERT INTO genres (name, description, active)
SELECT 'Đời thường', 'Những lát cắt nhẹ nhàng, gần gũi trong cuộc sống hàng ngày.', TRUE FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM genres WHERE LOWER(name) = LOWER('Đời thường'));

INSERT INTO genres (name, description, active)
SELECT 'Thể thao', 'Nhiệt huyết thi đấu, đồng đội và tinh thần vượt giới hạn.', TRUE FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM genres WHERE LOWER(name) = LOWER('Thể thao'));

INSERT INTO genres (name, description, active)
SELECT 'Hành động', 'Kịch tính cao, chiến đấu và rượt đuổi gay cấn.', TRUE FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM genres WHERE LOWER(name) = LOWER('Hành động'));

INSERT INTO genres (name, description, active)
SELECT 'Hài hước', 'Tình huống duyên dáng, giải trí và vui nhộn.', TRUE FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM genres WHERE LOWER(name) = LOWER('Hài hước'));

INSERT INTO genres (name, description, active)
SELECT 'Kinh dị', 'Không khí rùng rợn, tâm linh và hồi hộp.', TRUE FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM genres WHERE LOWER(name) = LOWER('Kinh dị'));

INSERT INTO genres (name, description, active)
SELECT 'Khoa học viễn tưởng', 'Công nghệ tương lai, du hành không gian và thời gian.', TRUE FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM genres WHERE LOWER(name) = LOWER('Khoa học viễn tưởng'));

INSERT INTO genres (name, description, active)
SELECT 'Lãng mạn', 'Tình cảm ngọt ngào, sâu lắng và cảm xúc.', TRUE FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM genres WHERE LOWER(name) = LOWER('Lãng mạn'));

INSERT INTO genres (name, description, active)
SELECT 'Lịch sử', 'Lấy cảm hứng từ bối cảnh, nhân vật và sự kiện lịch sử.', TRUE FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM genres WHERE LOWER(name) = LOWER('Lịch sử'));

