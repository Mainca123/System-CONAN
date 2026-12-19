package vn.conan.modules.assistant.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "ai_chat_history")
public class AiChatHistoryEntity {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Integer id;

  @Column(name = "conversation_key", nullable = false, length = 120)
  private String conversationKey;

  @Column(nullable = false, length = 20)
  private String role;

  @Column(nullable = false, columnDefinition = "TEXT")
  private String content;

  @Column(name = "response_json", columnDefinition = "LONGTEXT")
  private String responseJson;

  @Column(name = "confidence_score", nullable = false)
  private double confidenceScore = 1.0;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  public AiChatHistoryEntity() {}

  public AiChatHistoryEntity(
      String conversationKey,
      String role,
      String content,
      String responseJson,
      double confidenceScore,
      Instant createdAt) {
    this.conversationKey = conversationKey;
    this.role = role;
    this.content = content;
    this.responseJson = responseJson;
    this.confidenceScore = confidenceScore;
    this.createdAt = createdAt;
  }

  public Integer getId() {
    return id;
  }

  public String getConversationKey() {
    return conversationKey;
  }

  public String getRole() {
    return role;
  }

  public String getContent() {
    return content;
  }

  public String getResponseJson() {
    return responseJson;
  }

  public double getConfidenceScore() {
    return confidenceScore;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }
}
