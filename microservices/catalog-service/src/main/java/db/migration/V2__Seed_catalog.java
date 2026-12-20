package db.migration;

import jakarta.enterprise.context.ApplicationScoped;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.flywaydb.core.api.migration.*;

@ApplicationScoped
public class V2__Seed_catalog extends BaseJavaMigration {
  @Override
  public void migrate(Context context) throws Exception {
    try (var statement = context.getConnection().createStatement()) {
      try (var rows = statement.executeQuery("SELECT COUNT(*) FROM books")) {
        rows.next();
        if (rows.getLong(1) != 0) return;
      }
      try (var reader = new BufferedReader(new InputStreamReader(
          getClass().getResourceAsStream("/catalog-seed.sql"), StandardCharsets.UTF_8))) {
        for (String line; (line = reader.readLine()) != null;) {
          if (!line.isBlank()) statement.executeUpdate(line.substring(0, line.length() - 1));
        }
      }
    }
  }
}
