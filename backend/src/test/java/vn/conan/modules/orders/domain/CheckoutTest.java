package vn.conan.modules.orders.domain;


import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import org.junit.jupiter.api.Test;

class CheckoutTest {
  @Test
  void validatesAndNormalizesValidCheckout() {
    var input =
        new Checkout(
            "  Nguyễn Văn A  ",
            "  123 Phố Huế  ",
            "  0901 234 567  ",
            "COD",
            List.of(new Checkout.Line(5, 2), new Checkout.Line(1, 1)));
    var validated = input.validated();
    assertEquals("Nguyễn Văn A", validated.recipient());
    assertEquals("123 Phố Huế", validated.address());
    assertEquals("0901 234 567", validated.phone());
    assertEquals(List.of(new Checkout.Line(1, 1), new Checkout.Line(5, 2)), validated.items());
  }

  @Test
  void acceptsOnlyCodAndOnlineAndNormalizesPayment() {
    assertEquals("COD", checkout("cod").validated().payment());
    assertEquals("ONLINE", checkout(" online ").validated().payment());
    assertThrows(IllegalArgumentException.class, checkout("SIM_OK")::validated);
    assertThrows(IllegalArgumentException.class, checkout("SIM_FAIL")::validated);
    assertThrows(IllegalArgumentException.class, checkout("CASH")::validated);
  }

  @Test
  void rejectsPhoneWithFewerThanEightDigits() {
    var dashes =
        new Checkout("An", "Hà Nội", "--------", "COD", List.of(new Checkout.Line(1, 1)));
    var spaces =
        new Checkout("An", "Hà Nội", "        ", "COD", List.of(new Checkout.Line(1, 1)));
    assertThrows(IllegalArgumentException.class, dashes::validated);
    assertThrows(IllegalArgumentException.class, spaces::validated);
  }

  @Test
  void rejectsDuplicateSkusOrInvalidPayment() {
    var dup =
        new Checkout(
            "An",
            "Hà Nội",
            "0901234567",
            "COD",
            List.of(new Checkout.Line(1, 1), new Checkout.Line(1, 2)));
    var badPay =
        new Checkout("An", "Hà Nội", "0901234567", "CASH", List.of(new Checkout.Line(1, 1)));
    assertThrows(IllegalArgumentException.class, dup::validated);
    assertThrows(IllegalArgumentException.class, badPay::validated);
  }

  private static Checkout checkout(String payment) {
    return new Checkout("An", "Hà Nội", "0901234567", payment, List.of(new Checkout.Line(1, 1)));
  }
}
