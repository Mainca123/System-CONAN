package vn.conan.common.observability;

import io.quarkus.vertx.web.RouteFilter;
import io.vertx.ext.web.RoutingContext;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;
import org.jboss.logging.Logger;
import org.jboss.logging.MDC;

@ApplicationScoped
public class RequestCorrelationFilter {
  public static final String HEADER = "X-Request-Id";
  private static final Pattern SAFE_ID = Pattern.compile("[A-Za-z0-9._-]{8,64}");
  private static final Logger LOG = Logger.getLogger(RequestCorrelationFilter.class);

  // Run before REST matching and authentication, including requests that never reach a resource.
  @RouteFilter(1000)
  void trace(RoutingContext context) {
    long start = System.nanoTime();
    String incoming = context.request().getHeader(HEADER);
    String id = incoming != null && SAFE_ID.matcher(incoming).matches()
        ? incoming : UUID.randomUUID().toString();
    MDC.put("requestId", id);
    context.addHeadersEndHandler(ignored -> context.response().putHeader(HEADER, id));
    context.addEndHandler(ignored -> {
      try {
        MDC.put("requestId", id);
        long micros = TimeUnit.NANOSECONDS.toMicros(System.nanoTime() - start);
        int status = context.response().getStatusCode();
        Logger.Level level = status >= 500 ? Logger.Level.ERROR
            : status >= 400 ? Logger.Level.WARN : Logger.Level.DEBUG;
        LOG.logf(level, "%s %s -> %d (%d us)", context.request().method(),
            context.request().path(), status, micros);
      } finally {
        MDC.remove("requestId");
      }
    });
    context.next();
  }
}
