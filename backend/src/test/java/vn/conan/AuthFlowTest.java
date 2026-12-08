package vn.conan;

import static org.junit.jupiter.api.Assertions.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.common.http.TestHTTPResource;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.util.Map;
import org.junit.jupiter.api.Test;
import vn.conan.modules.auth.infrastructure.UserSessionRepository;
import vn.conan.common.security.SessionToken;
import vn.conan.modules.auth.application.AuthServiceImpl;

@QuarkusTest
class AuthFlowTest {
  private static final String PASSWORD = "Conan-test-123!";
  private final HttpClient client = HttpClient.newHttpClient();

  @TestHTTPResource
  URI root;

  @Inject ObjectMapper json;
  @Inject AuthServiceImpl accounts;
  @Inject UserSessionRepository sessions;

  @Test
  void signsInWithARevocableCookieAndPreservesAuthorization() throws Exception {
    String email = "buyer@example.test";
    var credentials = Map.of("email", email, "password", PASSWORD);
    var register = Map.of("email", email, "password", PASSWORD, "displayName", "Bạn đọc", "role", "admin");
    assertEquals(401, call("GET", "auth/me", null, null, null).statusCode());
    assertEquals(403, call("POST", "auth/register", register, null, "cross-site").statusCode());
    var created = call("POST", "auth/register", register, null, null);
    assertEquals(201, created.statusCode());
    var user = json.readTree(created.body());
    assertEquals("customer", user.path("role").asText());
    assertFalse(user.has("passwordHash"));
    String firstCookie = cookie(created);
    assertEquals(user, json.readTree(call("GET", "auth/me", null, firstCookie, null).body()));
    assertEquals(200, call("GET", "accounts/me", null, firstCookie, null).statusCode());
    assertEquals(403, call("GET", "orders/admin", null, firstCookie, null).statusCode());
    assertEquals(409, call("POST", "auth/register",
        Map.of("email", " BUYER@example.test ", "password", PASSWORD, "displayName", "Trùng"),
        null, null).statusCode());
    assertEquals(401, call("POST", "auth/login",
        Map.of("email", email, "password", "Incorrect-password"), null, null).statusCode());

    var login = call("POST", "auth/login", credentials, firstCookie, null);
    assertEquals(200, login.statusCode());
    String replacement = cookie(login);
    assertNotEquals(firstCookie, replacement);
    assertEquals(401, call("GET", "auth/me", null, firstCookie, null).statusCode());
    var logout = call("POST", "auth/logout", null, replacement, null);
    assertEquals(204, logout.statusCode());
    assertTrue(logout.headers().firstValue("Set-Cookie").orElseThrow().contains("Max-Age=0"));
    assertEquals(401, call("GET", "orders", null, replacement, null).statusCode());
    assertEquals(200, call("GET", "catalog", null, replacement, null).statusCode());
  }

  @Test
  void bootstrappedAdminCanManageOrdersAndExpiredSessionsAreRejected() throws Exception {
    String email = "admin@example.test";
    accounts.ensureAdmin(email, PASSWORD);
    var login = call("POST", "auth/login", Map.of("email", email, "password", PASSWORD), null, null);
    assertEquals(200, login.statusCode());
    String cookie = cookie(login);
    assertEquals(200, call("GET", "orders/admin", null, cookie, null).statusCode());

    String token = cookie.substring(cookie.indexOf('=') + 1);
    QuarkusTransaction.requiringNew().run(() ->
        sessions.update("expiresAt = ?1 where tokenHash = ?2", Instant.now().minusSeconds(60),
            SessionToken.hash(token)));
    assertEquals(401, call("GET", "auth/me", null, cookie, null).statusCode());
  }

  private HttpResponse<String> call(String method, String path, Object body, String cookie, String site)
      throws Exception {
    var request = HttpRequest.newBuilder(root.resolve("/api/" + path));
    if (!"GET".equals(method)) request.header("X-Conan-Request", "1");
    if (site != null) request.header("Sec-Fetch-Site", site);
    if (cookie != null) request.header("Cookie", cookie);
    var content = HttpRequest.BodyPublishers.noBody();
    if (body != null) {
      request.header("Content-Type", "application/json");
      content = HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body));
    }
    return client.send(request.method(method, content).build(), HttpResponse.BodyHandlers.ofString());
  }

  private static String cookie(HttpResponse<String> response) {
    String header = response.headers().firstValue("Set-Cookie").orElseThrow();
    assertTrue(header.contains("HttpOnly"));
    assertTrue(header.contains("SameSite=Lax"));
    return header.split(";", 2)[0];
  }
}
