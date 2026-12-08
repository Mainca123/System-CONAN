package vn.conan.modules.assistant.infrastructure;

import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import jakarta.enterprise.context.ApplicationScoped;
import vn.conan.modules.assistant.domain.AiSettingsEntity;

@ApplicationScoped
public class AiSettingsRepository implements PanacheRepositoryBase<AiSettingsEntity, Integer> {}
