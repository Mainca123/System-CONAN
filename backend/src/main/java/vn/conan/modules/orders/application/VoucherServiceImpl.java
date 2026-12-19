package vn.conan.modules.orders.application;

import static vn.conan.common.domain.Validation.required;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.PersistenceException;
import jakarta.transaction.Transactional;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import vn.conan.common.domain.BusinessException;
import vn.conan.modules.catalog.application.CatalogService;
import vn.conan.modules.catalog.domain.PriceQuote;
import vn.conan.modules.catalog.domain.SkuEntity;
import vn.conan.modules.catalog.infrastructure.SkuRepository;
import vn.conan.modules.orders.api.CheckoutRequest;
import vn.conan.modules.orders.api.VoucherPreviewRequest;
import vn.conan.modules.orders.api.VoucherPreviewResponse;
import vn.conan.modules.orders.api.VoucherRequest;
import vn.conan.modules.orders.api.VoucherResponse;
import vn.conan.modules.orders.domain.PurchaseEntity;
import vn.conan.modules.orders.domain.UserVoucherEntity;
import vn.conan.modules.orders.domain.VoucherCalculator;
import vn.conan.modules.orders.domain.VoucherDiscountType;
import vn.conan.modules.orders.domain.VoucherEntity;
import vn.conan.modules.orders.domain.VoucherUsageEntity;
import vn.conan.modules.orders.domain.VoucherVisibility;
import vn.conan.modules.orders.infrastructure.UserVoucherRepository;
import vn.conan.modules.orders.infrastructure.VoucherMapper;
import vn.conan.modules.orders.infrastructure.VoucherRepository;
import vn.conan.modules.orders.infrastructure.VoucherUsageRepository;

@ApplicationScoped
public class VoucherServiceImpl implements VoucherService {
  private final VoucherRepository vouchers;
  private final UserVoucherRepository userVouchers;
  private final VoucherUsageRepository voucherUsages;
  private final VoucherMapper mapper;
  private final SkuRepository skus;
  private final CatalogService catalog;

  @Inject
  public VoucherServiceImpl(
      VoucherRepository vouchers,
      UserVoucherRepository userVouchers,
      VoucherUsageRepository voucherUsages,
      VoucherMapper mapper,
      SkuRepository skus,
      CatalogService catalog) {
    this.vouchers = vouchers;
    this.userVouchers = userVouchers;
    this.voucherUsages = voucherUsages;
    this.mapper = mapper;
    this.skus = skus;
    this.catalog = catalog;
  }

  @Override
  @Transactional
  public List<VoucherResponse> adminList() {
    return vouchers.listAllOrdered().stream()
        .map(v -> mapper.toResponse(v, null))
        .toList();
  }

  @Override
  @Transactional
  public VoucherResponse create(VoucherRequest request) {
    if (request == null || request.startDate() == null || request.endDate() == null
        || !request.startDate().isBefore(request.endDate())) {
      throw new BusinessException(400, "Thời gian hiệu lực mã giảm giá không hợp lệ.");
    }
    String code = required(request.code(), 50).toUpperCase(Locale.ROOT);
    if (vouchers.findByCode(code).isPresent()) {
      throw new BusinessException(409, "Mã giảm giá đã tồn tại.");
    }
    if (request.discountType() == VoucherDiscountType.PERCENT
        && request.discountValue().compareTo(BigDecimal.valueOf(90)) > 0) {
      throw new BusinessException(400, "Mã giảm theo phần trăm tối đa 90%.");
    }

    VoucherEntity entity = new VoucherEntity();
    entity.setCode(code);
    entity.setDiscountType(request.discountType());
    entity.setDiscountValue(request.discountValue());
    entity.setMinOrderValue(request.minOrderValue());
    entity.setMaxDiscountAmount(request.maxDiscountAmount());
    entity.setStartDate(request.startDate());
    entity.setEndDate(request.endDate());
    entity.setQuantity(request.quantity());
    entity.setActive(request.active());
    entity.setApplicableGenre(
        request.applicableGenre() == null || request.applicableGenre().isBlank()
            ? null
            : request.applicableGenre().strip());
    entity.setUsageLimitPerUser(request.usageLimitPerUser());
    entity.setVisibility(request.visibility());
    vouchers.persist(entity);
    return mapper.toResponse(entity, null);
  }

