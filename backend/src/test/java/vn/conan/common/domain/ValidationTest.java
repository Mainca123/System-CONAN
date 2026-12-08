package vn.conan.common.domain;


import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

class ValidationTest {
  @Test
  void requiredStripsAndAcceptsValidInput() {
    assertEquals("Conan", Validation.required("  Conan  ", 10));
  }

  @Test
  void requiredRejectsNullBlankAndTooLong() {
    assertThrows(BusinessException.class, () -> Validation.required(null, 10));
    assertThrows(BusinessException.class, () -> Validation.required("   ", 10));
    assertThrows(BusinessException.class, () -> Validation.required("12345678901", 10));
  }
}
