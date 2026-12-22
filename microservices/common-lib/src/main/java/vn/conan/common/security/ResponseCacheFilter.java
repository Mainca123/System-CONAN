package vn.conan.common.security;

import io.quarkus.vertx.web.RouteFilter;
import io.vertx.core.http.HttpMethod;
import io.vertx.ext.web.RoutingContext;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.regex.Pattern;

@ApplicationScoped
public class ResponseCacheFilter {
  private static final Pattern DIRECTORY = Pattern.compile("/api/addresses/provinces(?:/[^/]+/wards)?/?");
  private static final Pattern SENSITIVE = Pattern.compile("/api/(?:auth|payments)(?:/.*)?");

  @RouteFilter(900)
  void apply(RoutingContext context) {
    String path = context.normalizedPath();
    if (SENSITIVE.matcher(path).matches()) {
      context.addHeadersEndHandler(ignored -> context.response().putHeader("Cache-Control", "no-store"));
    } else if (HttpMethod.GET.equals(context.request().method()) && DIRECTORY.matcher(path).matches()) {
      context.addHeadersEndHandler(ignored -> {
        if (context.response().getStatusCode() == 200) {
          context.response().putHeader("Cache-Control", "public, max-age=3600");
        }
      });
    }
    context.next();
  }
}
