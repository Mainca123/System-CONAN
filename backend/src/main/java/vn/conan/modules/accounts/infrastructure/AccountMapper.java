package vn.conan.modules.accounts.infrastructure;

import vn.conan.common.config.MappingConfig;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import vn.conan.modules.address.api.AddressDetails;
import vn.conan.modules.accounts.api.ProfileResponse;
import vn.conan.modules.accounts.domain.AccountProfileEntity;

@Mapper(config = MappingConfig.class)
public interface AccountMapper {
  @Mapping(target = "addressDetails", expression = "java(addressDetails(profile))")
  ProfileResponse toResponse(AccountProfileEntity profile);

  default AddressDetails addressDetails(AccountProfileEntity profile) {
    if (profile.getProvinceCode() == null || profile.getWardCode() == null) return null;
    return new AddressDetails(profile.getProvinceCode(), profile.getWardCode(),
        profile.getLocality(), profile.getAddressDetail());
  }
}