  @Override
  @Transactional
  public VoucherResponse toggleActive(int id, boolean active) {
    VoucherEntity entity = vouchers.findByIdOptional(id)
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy mã giảm giá."));
    entity.setActive(active);
    return mapper.toResponse(entity, null);
  }

  @Override
  @Transactional
  public VoucherResponse distribute(int id, String targetOwner) {
    VoucherEntity entity = vouchers.findByIdOptional(id)
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy mã giảm giá."));
    String cleanOwner = required(targetOwner, 255);
    grantOwnershipIdempotent(cleanOwner, entity.getId());
    return mapper.toResponse(entity, true);
  }

  @Override
  @Transactional
  public List<VoucherResponse> wallet(String owner) {
    Set<Integer> ownedIds = new HashSet<>();
    for (UserVoucherEntity uv : userVouchers.findByOwner(owner)) {
      ownedIds.add(uv.getVoucherId());
    }
    Map<Integer, VoucherResponse> result = new LinkedHashMap<>();
    for (VoucherEntity v : vouchers.listVisibleCatalog()) {
      result.put(v.getId(), mapper.toResponse(v, ownedIds.contains(v.getId())));
    }
    for (Integer ownedId : ownedIds) {
      if (!result.containsKey(ownedId)) {
        vouchers.findByIdOptional(ownedId).ifPresent(v -> {
          if (v.isActive()) result.put(v.getId(), mapper.toResponse(v, true));
        });
      }
    }
    return List.copyOf(result.values());
  }

  @Override
  @Transactional
  public VoucherResponse claim(String owner, String code) {
    String cleanCode = required(code, 50).toUpperCase(Locale.ROOT);
    VoucherEntity entity = vouchers.findByCode(cleanCode)
        .orElseThrow(() -> new BusinessException(404, "Không tìm thấy mã giảm giá."));
    if (entity.getVisibility() == VoucherVisibility.PRIVATE) {
      throw new BusinessException(404, "Không tìm thấy mã giảm giá.");
    }
    grantOwnershipIdempotent(owner, entity.getId());
    return mapper.toResponse(entity, true);
  }

  @Override
  @Transactional
  public VoucherPreviewResponse preview(String owner, VoucherPreviewRequest request) {
    if (request == null || request.items() == null || request.items().isEmpty()) {
      throw new BusinessException(400, "Giỏ hàng trống.");
    }
    List<VoucherCalculator.LineItem> lines = loadLines(request.items());
    long subtotal = lines.stream().mapToLong(l -> (long) l.effectivePrice() * l.quantity()).sum();

    if (request.code() != null && !request.code().isBlank()) {
      try {
        AppliedVoucher applied = validateAndCalculate(owner, request.code(), lines);
        return new VoucherPreviewResponse(
            applied.voucher().getCode(), applied.subtotal(), applied.discount(),
            applied.finalTotal(), true, "Áp dụng mã giảm giá thành công.");
      } catch (BusinessException ex) {
        return new VoucherPreviewResponse(
            request.code().strip().toUpperCase(Locale.ROOT),
            subtotal, 0, subtotal, false, ex.getMessage());
      }
    }

    Instant now = Instant.now();
    Set<Integer> ownedIds = new HashSet<>();
    for (UserVoucherEntity uv : userVouchers.findByOwner(owner)) {
      ownedIds.add(uv.getVoucherId());
    }
    record Candidate(VoucherEntity voucher, VoucherCalculator.Calculation calc) {}
    List<Candidate> candidates = new ArrayList<>();
    for (VoucherEntity v : vouchers.listAllOrdered()) {
      boolean owned = ownedIds.contains(v.getId());
      if (!owned && v.getVisibility() != VoucherVisibility.PUBLIC) continue;
      long used = voucherUsages.countActiveUsageByOwner(v.getId(), owner);
      if (VoucherCalculator.checkEligibilityError(v, owned, used, lines, now) == null) {
        candidates.add(new Candidate(v, VoucherCalculator.calculate(v, lines)));
      }
    }
    if (candidates.isEmpty()) {
      return new VoucherPreviewResponse(null, subtotal, 0, subtotal, false, "Không có mã giảm giá phù hợp.");
    }
    candidates.sort(Comparator
        .comparingLong((Candidate c) -> c.calc().finalTotal())
        .thenComparing(c -> c.voucher().getEndDate())
        .thenComparing(c -> c.voucher().getCode()));
    Candidate best = candidates.get(0);
    return new VoucherPreviewResponse(
        best.voucher().getCode(), best.calc().subtotal(), best.calc().discount(),
        best.calc().finalTotal(), true, "Đã chọn mã giảm giá tối ưu nhất.");
  }

