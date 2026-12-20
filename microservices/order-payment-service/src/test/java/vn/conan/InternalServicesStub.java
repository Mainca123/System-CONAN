package vn.conan;

import com.fasterxml.jackson.databind.*;
import com.sun.net.httpserver.*;
import io.quarkus.test.common.QuarkusTestResourceLifecycleManager;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.util.*;
import java.util.concurrent.CopyOnWriteArrayList;

public class InternalServicesStub implements QuarkusTestResourceLifecycleManager {
  private final ObjectMapper json = new ObjectMapper();
  private final List<String> calls = new CopyOnWriteArrayList<>();
  private final Set<String> failingReleases = java.util.concurrent.ConcurrentHashMap.newKeySet();
  private HttpServer server;

  @Override
  public Map<String,String> start() {
    try {
      server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
      server.createContext("/", this::handle);
      server.start();
      String url = "http://127.0.0.1:" + server.getAddress().getPort();
      return Map.of("quarkus.rest-client.identity.url", url, "quarkus.rest-client.catalog.url", url);
    } catch (IOException e) { throw new IllegalStateException(e); }
  }

  private void handle(HttpExchange exchange) throws IOException {
    try (exchange) {
      String path = exchange.getRequestURI().getPath();
      if (path.startsWith("/unavailable/")) {
        String id = path.substring("/unavailable/".length());
        if (exchange.getRequestMethod().equals("DELETE")) failingReleases.remove(id);
        else failingReleases.add(id);
        reply(exchange, 200, Map.of()); return;
      }
      if (path.equals("/calls")) { reply(exchange, 200, calls); return; }
      if (!"conan-internal-dev-secret".equals(exchange.getRequestHeaders().getFirst("X-Internal-Auth"))) {
        reply(exchange, 403, Map.of()); return;
      }
      JsonNode body = json.readTree(exchange.getRequestBody());
      calls.add(path + ":" + body.path("orderId").asText());
      if (path.equals("/internal/catalog/release") && failingReleases.contains(body.path("orderId").asText())) {
        reply(exchange, 503, Map.of()); return;
      }
      if (path.equals("/internal/address/validate")) {
        if (!body.path("wardCode").asText().equals("00004") || body.path("addressDetail").asText().isBlank()) {
          reply(exchange, 400, Map.of("message","Invalid address","code","INVALID_ADDRESS")); return;
        }
        reply(exchange, 200, Map.of("formattedAddress", "12 Hoa Binh, Ha Noi")); return;
      }
      if (!path.startsWith("/internal/catalog/") || body.path("items").size() != 1 ||
          body.path("items").get(0).path("skuId").asInt() != 7) {
        reply(exchange, 400, Map.of("message","Invalid items","code","INVALID_ITEMS")); return;
      }
      var quote = Map.ofEntries(Map.entry("skuId",7), Map.entry("bookId",3), Map.entry("title","Mystery"),
          Map.entry("genre","Manga"), Map.entry("format","Paperback"), Map.entry("listPrice",50000),
          Map.entry("effectivePrice",40000), Map.entry("regularPrice",45000), Map.entry("volume",1),
          Map.entry("discountAmount",10000), Map.entry("promotionCampaignId",1), Map.entry("stock",20),
          Map.entry("available",18), Map.entry("reserved",2));
      switch (path) {
        case "/internal/catalog/quote" -> reply(exchange, 200, Map.of("items", List.of(quote)));
        case "/internal/catalog/reserve" -> reply(exchange, 200, Map.of("reserved",true,"items",List.of(quote)));
        case "/internal/catalog/commit", "/internal/catalog/release", "/internal/catalog/restock" ->
            reply(exchange, 200, Map.of("ok",true));
        default -> reply(exchange, 404, Map.of());
      }
    }
  }

  private void reply(HttpExchange ex, int status, Object body) throws IOException {
    byte[] data = json.writeValueAsBytes(body);
    ex.getResponseHeaders().set("Content-Type", "application/json");
    ex.sendResponseHeaders(status, data.length);
    ex.getResponseBody().write(data);
  }

  @Override public void stop() { if (server != null) server.stop(0); }
}
