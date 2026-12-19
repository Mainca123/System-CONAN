package vn.conan.modules.assistant.infrastructure;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.jboss.logging.Logger;
import vn.conan.common.config.AppConfig;
import vn.conan.modules.assistant.api.QuestionRequest;
import vn.conan.modules.assistant.application.ProductSyncPort;
import vn.conan.modules.assistant.application.RagEnginePort;
import vn.conan.modules.catalog.api.BookDetailResponse;

/**
 * HTTP REST Adapter for external FastAPI RAG microservice (/api/chat, /api/sync-product).
 * Inactive when conan.assistant.rag-api-url is blank so built-in Ollama + KnowledgeSearch runs cleanly.
 */
@ApplicationScoped
public class ExternalRagRestAdapter implements RagEnginePort, ProductSyncPort {
  private static final Logger LOG = Logger.getLogger(ExternalRagRestAdapter.class);
  private static final HttpClient HTTP = HttpClient.newBuilder()
      .connectTimeout(Duration.ofSeconds(3))
      .build();

  private final AppConfig config;
  private final ObjectMapper json;

  @Inject
  public ExternalRagRestAdapter(AppConfig config, ObjectMapper json) {
    this.config = config;
    this.json = json;
  }

  @Override
  public boolean isEnabled() {
    return baseUrl().isPresent();
  }

  @Override
  public Optional<RagReply> chat(String conversationKey, String question, List<QuestionRequest.ChatTurn> history) {
    Optional<String> base = baseUrl();
    if (base.isEmpty()) return Optional.empty();
    try {
      String body = json.writeValueAsString(Map.of(
          "conversationKey", conversationKey,
          "question", question,
          "history", history == null ? List.of() : history));
      HttpRequest req = HttpRequest.newBuilder(URI.create(base.get() + "/api/chat"))
          .timeout(Duration.ofSeconds(45))
          .header("Content-Type", "application/json")
          .POST(HttpRequest.BodyPublishers.ofString(body))
          .build();
      HttpResponse<String> res = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
      if (res.statusCode() < 200 || res.statusCode() >= 300) {
        LOG.warnf("External RAG /api/chat returned status %d", res.statusCode());
        return Optional.empty();
      }
      JsonNode node = json.readTree(res.body());
      String answer = node.path("answer").asText("").strip();
      if (answer.isEmpty()) return Optional.empty();

      List<String> sources = new ArrayList<>();
      for (JsonNode s : node.path("sources")) {
        if (s.isTextual() && !s.asText().isBlank()) sources.add(s.asText());
      }
      List<RecommendedItem> recs = new ArrayList<>();
      for (JsonNode r : node.path("recommendedProducts")) {
        int bookId = r.path("bookId").asInt(-1);
        if (bookId > 0) {
          recs.add(new RecommendedItem(
              bookId,
              r.hasNonNull("variantId") ? r.get("variantId").asInt() : null,
              r.hasNonNull("price") ? r.get("price").asInt() : null,
              r.hasNonNull("availableStock") ? r.get("availableStock").asInt() : null));
        }
      }
      double confidence = node.path("confidenceScore").asDouble(0.8);
      return Optional.of(new RagReply(answer, List.copyOf(sources), List.copyOf(recs), confidence));
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      return Optional.empty();
    } catch (IOException e) {
      LOG.debugf("External RAG /api/chat unavailable: %s", e.getMessage());
      return Optional.empty();
    }
  }

  @Override
  public void syncBook(BookDetailResponse book) {
    Optional<String> base = baseUrl();
    if (base.isEmpty() || book == null) return;
    try {
      String body = json.writeValueAsString(book);
      HttpRequest req = HttpRequest.newBuilder(URI.create(base.get() + "/api/sync-product"))
          .timeout(Duration.ofSeconds(120))
          .header("Content-Type", "application/json")
          .POST(HttpRequest.BodyPublishers.ofString(body))
          .build();
      HTTP.send(req, HttpResponse.BodyHandlers.discarding());
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    } catch (IOException e) {
      LOG.debugf("External RAG /api/sync-product failed for book %d: %s", book.id(), e.getMessage());
    }
  }

  @Override
  public void removeBook(int bookId) {
    Optional<String> base = baseUrl();
    if (base.isEmpty()) return;
    try {
      HttpRequest req = HttpRequest.newBuilder(URI.create(base.get() + "/api/sync-product/" + bookId))
          .timeout(Duration.ofSeconds(30))
          .DELETE()
          .build();
      HTTP.send(req, HttpResponse.BodyHandlers.discarding());
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    } catch (IOException e) {
      LOG.debugf("External RAG DELETE /api/sync-product/%d failed: %s", bookId, e.getMessage());
    }
  }

  private Optional<String> baseUrl() {
    return config.assistant().ragApiUrl()
        .map(String::strip)
        .filter(s -> !s.isBlank())
        .map(s -> s.endsWith("/") ? s.substring(0, s.length() - 1) : s);
  }
}
