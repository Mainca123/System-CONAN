package vn.conan.modules.orders.api;

import java.util.List;
import vn.conan.modules.address.api.AddressDetails;

public record CheckoutRequest(
    String recipient, String address, String phone, String payment, List<Line> items, AddressDetails addressDetails) {
  public CheckoutRequest(String recipient, String address, String phone, String payment, List<Line> items) {
    this(recipient, address, phone, payment, items, null);
  }

  public record Line(int sku, int qty) {}
}
