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
    String voucherCode,
    String snapshotToken,
    Boolean awaitPayment) {

  public CheckoutRequest(String recipient, String address, String phone, String payment, List<Line> items) {
    this(recipient, address, phone, payment, items, null, null, null, null);
  }

  public CheckoutRequest(
      String recipient, String address, String phone, String payment, List<Line> items, AddressDetails addressDetails) {
    this(recipient, address, phone, payment, items, addressDetails, null, null, null);
  }

  public CheckoutRequest(
      String recipient, String address, String phone, String payment, List<Line> items,
      AddressDetails addressDetails, String voucherCode) {
    this(recipient, address, phone, payment, items, addressDetails, voucherCode, null, null);
  }

  public record Line(int sku, int qty) {}
}
