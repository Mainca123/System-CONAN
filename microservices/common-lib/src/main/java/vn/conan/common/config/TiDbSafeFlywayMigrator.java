package vn.conan.common.config;

import io.quarkus.runtime.StartupEvent;
import jakarta.annotation.Priority;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.inject.Inject;
import jakarta.interceptor.Interceptor;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.regex.Pattern;
import javax.sql.DataSource;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.flywaydb.core.Flyway;
import org.jboss.logging.Logger;

/**
 * Ensures the Flyway schema history table exists using standard CREATE TABLE IF NOT EXISTS
 * before invoking Flyway.migrate(). This avoids Flyway's MySQL baseline path which executes
 * `CREATE TABLE ... AS SELECT`, an unsupported statement on TiDB.
 */
@ApplicationScoped
public class TiDbSafeFlywayMigrator {
  private static final Logger LOG = Logger.getLogger(TiDbSafeFlywayMigrator.class);
  private static final Pattern SAFE_TABLE = Pattern.compile("^[A-Za-z0-9_]+$");

  @Inject DataSource dataSource;
  @Inject Flyway flyway;

  @ConfigProperty(name = "quarkus.flyway.table", defaultValue = "flyway_schema_history")
  String historyTable;

  void onStart(@Observes @Priority(Interceptor.Priority.PLATFORM_BEFORE) StartupEvent ignored) {
    if (!SAFE_TABLE.matcher(historyTable).matches()) {
      throw new IllegalArgumentException("Invalid Flyway history table name: " + historyTable);
    }
    ensureHistoryTable(historyTable);
    var result = flyway.migrate();
    LOG.infof("TiDB-safe Flyway migration completed on %s: migrationsExecuted=%d targetVersion=%s",
        historyTable, result.migrationsExecuted, result.targetSchemaVersion);
  }

  private void ensureHistoryTable(String table) {
    try (Connection conn = dataSource.getConnection();
         Statement stmt = conn.createStatement()) {
      String q = conn.getMetaData().getIdentifierQuoteString();
      if (q == null || q.isBlank()) q = "\"";
      String ddl = """
          CREATE TABLE IF NOT EXISTS %1$s%2$s%1$s (
            %1$sinstalled_rank%1$s INT NOT NULL,
            %1$sversion%1$s VARCHAR(50),
            %1$sdescription%1$s VARCHAR(200) NOT NULL,
            %1$stype%1$s VARCHAR(20) NOT NULL,
            %1$sscript%1$s VARCHAR(1000) NOT NULL,
            %1$schecksum%1$s INT,
            %1$sinstalled_by%1$s VARCHAR(100) NOT NULL,
            %1$sinstalled_on%1$s TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            %1$sexecution_time%1$s INT NOT NULL,
            %1$ssuccess%1$s BOOLEAN NOT NULL,
            PRIMARY KEY (%1$sinstalled_rank%1$s)
          )
          """.formatted(q, table);
      stmt.execute(ddl);
    } catch (SQLException e) {
      throw new IllegalStateException("Failed to initialize Flyway history table " + table, e);
    }
  }
}
