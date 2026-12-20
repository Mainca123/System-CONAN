package vn.conan.modules.orders.infrastructure;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import vn.conan.common.config.MappingConfig;
import vn.conan.modules.orders.api.VoucherResponse;
import vn.conan.modules.orders.domain.VoucherEntity;

@Mapper(config = MappingConfig.class)
public interface VoucherMapper {
  @Mapping(target = "owned", source = "owned")
  VoucherResponse toResponse(VoucherEntity entity, Boolean owned);
}
