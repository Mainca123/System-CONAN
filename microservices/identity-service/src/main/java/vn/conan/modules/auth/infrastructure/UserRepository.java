package vn.conan.modules.auth.infrastructure;

import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.Optional;
import vn.conan.modules.auth.domain.UserEntity;

@ApplicationScoped
public class UserRepository implements PanacheRepositoryBase<UserEntity, String> {
  public Optional<UserEntity> findByEmail(String email) {
    return find("email", email).firstResultOptional();
  }

  public List<UserEntity> listAllOrdered() {
    return listAll(Sort.by("role", "email"));
  }
}
