package vn.conan.modules.orders.domain;

import vn.conan.common.domain.Validation;

import java.util.List;
import java.util.Set;
import java.util.TreeMap;

public record Checkout(String recipient, String address, String phone, String payment, List<Line> items) {
  public record Line(int sku, int qty) {}

  public Checkout validated() {
    String cleanRecipient = recipient == null ? "" : recipient.strip();
    String cleanAddress = address == null ? "" : address.strip();
    String cleanPhone = phone == null ? "" : phone.strip();
    if (cleanRecipient.isEmpty() || cleanRecipient.length() > 100
        || cleanAddress.isEmpty() || cleanAddress.length() > 300) {
      throw new IllegalArgumentException("Vui lòng kiểm tra thông tin giao hàng");
    }
    if (!Validation.validPhone(cleanPhone) || payment == null
        || !Set.of("COD", "SIM_OK", "SIM_FAIL").contains(payment)) {
      throw new IllegalArgumentException("Kiểm tra điện thoại và phương thức thanh toán");
    }
    if (items == null || items.isEmpty() || items.size() > 60) {
      throw new IllegalArgumentException("Giỏ hàng không hợp lệ");
    }
    var bySku = new TreeMap<Integer, Line>();
    for (var line : items) {
      if (line == null || line.sku() < 1 || line.qty() < 1 || line.qty() > 99
          || bySku.put(line.sku(), line) != null) {
        throw new IllegalArgumentException("Số lượng hoặc SKU không hợp lệ");
      }
    }
    return new Checkout(cleanRecipient, cleanAddress, cleanPhone, payment, List.copyOf(bySku.values()));
  }
}
