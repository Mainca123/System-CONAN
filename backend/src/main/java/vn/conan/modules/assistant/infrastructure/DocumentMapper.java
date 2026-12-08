package vn.conan.modules.assistant.infrastructure;

import vn.conan.common.config.MappingConfig;

import org.mapstruct.Mapper;
import vn.conan.modules.assistant.api.DocumentResponse;
import vn.conan.modules.assistant.domain.DocumentEntity;

@Mapper(config = MappingConfig.class)
public interface DocumentMapper {
  DocumentResponse toResponse(DocumentEntity document);
}
