package vn.conan.modules.catalog.application;

import static vn.conan.common.domain.Validation.required;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import vn.conan.common.domain.BusinessException;
import vn.conan.modules.catalog.api.PromotionRequest;
import vn.conan.modules.catalog.api.PromotionResponse;
import vn.conan.modules.catalog.api.PromotionTargetDto;
import vn.conan.modules.catalog.domain.DiscountType;
import vn.conan.modules.catalog.domain.PricingPolicy;
import vn.conan.modules.catalog.domain.PromotionCampaignEntity;
import vn.conan.modules.catalog.domain.PromotionStatus;
import vn.conan.modules.catalog.domain.PromotionTargetEntity;
import vn.conan.modules.catalog.domain.PromotionTargetType;
import vn.conan.modules.catalog.infrastructure.CatalogRepository;
import vn.conan.modules.catalog.infrastructure.PromotionCampaignRepository;
import vn.conan.modules.catalog.infrastructure.PromotionMapper;

@ApplicationScoped
public class PromotionServiceImpl implements PromotionService {
  private static final Instant MIN_DATE = Instant.parse("2000-01-01T00:00:00Z");
  private static final Instant MAX_DATE = Instant.parse("2100-12-31T23:59:59Z");
  private static final BigDecimal MAX_FIXED = new BigDecimal("1000000000");

  private final PromotionCampaignRepository campaigns;
  private final CatalogRepository books;
  private final PromotionMapper mapper;
  private final CatalogService catalog;

  @Inject
  public PromotionServiceImpl(
      PromotionCampaignRepository campaigns,
      CatalogRepository books,
      PromotionMapper mapper,
      CatalogService catalog) {
    this.campaigns = campaigns;
    this.books = books;
    this.mapper = mapper;
    this.catalog = catalog;
  }

  @Override
  public List<PromotionResponse> list() {
    Instant now = Instant.now();
    return campaigns.listAllWithTargets().stream()
        .map(entity -> mapper.toResponse(entity, now))
        .toList();
  }

  @Override
  @Transactional
  public PromotionResponse create(PromotionRequest request) {
    List<PromotionTargetEntity> targets = validate(request);
    PromotionCampaignEntity entity = new PromotionCampaignEntity();
    applyFields(entity, request, targets);
    entity.setStatus(PromotionStatus.DRAFT);
    campaigns.persist(entity);
    catalog.promotionsChanged();
    return mapper.toResponse(entity, Instant.now());
  }

  @Override
  @Transactional
  public PromotionResponse update(int id, PromotionRequest request) {
    List<PromotionTargetEntity> targets = validate(request);
    PromotionCampaignEntity entity = campaigns.findByIdWithTargets(id)
        .orElseThrow(PromotionServiceImpl::notFound);
    if (entity.getStatus() == PromotionStatus.ACTIVE) {
      throw new BusinessException(409, "Vui lòng tạm dừng chiến dịch trước khi chỉnh sửa.");
    }
    if (request.version() == null || request.version() != entity.getVersion()) {
      throw new BusinessException(409, "STALE_VERSION: Chiến dịch đã được cập nhật trước đó.");
    }
    if (request.usageLimit() != null && request.usageLimit() < entity.getUsedCount()) {
      throw new BusinessException(400, "Giới hạn lượt dùng không được nhỏ hơn số lượt đã sử dụng.");
    }
    applyFields(entity, request, targets);
    catalog.promotionsChanged();
    return mapper.toResponse(entity, Instant.now());
  }

  @Override
  @Transactional
  public PromotionResponse activate(int id) {
    PromotionCampaignEntity entity = campaigns.findByIdWithTargets(id)
        .orElseThrow(PromotionServiceImpl::notFound);
    if (entity.getStatus() == PromotionStatus.ACTIVE) {
      return mapper.toResponse(entity, Instant.now());
    }
    entity.setStatus(PromotionStatus.ACTIVE);
    catalog.promotionsChanged();
    return mapper.toResponse(entity, Instant.now());
  }

  @Override
  @Transactional
  public PromotionResponse pause(int id) {
    PromotionCampaignEntity entity = campaigns.findByIdWithTargets(id)
        .orElseThrow(PromotionServiceImpl::notFound);
    if (entity.getStatus() != PromotionStatus.ACTIVE) {
      throw new BusinessException(409, "Chỉ có thể tạm dừng chiến dịch đang hoạt động.");
    }
    entity.setStatus(PromotionStatus.PAUSED);
    catalog.promotionsChanged();
    return mapper.toResponse(entity, Instant.now());
  }

