package vn.conan.modules.orders.api;

import java.util.List;
import vn.conan.modules.address.api.AddressDetails;

public record CheckoutRequest(
    String recipient,
    String address,
    String phone,
    String payment,
    List<Line> items,
    AddressDetails addressDetails,
    String voucherCode) {
  public CheckoutRequest(String recipient, String address, String phone, String payment, List<Line> items) {
    this(recipient, address, phone, payment, items, null, null);
  }

  public CheckoutRequest(
      String recipient, String address, String phone, String payment, List<Line> items, AddressDetails addressDetails) {
    this(recipient, address, phone, payment, items, addressDetails, null);
  }

  public record Line(int sku, int qty) {}
}
