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
import java.util.Map;
import org.junit.jupiter.api.Test;
import vn.conan.common.observability.RequestCorrelationFilter;
import vn.conan.modules.assistant.application.AssistantService;
import vn.conan.modules.auth.application.AuthServiceImpl;

@QuarkusTest
class EnterprisePlatformTest {
  private final HttpClient client = HttpClient.newHttpClient();

  @TestHTTPResource
  URI root;

  @Inject ObjectMapper json;
  @Inject AssistantService assistant;
  @Inject AuthServiceImpl auth;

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

  @Test
  void adminsCanManageLiveAssistantSettingsWithoutExposingTheApiKey() throws Exception {
    String adminEmail = "ai-settings-admin@example.test";
    String staffEmail = "ai-settings-staff@example.test";
    String password = "AiSettingsPass@123";
    String apiKey = "test-ai-key-must-not-leak";
    auth.ensureAdmin(adminEmail, password, false);
    auth.ensureStaff(staffEmail, password, false);

    var adminLogin = callApi("POST", "/api/auth/login",
        Map.of("email", adminEmail, "password", password), null);
    assertEquals(200, adminLogin.statusCode());
    String adminCookie = extractCookie(adminLogin);

    var staffLogin = callApi("POST", "/api/auth/login",
        Map.of("email", staffEmail, "password", password), null);
    assertEquals(200, staffLogin.statusCode());
    String staffCookie = extractCookie(staffLogin);

    var current = callApi("GET", "/api/assistant/settings", null, adminCookie);
    assertEquals(200, current.statusCode());

    var update = callApi("PUT", "/api/assistant/settings", Map.of(
        "enabled", true,
        "llmApiUrl", "https://llm.example.test/v1",
        "llmApiKey", apiKey,
        "llmModel", "test-model",
        "temperature", 0.4,
        "maxTokens", 256,
        "systemNote", "Test administrator note"), adminCookie);
    assertEquals(200, update.statusCode());
    var updatedSettings = json.readTree(update.body());
    assertTrue(updatedSettings.path("hasApiKey").asBoolean());
    assertFalse(updatedSettings.has("llmApiKey"));
    assertFalse(update.body().contains(apiKey));

    assertEquals(403, callApi("GET", "/api/assistant/settings", null, staffCookie).statusCode());

    var disabled = callApi("PUT", "/api/assistant/settings", Map.of(
        "enabled", false,
        "llmApiUrl", "https://llm.example.test/v1",
        "llmApiKey", "",
        "llmModel", "test-model",
        "temperature", 0.4,
        "maxTokens", 256,
        "systemNote", "Test administrator note"), adminCookie);
    assertEquals(200, disabled.statusCode());
    assertTrue(json.readTree(disabled.body()).path("hasApiKey").asBoolean());
    try {
      var answer = assistant.ask("ai-settings-test", "Xin chào");
      assertEquals("disabled", answer.mode());
      assertEquals(
          "Trợ lý AI hiện đang tạm bảo trì. Bạn vui lòng sử dụng thanh tìm kiếm hoặc liên hệ nhà sách nhé.",
          answer.answer());
    } finally {
      var restored = callApi("PUT", "/api/assistant/settings", Map.of(
          "enabled", true,
          "llmApiUrl", "https://llm.example.test/v1",
          "llmApiKey", "",
          "llmModel", "test-model",
          "temperature", 0.4,
          "maxTokens", 256,
          "systemNote", "Test administrator note"), adminCookie);
      assertEquals(200, restored.statusCode());
      assertTrue(json.readTree(restored.body()).path("enabled").asBoolean());
    }
  }

