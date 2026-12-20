package vn.conan.modules.catalog.infrastructure;

import java.time.Instant;
import java.util.List;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import vn.conan.common.config.MappingConfig;
import vn.conan.modules.catalog.api.PromotionResponse;
import vn.conan.modules.catalog.api.PromotionTargetDto;
import vn.conan.modules.catalog.domain.PricingPolicy;
import vn.conan.modules.catalog.domain.PromotionCampaignEntity;
import vn.conan.modules.catalog.domain.PromotionTargetEntity;

@Mapper(config = MappingConfig.class)
public interface PromotionMapper {
  @Mapping(target = "type", source = "targetType")
  @Mapping(target = "value", source = "targetValue")
  PricingPolicy.TargetSnapshot toTargetSnapshot(PromotionTargetEntity entity);

  List<PricingPolicy.TargetSnapshot> toTargetSnapshots(List<PromotionTargetEntity> entities);

  PricingPolicy.CampaignSnapshot toSnapshot(PromotionCampaignEntity entity);

  PromotionTargetDto toTargetDto(PromotionTargetEntity entity);

  @Mapping(target = "effectiveStatus", expression = "java(entity.effectiveStatus(now))")
  PromotionResponse toResponse(PromotionCampaignEntity entity, Instant now);
}