  private void applyFields(
      PromotionCampaignEntity entity,
      PromotionRequest request,
      List<PromotionTargetEntity> targets) {
    entity.setName(required(request.name(), 150));
    entity.setDescription(request.description() == null ? "" : request.description().strip());
    entity.setDiscountType(request.discountType());
    entity.setDiscountValue(request.discountValue());
    entity.setStartAt(request.startAt());
    entity.setEndAt(request.endAt());
    entity.setPriority(request.priority());
    entity.setUsageLimit(request.usageLimit());
    entity.replaceTargets(targets);
  }

  private List<PromotionTargetEntity> validate(PromotionRequest request) {
    if (request == null) {
      throw new BusinessException(400, "Vui lòng nhập thông tin chiến dịch.");
    }
    if (request.startAt() == null || request.endAt() == null
        || !request.startAt().isBefore(request.endAt())
        || request.startAt().isBefore(MIN_DATE)
        || request.endAt().isAfter(MAX_DATE)) {
      throw new BusinessException(400, "Khoảng thời gian khuyến mãi không hợp lệ.");
    }
    BigDecimal value = request.discountValue();
    if (value == null || value.compareTo(BigDecimal.ZERO) <= 0) {
      throw new BusinessException(400, "Giá trị giảm phải lớn hơn 0.");
    }
    if (request.discountType() == DiscountType.PERCENT) {
      if (value.scale() > 2 || value.compareTo(BigDecimal.valueOf(PricingPolicy.MAX_DISCOUNT_PERCENT)) > 0) {
        throw new BusinessException(400, "Giảm theo % tối đa 90% và tối đa 2 chữ số thập phân.");
      }
    } else if (request.discountType() == DiscountType.FIXED_AMOUNT) {
      if (value.stripTrailingZeros().scale() > 0 || value.compareTo(MAX_FIXED) > 0) {
        throw new BusinessException(400, "Giảm tiền cố định phải là số nguyên tối đa 1.000.000.000 đ.");
      }
    }

    List<PromotionTargetDto> rawTargets = request.targets();
    if (rawTargets == null || rawTargets.isEmpty() || rawTargets.size() > 500) {
      throw new BusinessException(400, "Chiến dịch phải có từ 1 đến 500 đối tượng áp dụng.");
    }
    PromotionTargetType expectedType = rawTargets.get(0).targetType();
    Set<String> seen = new HashSet<>();
    List<PromotionTargetEntity> entities = new ArrayList<>(rawTargets.size());
    for (PromotionTargetDto dto : rawTargets) {
      if (dto.targetType() != expectedType) {
        throw new BusinessException(400, "Tất cả đối tượng trong một chiến dịch phải cùng loại.");
      }
      String val = required(dto.targetValue(), 150);
      verifyTargetExists(expectedType, val);
      String dedupKey = val.toLowerCase(Locale.ROOT);
      if (seen.add(dedupKey)) {
        entities.add(new PromotionTargetEntity(expectedType, val));
      }
    }
    return entities;
  }

  private void verifyTargetExists(PromotionTargetType type, String value) {
    switch (type) {
      case BOOK -> {
        int bookId;
        try {
          bookId = Integer.parseInt(value);
        } catch (NumberFormatException e) {
          throw new BusinessException(400, "Mã bộ truyện không hợp lệ: " + value);
        }
        if (books.findByIdOptional(bookId).isEmpty()) {
          throw new BusinessException(400, "Không tìm thấy bộ truyện mã #" + bookId);
        }
      }
      case GENRE -> {
        boolean exists = books.count("lower(genre) = ?1", value.toLowerCase(Locale.ROOT)) > 0;
        if (!exists) {
          throw new BusinessException(400, "Không tìm thấy thể loại: " + value);
        }
      }
      case AUTHOR -> {
        boolean exists = books.count("lower(author) = ?1", value.toLowerCase(Locale.ROOT)) > 0;
        if (!exists) {
          throw new BusinessException(400, "Không tìm thấy tác giả: " + value);
        }
      }
    }
  }

  private static BusinessException notFound() {
    return new BusinessException(404, "Không tìm thấy chiến dịch khuyến mãi.");
  }
}