  @Test
  void enforcesThreeTierRbacAndAdminUserManagementLifecycle() throws Exception {
    String adminEmail = "rbac-admin@example.test";
    String staffEmail = "rbac-staff@example.test";
    auth.ensureAdmin(adminEmail, "AdminPass@123", false);

    var adminLogin = callApi("POST", "/api/auth/login",
        Map.of("email", adminEmail, "password", "AdminPass@123"), null);
    assertEquals(200, adminLogin.statusCode());
    String adminId = json.readTree(adminLogin.body()).path("id").asText();
    String adminCookie = extractCookie(adminLogin);

    var selfDeactivate = callApi("PATCH", "/api/admin/users/" + adminId,
        Map.of("active", false), adminCookie);
    assertEquals(409, selfDeactivate.statusCode());

    var selfDemote = callApi("PATCH", "/api/admin/users/" + adminId,
        Map.of("role", "staff"), adminCookie);
    assertEquals(409, selfDemote.statusCode());

    var createdStaff = callApi("POST", "/api/admin/users", Map.of(
        "email", staffEmail,
        "displayName", "Nhân viên RBAC",
        "password", "StaffPass@123",
        "role", "staff"), adminCookie);
    assertEquals(201, createdStaff.statusCode());
    var staffJson = json.readTree(createdStaff.body());
    String staffId = staffJson.path("id").asText();
    assertFalse(staffId.isBlank());
    assertEquals(staffEmail, staffJson.path("email").asText());
    assertEquals("staff", staffJson.path("role").asText());
    assertTrue(staffJson.path("active").asBoolean());
    assertFalse(staffJson.has("passwordHash"));

    var duplicate = callApi("POST", "/api/admin/users", Map.of(
        "email", staffEmail,
        "displayName", "Trùng email",
        "password", "StaffPass@123",
        "role", "staff"), adminCookie);
    assertEquals(409, duplicate.statusCode());

    var listed = callApi("GET", "/api/admin/users", null, adminCookie);
    assertEquals(200, listed.statusCode());
    var usersArray = json.readTree(listed.body());
    assertTrue(usersArray.isArray());
    boolean foundStaff = false;
    for (var entry : usersArray) {
      if (staffId.equals(entry.path("id").asText())) {
        foundStaff = true;
        assertEquals("staff", entry.path("role").asText());
      }
    }
    assertTrue(foundStaff);

    var staffLogin = callApi("POST", "/api/auth/login",
        Map.of("email", staffEmail, "password", "StaffPass@123"), null);
    assertEquals(200, staffLogin.statusCode());
    String staffCookie = extractCookie(staffLogin);

    assertEquals(200, callApi("GET", "/api/orders/admin", null, staffCookie).statusCode());
    assertEquals(403, callApi("GET", "/api/admin/users", null, staffCookie).statusCode());

    var reset = callApi("POST", "/api/admin/users/" + staffId + "/reset-password",
        Map.of("newPassword", "NewStaffPass@456"), adminCookie);
    assertEquals(200, reset.statusCode());

    assertEquals(401, callApi("GET", "/api/orders/admin", null, staffCookie).statusCode());

    var staffRelogin = callApi("POST", "/api/auth/login",
        Map.of("email", staffEmail, "password", "NewStaffPass@456"), null);
    assertEquals(200, staffRelogin.statusCode());
    String newStaffCookie = extractCookie(staffRelogin);
    assertEquals(200, callApi("GET", "/api/orders/admin", null, newStaffCookie).statusCode());

    var deactivated = callApi("PATCH", "/api/admin/users/" + staffId,
        Map.of("active", false), adminCookie);
    assertEquals(200, deactivated.statusCode());
    assertFalse(json.readTree(deactivated.body()).path("active").asBoolean());
    assertEquals(401, callApi("GET", "/api/orders/admin", null, newStaffCookie).statusCode());
  }

  private HttpResponse<String> callApi(String method, String path, Object body, String cookie)
      throws Exception {
    var request = HttpRequest.newBuilder(root.resolve(path));
    if (!"GET".equals(method)) {
      request.header("X-Conan-Request", "1");
    }
    if (cookie != null) {
      request.header("Cookie", cookie);
    }
    var payload = HttpRequest.BodyPublishers.noBody();
    if (body != null) {
      request.header("Content-Type", "application/json");
      payload = HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body));
    }
    return client.send(request.method(method, payload).build(), HttpResponse.BodyHandlers.ofString());
  }

  private static String extractCookie(HttpResponse<String> response) {
    String header = response.headers().firstValue("Set-Cookie").orElseThrow();
    return header.split(";", 2)[0];
  }
}
