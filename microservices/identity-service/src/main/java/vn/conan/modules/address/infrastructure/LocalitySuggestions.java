package vn.conan.modules.address.infrastructure;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.LinkedHashSet;
import java.util.List;
import vn.conan.modules.identity.config.AppConfig;

@ApplicationScoped
public class LocalitySuggestions {
  private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build();
  private final Cache<String, List<String>> cache = Caffeine.newBuilder()
      .maximumSize(1000).expireAfterWrite(Duration.ofHours(12)).build();

  @Inject ObjectMapper json;
  @Inject AppConfig config;

  public List<String> find(String wardCode) {
    if (!config.address().suggestionsEnabled()) return List.of();
    List<String> names = cache.get(wardCode, this::fetch);
    return names == null ? List.of() : names;
  }

  private List<String> fetch(String wardCode) {
    try {
      String endpoint = config.address().localitiesUrl();
      var request = HttpRequest.newBuilder(URI.create(endpoint + "?ward_code=" + wardCode))
          .header("Accept", "application/json")
          .timeout(Duration.ofSeconds(3))
          .GET()
          .build();
      var response = http.send(request, HttpResponse.BodyHandlers.ofString());
      if (response.statusCode() != 200) return null;
      JsonNode rows = json.readTree(response.body());
      if (rows == null || !rows.isArray()) return null;
      var names = new LinkedHashSet<String>();
      for (JsonNode row : rows) {
        String name = row.path("name").asText("").strip();
        if (!name.isEmpty() && name.length() <= 80) names.add(name);
        if (names.size() == 500) break;
      }
      return List.copyOf(names);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      return null;
    } catch (IOException | IllegalArgumentException e) {
      return null;
    }
  }
}
