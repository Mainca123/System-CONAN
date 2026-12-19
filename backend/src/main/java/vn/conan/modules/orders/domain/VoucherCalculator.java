package vn.conan.modules.orders.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;
import java.util.Locale;

/**
 * Pure domain logic for voucher eligibility, discount calculation, and auto-selection.
 */
public final class VoucherCalculator {
  private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

  public record LineItem(String genre, int effectivePrice, int quantity) {}

  public record Calculation(long subtotal, long discount, long finalTotal) {}

  private VoucherCalculator() {}

  public static String checkEligibilityError(
      VoucherEntity voucher,
      boolean owned,
      long usedCountByUser,
      List<LineItem> lines,
      Instant now) {
    if (voucher == null || !voucher.isActive()) {
      return "Mã giảm giá không tồn tại hoặc đã ngừng áp dụng.";
    }
    if (voucher.getVisibility() == VoucherVisibility.PRIVATE && !owned) {
      return "Bạn không có quyền sử dụng mã giảm giá này.";
    }
    if (voucher.getVisibility() == VoucherVisibility.CLAIM_REQUIRED && !owned) {
      return "Vui lòng lưu mã giảm giá vào ví trước khi sử dụng.";
    }
    if (now.isBefore(voucher.getStartDate()) || now.isAfter(voucher.getEndDate())) {
      return "Mã giảm giá chưa đến thời gian áp dụng hoặc đã hết hạn.";
    }
    if (voucher.getQuantity() <= 0) {
      return "Mã giảm giá đã hết lượt sử dụng.";
    }
    if (voucher.getUsageLimitPerUser() != null && usedCountByUser >= voucher.getUsageLimitPerUser()) {
      return "Bạn đã dùng hết lượt cho phép của mã giảm giá này.";
    }
    long eligibleSubtotal = eligibleSubtotal(voucher, lines);
    if (eligibleSubtotal <= 0) {
      return "Giỏ hàng không có sản phẩm thuộc thể loại áp dụng của mã giảm giá.";
    }
    if (eligibleSubtotal < voucher.getMinOrderValue()) {
      return "Đơn hàng chưa đạt giá trị tối thiểu " + voucher.getMinOrderValue() + " đ để áp dụng mã.";
    }
    return null;
  }

  public static Calculation calculate(VoucherEntity voucher, List<LineItem> lines) {
    long totalSubtotal = 0;
    for (LineItem line : lines) {
      totalSubtotal += (long) line.effectivePrice() * line.quantity();
    }
    long eligibleSubtotal = eligibleSubtotal(voucher, lines);
    long rawDiscount;
    if (voucher.getDiscountType() == VoucherDiscountType.PERCENT) {
      BigDecimal computed = BigDecimal.valueOf(eligibleSubtotal)
          .multiply(voucher.getDiscountValue())
          .divide(HUNDRED, 0, RoundingMode.HALF_UP);
      rawDiscount = computed.longValue();
      if (voucher.getMaxDiscountAmount() != null && voucher.getMaxDiscountAmount() > 0) {
        rawDiscount = Math.min(rawDiscount, voucher.getMaxDiscountAmount());
      }
    } else {
      rawDiscount = voucher.getDiscountValue().setScale(0, RoundingMode.HALF_UP).longValue();
    }
    long capped = Math.max(0L, Math.min(rawDiscount, Math.min(eligibleSubtotal, totalSubtotal)));
    return new Calculation(totalSubtotal, capped, Math.max(0L, totalSubtotal - capped));
  }

  private static long eligibleSubtotal(VoucherEntity voucher, List<LineItem> lines) {
    String genre = voucher.getApplicableGenre();
    String normalizedGenre = genre == null || genre.isBlank() ? null : genre.strip().toLowerCase(Locale.ROOT);
    long sum = 0;
    for (LineItem line : lines) {
      if (normalizedGenre == null
          || (line.genre() != null && line.genre().strip().toLowerCase(Locale.ROOT).equals(normalizedGenre))) {
        sum += (long) line.effectivePrice() * line.quantity();
      }
    }
    return sum;
  }
}
