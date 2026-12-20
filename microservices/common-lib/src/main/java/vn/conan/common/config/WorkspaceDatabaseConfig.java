package vn.conan.common.config;

import io.smallrye.config.ConfigSourceContext;
import io.smallrye.config.ConfigSourceFactory;
import io.smallrye.config.DotEnvConfigSourceProvider;
import io.smallrye.config.PropertiesConfigSource;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;
import org.eclipse.microprofile.config.spi.ConfigSource;

public final class WorkspaceDatabaseConfig implements ConfigSourceFactory {
  private static final List<String> WORKSPACE_KEYS = List.of(
      "ONLINE_DB_HOST", "ONLINE_DB_PORT", "ONLINE_DB_USER", "ONLINE_DB_PASSWORD", "ONLINE_DB_PARAMS",
      "BOOKSHOP_DB_NAME", "IDENTITY_DB_NAME", "CATALOG_DB_NAME", "ORDERS_DB_NAME",
      "INTERNAL_SERVICE_SECRET", "AUTH_ADMIN_EMAIL", "AUTH_ADMIN_PASSWORD", "AUTH_COOKIE_SECURE",
      "RABBITMQ_ENABLED", "RABBITMQ_HOST", "RABBITMQ_PORT", "RABBITMQ_USER", "RABBITMQ_PASSWORD",
      "CATALOG_SERVICE_URL", "IDENTITY_SERVICE_URL", "SEPAY_MODE", "SEPAY_WEBHOOK_SECRET");

  @Override
  public Iterable<ConfigSource> getConfigSources(ConfigSourceContext context) {
    if (context.getProfiles().contains("test")) return List.of();

    Path workspace = Path.of("").toAbsolutePath().normalize();
    while (workspace != null && !Files.isRegularFile(workspace.resolve("microservices/ARCHITECTURE_CONTRACTS.md"))) {
      workspace = workspace.getParent();
    }
    if (workspace == null) return List.of();
    Path dotenv = workspace.resolve(".env");
    if (!Files.isRegularFile(dotenv)) return List.of();

    var values = new HashMap<String, String>();
    for (var source : DotEnvConfigSourceProvider.dotEnvSources(dotenv.toUri().toString(), getClass().getClassLoader())) {
      for (String key : WORKSPACE_KEYS) {
        String value = source.getValue(key);
        if (value != null) values.put(key, value);
      }
    }
    // The current directory's .env and process environment still take precedence.
    return List.of(new PropertiesConfigSource(values, "workspace .env", 290));
  }
}