  @Override
  public AppliedVoucher validateAndCalculate(
      String owner, String code, List<VoucherCalculator.LineItem> lines) {
    String cleanCode = required(code, 50).toUpperCase(Locale.ROOT);
    VoucherEntity voucher = vouchers.findByCode(cleanCode)
        .orElseThrow(() -> new BusinessException(400, "Mã giảm giá không tồn tại."));
    boolean owned = userVouchers.owns(owner, voucher.getId());
    long usedCount = voucherUsages.countActiveUsageByOwner(voucher.getId(), owner);
    String error = VoucherCalculator.checkEligibilityError(voucher, owned, usedCount, lines, Instant.now());
    if (error != null) {
      throw new BusinessException(400, error);
    }
    VoucherCalculator.Calculation calc = VoucherCalculator.calculate(voucher, lines);
    return new AppliedVoucher(voucher, calc.subtotal(), calc.discount(), calc.finalTotal());
  }

  @Override
  @Transactional
  public void consumeForOrder(VoucherEntity voucher, String orderId, String owner, long discountAmount) {
    int updated = vouchers.decrementQuantityIfAvailable(voucher.getId());
    if (updated == 0) {
      throw new BusinessException(409, "Mã giảm giá đã hết lượt sử dụng.");
    }
    voucherUsages.persist(new VoucherUsageEntity(
        voucher.getId(), orderId, owner, discountAmount, Instant.now()));
  }

  @Override
  @Transactional
  public void refundIfApplied(PurchaseEntity order) {
    if (order == null || order.getVoucherId() == null || order.isVoucherRefunded()) {
      return;
    }
    vouchers.incrementQuantity(order.getVoucherId());
    voucherUsages.deleteByOrderId(order.getId());
    order.setVoucherRefunded(true);
  }

  private void grantOwnershipIdempotent(String owner, int voucherId) {
    if (userVouchers.owns(owner, voucherId)) return;
    try {
      userVouchers.persist(new UserVoucherEntity(owner, voucherId, Instant.now()));
      userVouchers.flush();
    } catch (PersistenceException ignored) {
      // Idempotent on concurrent claim/distribute hitting unique(owner, voucher_id).
    }
  }

  private List<VoucherCalculator.LineItem> loadLines(List<CheckoutRequest.Line> items) {
    List<SkuEntity> loaded = new ArrayList<>();
    Map<Integer, Integer> qtyBySku = new LinkedHashMap<>();
    for (CheckoutRequest.Line line : items) {
      if (line == null || line.sku() < 1 || line.qty() < 1) {
        throw new BusinessException(400, "Dữ liệu giỏ hàng không hợp lệ.");
      }
      SkuEntity sku = skus.findByIdOptional(line.sku())
          .orElseThrow(() -> new BusinessException(404, "Không tìm thấy phiên bản sách #" + line.sku()));
      loaded.add(sku);
      qtyBySku.merge(sku.getId(), line.qty(), Integer::sum);
    }
    Map<Integer, PriceQuote> quotes = catalog.quoteSkus(loaded);
    List<VoucherCalculator.LineItem> lines = new ArrayList<>(loaded.size());
    for (SkuEntity sku : loaded) {
      PriceQuote quote = quotes.get(sku.getId());
      lines.add(new VoucherCalculator.LineItem(
          sku.getBook().getGenre(), quote.effectivePrice(), qtyBySku.get(sku.getId())));
    }
    return lines;
  }
}
