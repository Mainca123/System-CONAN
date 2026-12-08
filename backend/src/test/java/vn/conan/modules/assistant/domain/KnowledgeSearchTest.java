package vn.conan.modules.assistant.domain;


import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

class KnowledgeSearchTest {
  @Test
  void foldNormalizesVietnameseDiacritics() {
    assertEquals("thu vien luc khong gio", KnowledgeSearch.fold("Thư viện lúc không giờ!"));
    assertEquals("dong", KnowledgeSearch.fold("ĐỒNG"));
    assertEquals("", KnowledgeSearch.fold("!!! ---"));
  }

  @Test
  void vectorHandlesEmptyAndNormalizedText() {
    double[] empty = KnowledgeSearch.vector("!!!");
    for (double d : empty) assertEquals(0.0, d);

    double[] v = KnowledgeSearch.vector("Thanh toán COD");
    double normSq = 0;
    for (double d : v) normSq += d * d;
    assertEquals(1.0, normSq, 1e-6);
  }
}
