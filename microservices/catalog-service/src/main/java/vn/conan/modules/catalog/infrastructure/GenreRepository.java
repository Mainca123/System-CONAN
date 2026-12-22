package vn.conan.modules.catalog.infrastructure;

import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.Optional;
import vn.conan.modules.catalog.domain.GenreEntity;

@ApplicationScoped
public class GenreRepository implements PanacheRepositoryBase<GenreEntity, Integer> {
  public List<GenreEntity> listActive() {
    return list("active", Sort.by("name"), true);
  }

  public List<GenreEntity> listAllSorted() {
    return listAll(Sort.by("name"));
  }

  public Optional<GenreEntity> findByNameIgnoreCase(String name) {
    return find("lower(name) = ?1", name.toLowerCase()).firstResultOptional();
  }
}
