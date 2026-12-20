package vn.conan.modules.auth.infrastructure;

import vn.conan.common.config.MappingConfig;

import org.mapstruct.Mapper;
import vn.conan.modules.auth.api.AdminUserResponse;
import vn.conan.common.security.AuthUserView;
import vn.conan.modules.auth.domain.UserEntity;

@Mapper(config = MappingConfig.class)
public interface AuthUserMapper {
  AuthUserView toResponse(UserEntity user);

  AdminUserResponse toAdminResponse(UserEntity user);
}
