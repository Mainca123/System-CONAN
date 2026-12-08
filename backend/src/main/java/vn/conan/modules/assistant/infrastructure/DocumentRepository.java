package vn.conan.modules.assistant.infrastructure;

import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import vn.conan.modules.assistant.domain.DocumentEntity;

@ApplicationScoped
public class DocumentRepository implements PanacheRepositoryBase<DocumentEntity, String> {
  public List<DocumentEntity> listById() {
    return listAll(Sort.by("id"));
  }

  public void save(String id, String title, String source, String body) {
    getEntityManager().createNativeQuery("""
        INSERT INTO documents(id,title,source,body) VALUES (?1,?2,?3,?4)
        ON DUPLICATE KEY UPDATE title=VALUES(title),source=VALUES(source),body=VALUES(body),version=version+1
        """)
        .setParameter(1, id)
        .setParameter(2, title)
        .setParameter(3, source)
        .setParameter(4, body)
        .executeUpdate();
  }

}
