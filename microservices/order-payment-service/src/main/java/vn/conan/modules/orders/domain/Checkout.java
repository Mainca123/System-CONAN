package vn.conan.modules.orders.domain;

import vn.conan.common.domain.Validation;

import java.util.List;
import java.util.Locale;
import java.util.TreeMap;

public record Checkout(String recipient, String address, String phone, String payment, List<Line> items) {
  public record Line(int sku, int qty) {}

  public Checkout validated() {
    String cleanRecipient = recipient == null ? "" : recipient.strip();
    String cleanAddress = address == null ? "" : address.strip();
    String cleanPhone = phone == null ? "" : phone.strip();
    String cleanPayment = payment == null ? "" : payment.strip().toUpperCase(Locale.ROOT);
    if (cleanRecipient.isEmpty() || cleanRecipient.length() > 100) {
      throw new IllegalArgumentException("Vui lòng nhập tên người nhận, tối đa 100 ký tự.");
    }
    if (cleanAddress.isEmpty() || cleanAddress.length() > 300) {
      throw new IllegalArgumentException("Vui lòng nhập địa chỉ giao hàng, tối đa 300 ký tự.");
    }
    if (!Validation.validPhone(cleanPhone)) {
      throw new IllegalArgumentException("Số điện thoại không hợp lệ.");
    }
    if (!cleanPayment.equals("COD") && !cleanPayment.equals("ONLINE")) {
      throw new IllegalArgumentException("Phương thức thanh toán chỉ hỗ trợ COD hoặc ONLINE.");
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
    return new Checkout(cleanRecipient, cleanAddress, cleanPhone, cleanPayment, List.copyOf(bySku.values()));
  }
}
