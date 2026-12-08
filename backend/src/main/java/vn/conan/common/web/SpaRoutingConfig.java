package vn.conan.common.web;

import io.vertx.ext.web.Router;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;

@ApplicationScoped
public class SpaRoutingConfig {
  private static final boolean HAS_BUNDLED_FRONTEND =
      SpaRoutingConfig.class.getResource("/META-INF/resources/index.html") != null;

  void register(@Observes Router router) {
    // Security headers previously added by Nginx gateway, applied on every response.
    router.route().order(-100).handler(ctx -> {
      ctx.response()
          .putHeader("X-Content-Type-Options", "nosniff")
          .putHeader("X-Frame-Options", "SAMEORIGIN")
          .putHeader("Referrer-Policy", "strict-origin-when-cross-origin");
      ctx.next();
    });

    if (!HAS_BUNDLED_FRONTEND) return;

    // Fallback client-side React SPA routes (e.g. /truyen/1, /gio-hang, /don-hang) to /index.html.
    router.get("/*").order(10000).handler(ctx -> {
      String path = ctx.normalizedPath();
      if (path == null
          || path.equals("/")
          || path.equals("/api") || path.startsWith("/api/")
          || path.equals("/q") || path.startsWith("/q/")
          || hasFileExtension(path)) {
        ctx.next();
        return;
      }
      ctx.reroute("/index.html");
    });
  }

  private static boolean hasFileExtension(String path) {
    int lastSlash = path.lastIndexOf('/');
    int lastDot = path.lastIndexOf('.');
    return lastDot > lastSlash;
  }
}
