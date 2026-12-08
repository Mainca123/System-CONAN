package vn.conan;

import static org.junit.jupiter.api.Assertions.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import io.quarkus.test.common.http.TestHTTPResource;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import vn.conan.common.observability.RequestCorrelationFilter;
import vn.conan.modules.assistant.application.AssistantService;

@QuarkusTest
class EnterprisePlatformTest {
  private final HttpClient client = HttpClient.newHttpClient();

  @TestHTTPResource
  URI root;

  @Inject ObjectMapper json;
  @Inject AssistantService assistant;

  @Test
  void propagatesAndGeneratesRequestCorrelationHeader() throws Exception {
    var generated = client.send(
        HttpRequest.newBuilder(root.resolve("/api/catalog")).GET().build(),
        HttpResponse.BodyHandlers.ofString());
    assertEquals(200, generated.statusCode());
    assertTrue(generated.headers().firstValue(RequestCorrelationFilter.HEADER).isPresent());

    String customId = "req-enterprise-check-1234";
    var echoed = client.send(
        HttpRequest.newBuilder(root.resolve("/api/catalog"))
            .header(RequestCorrelationFilter.HEADER, customId)
            .GET().build(),
        HttpResponse.BodyHandlers.ofString());
    assertEquals(200, echoed.statusCode());
    assertEquals(customId, echoed.headers().firstValue(RequestCorrelationFilter.HEADER).orElse(""));
  }

  @Test
  void returnsStructuredValidationErrorWithRequestId() throws Exception {
    var response = client.send(
        HttpRequest.newBuilder(root.resolve("/api/assistant/ask"))
            .header("X-Conan-Request", "1")
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString("{\"question\":\"\"}"))
            .build(),
        HttpResponse.BodyHandlers.ofString());
    assertEquals(400, response.statusCode());
    var body = json.readTree(response.body());
    assertEquals("VALIDATION_ERROR", body.path("code").asText());
    assertFalse(body.path("message").asText().isBlank());
    assertFalse(body.path("requestId").asText().isBlank());
    assertTrue(body.path("errors").isArray() && body.path("errors").size() >= 1);
  }

  @Test
  void exposesReadinessHealthAndPrometheusMetrics() throws Exception {
    var health = client.send(
        HttpRequest.newBuilder(root.resolve("/q/health/ready")).GET().build(),
        HttpResponse.BodyHandlers.ofString());
    assertEquals(200, health.statusCode());
    assertTrue(health.body().contains("vietnam-address-directory"));

    var metrics = client.send(
        HttpRequest.newBuilder(root.resolve("/q/metrics")).GET().build(),
        HttpResponse.BodyHandlers.ofString());
    assertEquals(200, metrics.statusCode());
    assertTrue(metrics.body().contains("jvm_memory_used_bytes"));
  }

  @Test
  void assistantGreetsClarifiesStaysInDomainAndReturnsVerifiedUiActions() {
    var greeting = assistant.ask("test-smart-ai", "Xin chào");
    assertEquals("greeting", greeting.mode());
    assertTrue(greeting.actions().isEmpty());

    var typoRecommend = assistant.ask("test-smart-ai", "có những chuyện nào nổi");
    assertEquals("clarify", typoRecommend.mode());
    assertTrue(typoRecommend.answer().contains("Thư viện"));

    var offTopic = assistant.ask("test-smart-ai", "Thời tiết Hà Nội ngày mai thế nào?");
    assertEquals("off_topic", offTopic.mode());
    assertTrue(offTopic.actions().isEmpty());

    var unclearCart = assistant.ask("test-smart-ai", "Thêm vào giỏ hàng giúp mình");
    assertEquals("clarify", unclearCart.mode());
    assertTrue(unclearCart.actions().isEmpty());

    var search = assistant.ask("test-smart-ai", "Tìm truyện Thư viện");
    assertEquals("action", search.mode());
    assertEquals("SEARCH", search.actions().get(0).type());
    assertEquals("Thư viện", search.actions().get(0).query());

    var openBook = assistant.ask("test-smart-ai", "Mở bộ Thư viện lúc không giờ");
    assertEquals("action", openBook.mode());
    assertEquals("OPEN_BOOK", openBook.actions().get(0).type());
    assertEquals(1, openBook.actions().get(0).bookId());

    var addToCart = assistant.ask("test-smart-ai", "Thêm 2 cuốn Thư viện lúc không giờ tập 1 vào giỏ");
    assertEquals("action", addToCart.mode());
    var addAction = addToCart.actions().get(0);
    assertEquals("ADD_TO_CART", addAction.type());
    assertEquals(1, addAction.bookId());
    assertEquals(1, addAction.volume());
    assertEquals(2, addAction.quantity());
    assertTrue(addAction.price() > 0 && addAction.available() > 0);
  }
}
