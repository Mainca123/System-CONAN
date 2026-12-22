package vn.conan;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.specification.RequestSpecification;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.junit.jupiter.api.Test;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;

@QuarkusTest
class IdentityContractTest {
  private static final String SECRET = "conan-internal-dev-secret";

  private RequestSpecification json() {
    return given().contentType("application/json").header("X-Conan-Request", "1");
  }

  @Test
  void exposesOperationalEndpoints() {
    given().get("/q/health").then().statusCode(200).body("status", equalTo("UP"));
    given().get("/q/metrics").then().statusCode(200).body(containsString("jvm_"));
    given().get("/q/swagger-ui/").then().statusCode(200).body(containsString("SwaggerUIBundle"));
  }

  @Test
  void tracesErrorsAndOnlyCachesPublicDirectories() {
    for (String path : new String[]{"/api/addresses/provinces", "/api/addresses/provinces/01/wards"}) {
      given().get(path).then().statusCode(200).header("Cache-Control", "public, max-age=3600")
          .header("X-Request-Id", not(emptyOrNullString()));
    }
    String id = "request-identity-1";
    given().header("X-Request-Id", id).contentType("application/json").body("{}")
        .post("/api/auth/login").then().statusCode(403).header("Cache-Control", "no-store")
        .header("X-Request-Id", id).body("requestId", equalTo(id)).body("code", equalTo("CSRF_REJECTED"))
        .body("message", not(emptyOrNullString())).body("timestamp", matchesPattern("\\d{4}-.*T.*Z"));
    given().header("X-Request-Id", "unsafe value").get("/api/auth/missing").then().statusCode(404)
        .header("X-Request-Id", matchesPattern("[0-9a-f-]{36}")).header("Cache-Control", "no-store");
  }

  @Test
  void authenticatesAndIntrospectsCookieSessions() {
    var credentials = Map.of("email", "reader@example.test", "password", "Conan-test-123!");
    String name = "Bạn đọc";
    json().body(Map.of("email", credentials.get("email"), "password", credentials.get("password"),
        "displayName", name)).post("/api/auth/register").then().statusCode(201).body("role", equalTo("customer"));
    String cookie = json().body(credentials).post("/api/auth/login").then().statusCode(200)
        .header("Cache-Control", "no-store")
        .extract().cookie("conan_session");
    given().cookie("conan_session", cookie).get("/api/auth/me").then().statusCode(200)
        .body("email", equalTo(credentials.get("email")));
    given().header("X-Internal-Auth", SECRET).cookie("conan_session", cookie).get("/internal/auth/introspect")
        .then().statusCode(200).header("X-Internal-Auth", SECRET).header("X-User-Email", credentials.get("email"))
        .header("X-User-Role", "customer").header("X-User-Name", URLEncoder.encode(name, StandardCharsets.UTF_8));
    given().header("X-Internal-Auth", SECRET).cookie("conan_session", "expired").get("/internal/auth/introspect")
        .then().statusCode(200).header("X-Internal-Auth", SECRET).header("X-User-Id", nullValue());
    given().get("/internal/auth/introspect").then().statusCode(403).header("X-Internal-Auth", nullValue());
  }

  @Test
  void validatesAnAddressAgainstTheLocalDirectory() {
    var request = Map.of("provinceCode", "01", "wardCode", "00004", "locality", "Khu A", "addressDetail", "12 Hoà Bình");
    given().contentType("application/json").header("X-Internal-Auth", SECRET).body(request)
        .post("/internal/address/validate").then().statusCode(200).body("formattedAddress", containsString("12 Hoà Bình, Khu A, Phường Ba Đình"));
    given().contentType("application/json").header("X-Internal-Auth", SECRET).body(Map.of("provinceCode","00"))
        .post("/internal/address/validate").then().statusCode(400);
  }
}
