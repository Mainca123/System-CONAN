package vn.conan.common.web;

import io.vertx.ext.web.Router;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;

@ApplicationScoped
public class SpaRoutingConfig {
  private static final boolean HAS_BUNDLED_FRONTEND =
      SpaRoutingConfig.class.getResource("/META-INF/resources/index.html") != null;

  void register(@Observes Router router) {
    // Security headers + static asset Cache-Control for fast repeat loads.
    router.route().order(-100).handler(ctx -> {
      String path = ctx.normalizedPath();
      var res = ctx.response()
          .putHeader("X-Content-Type-Options", "nosniff")
          .putHeader("X-Frame-Options", "SAMEORIGIN")
          .putHeader("Referrer-Policy", "strict-origin-when-cross-origin");
      if (path != null) {
        if (path.startsWith("/assets/")) {
          res.putHeader("Cache-Control", "public, max-age=31536000, immutable");
        } else if (path.startsWith("/media/") || path.startsWith("/fonts/")) {
          res.putHeader("Cache-Control", "public, max-age=604800");
        } else if (path.equals("/") || path.equals("/index.html")) {
          res.putHeader("Cache-Control", "no-cache");
        }
      }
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
