CREATE TABLE ai_chat_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  conversation_key VARCHAR(120) NOT NULL,
  role VARCHAR(20) NOT NULL,
  content TEXT NOT NULL,
  response_json LONGTEXT NULL,
  confidence_score DOUBLE NOT NULL DEFAULT 1.0,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
);

CREATE INDEX ai_chat_history_conv_idx ON ai_chat_history(conversation_key, created_at);
