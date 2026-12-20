package vn.conan.modules.orders.application;

import java.util.List;
import vn.conan.modules.orders.api.VoucherPreviewRequest;
import vn.conan.modules.orders.api.VoucherPreviewResponse;
import vn.conan.modules.orders.api.VoucherRequest;
import vn.conan.modules.orders.api.VoucherResponse;
import vn.conan.modules.orders.domain.PurchaseEntity;
import vn.conan.modules.orders.domain.VoucherCalculator;
import vn.conan.modules.orders.domain.VoucherEntity;

public interface VoucherService {
  record AppliedVoucher(VoucherEntity voucher, long subtotal, long discount, long finalTotal) {}

  List<VoucherResponse> adminList();

  VoucherResponse create(VoucherRequest request);

  VoucherResponse toggleActive(int id, boolean active);

  VoucherResponse distribute(int id, String targetOwner);

  List<VoucherResponse> wallet(String owner);

  VoucherResponse claim(String owner, String code);

  VoucherPreviewResponse preview(String owner, VoucherPreviewRequest request);

  AppliedVoucher validateAndCalculate(String owner, String code, List<VoucherCalculator.LineItem> lines);

  void consumeForOrder(VoucherEntity voucher, String orderId, String owner, long discountAmount);

  void refundIfApplied(PurchaseEntity order);
}
