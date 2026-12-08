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

@ApplicationScoped
public class LanguageModelClient {
  private static final Logger LOG = Logger.getLogger(LanguageModelClient.class);
  private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

  @Inject ObjectMapper json;
  @Inject AppConfig config;

  public String generate(
      String systemPrompt,
      List<QuestionRequest.ChatTurn> history,
      String question,
      String llmApiUrl,
      String llmApiKey,
      String llmModel,
      double temperature,
      int maxTokens)
      throws IOException, InterruptedException {
    var messages = new ArrayList<Map<String, String>>();
    messages.add(Map.of("role", "system", "content", systemPrompt));
    if (history != null) {
      int start = Math.max(0, history.size() - 8);
      for (int i = start; i < history.size(); i++) {
        var turn = history.get(i);
        if (turn == null || turn.content() == null || turn.content().isBlank()) continue;
        String role = "assistant".equalsIgnoreCase(turn.role()) ? "assistant" : "user";
        messages.add(Map.of("role", role, "content", turn.content().strip()));
      }
    }
    messages.add(Map.of("role", "user", "content", question));

    var settings = config.assistant();
    String external = firstNonBlank(llmApiUrl, settings.llmApiUrl().orElse(""));
    String apiKey = firstNonBlank(llmApiKey, settings.llmApiKey().orElse(""));
    String model = firstNonBlank(llmModel, settings.llmModel());
    if (!external.isEmpty()) {
      var response = post(external.replaceAll("/+$", "") + "/chat/completions", Map.of(
          "model", model,
          "messages", messages,
          "temperature", temperature,
          "max_tokens", maxTokens,
          "stream", false),
          apiKey.isBlank() ? Optional.empty() : Optional.of(apiKey));
      return response.path("choices").path(0).path("message").path("content").asText("").trim();
    }
    var response = post(settings.ollamaUrl().replaceAll("/+$", "") + "/api/chat", Map.of(
        "model", settings.ollamaModel(),
        "messages", messages,
        "stream", false,
      "options", Map.of("temperature", temperature, "num_predict", maxTokens)), Optional.empty());
    return response.path("message").path("content").asText("").trim();
  }

  private static String firstNonBlank(String value, String fallback) {
    return value == null || value.isBlank() ? fallback.strip() : value.strip();
  }

  private JsonNode post(String url, Object payload, Optional<String> token)
      throws IOException, InterruptedException {
    var request = HttpRequest.newBuilder(URI.create(url))
        .header("Content-Type", "application/json")
        .timeout(Duration.ofSeconds(65))
        .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(payload)));
    token.ifPresent(key -> request.header("Authorization", "Bearer " + key));
    var response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
    if (response.statusCode() != 200) {
      LOG.warnf("Language model returned HTTP %d from %s", response.statusCode(), url);
      throw new IOException("Language model returned HTTP " + response.statusCode());
    }
    JsonNode result = json.readTree(response.body());
    if (result == null || !result.isObject()) {
      throw new IOException("Language model returned an invalid JSON response");
    }
    return result;
  }
}
