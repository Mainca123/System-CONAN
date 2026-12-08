package vn.conan.modules.assistant.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity
@Table(name = "ai_settings")
public class AiSettingsEntity {
  public static final int SINGLETON_ID = 1;

  @Id
  private Integer id;

  @Column(nullable = false)
  private boolean enabled = true;

  @Column(name = "llm_api_url", nullable = false, length = 500)
  private String llmApiUrl = "";

  @Column(name = "llm_api_key", nullable = false, length = 500)
  private String llmApiKey = "";

  @Column(name = "llm_model", nullable = false, length = 120)
  private String llmModel = "";

  @Column(nullable = false)
  private double temperature = 0.2;

  @Column(name = "max_tokens", nullable = false)
  private int maxTokens = 500;

  @Column(name = "system_note", nullable = false, length = 2000)
  private String systemNote = "";

  @Column(name = "updated_at", nullable = false)
  private LocalDateTime updatedAt;

  public Integer getId() {
    return id;
  }

  public void setId(Integer id) {
    this.id = id;
  }

  public boolean isEnabled() {
    return enabled;
  }

  public void setEnabled(boolean enabled) {
    this.enabled = enabled;
  }

  public String getLlmApiUrl() {
    return llmApiUrl;
  }

  public void setLlmApiUrl(String llmApiUrl) {
    this.llmApiUrl = llmApiUrl;
  }

  public String getLlmApiKey() {
    return llmApiKey;
  }

  public void setLlmApiKey(String llmApiKey) {
    this.llmApiKey = llmApiKey;
  }

  public String getLlmModel() {
    return llmModel;
  }

  public void setLlmModel(String llmModel) {
    this.llmModel = llmModel;
  }

  public double getTemperature() {
    return temperature;
  }

  public void setTemperature(double temperature) {
    this.temperature = temperature;
  }

  public int getMaxTokens() {
    return maxTokens;
  }

  public void setMaxTokens(int maxTokens) {
    this.maxTokens = maxTokens;
  }

  public String getSystemNote() {
    return systemNote;
  }

  public void setSystemNote(String systemNote) {
    this.systemNote = systemNote;
  }

  public LocalDateTime getUpdatedAt() {
    return updatedAt;
  }

  public void setUpdatedAt(LocalDateTime updatedAt) {
    this.updatedAt = updatedAt;
  }
}
