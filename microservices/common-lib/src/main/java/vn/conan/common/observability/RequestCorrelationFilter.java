package vn.conan.common.observability;

import jakarta.annotation.Priority;
import jakarta.ws.rs.Priorities;
import jakarta.ws.rs.container.ContainerRequestContext;
import jakarta.ws.rs.container.ContainerRequestFilter;
import jakarta.ws.rs.container.ContainerResponseContext;
import jakarta.ws.rs.container.ContainerResponseFilter;
import jakarta.ws.rs.container.PreMatching;
import jakarta.ws.rs.ext.Provider;
import java.util.UUID;
import java.util.regex.Pattern;
import org.jboss.logging.Logger;
import org.jboss.logging.MDC;

@Provider
@PreMatching
@Priority(Priorities.AUTHENTICATION - 100)
public class RequestCorrelationFilter implements ContainerRequestFilter, ContainerResponseFilter {
  public static final String HEADER = "X-Request-Id";
  private static final String START_NANOS = "conan.request.startNanos";
  private static final Pattern SAFE_ID = Pattern.compile("[A-Za-z0-9._-]{8,64}");
  private static final Logger LOG = Logger.getLogger(RequestCorrelationFilter.class);

  @Override
  public void filter(ContainerRequestContext request) {
    String incoming = request.getHeaderString(HEADER);
    String requestId = incoming != null && SAFE_ID.matcher(incoming).matches()
        ? incoming
        : UUID.randomUUID().toString();
    request.setProperty(HEADER, requestId);
    request.setProperty(START_NANOS, System.nanoTime());
    MDC.put("requestId", requestId);
  }

  @Override
  public void filter(ContainerRequestContext request, ContainerResponseContext response) {
    try {
      Object id = request.getProperty(HEADER);
      if (id != null) {
        String requestId = id.toString();
        MDC.put("requestId", requestId);
        response.getHeaders().putSingle(HEADER, requestId);
      }
      Object start = request.getProperty(START_NANOS);
      long elapsedMs = start instanceof Long nanos ? (System.nanoTime() - nanos) / 1_000_000L : -1L;
      int status = response.getStatus();
      String method = request.getMethod();
      String path = request.getUriInfo().getPath();
      String normalizedPath = path.startsWith("/") ? path : "/" + path;
      if (status >= 500) {
        LOG.errorf("%s %s -> %d (%dms)", method, normalizedPath, status, elapsedMs);
      } else if (status >= 400) {
        LOG.warnf("%s %s -> %d (%dms)", method, normalizedPath, status, elapsedMs);
      } else {
        LOG.debugf("%s %s -> %d (%dms)", method, normalizedPath, status, elapsedMs);
      }
    } finally {
      MDC.remove("requestId");
    }
  }
}
