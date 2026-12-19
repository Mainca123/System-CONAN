package vn.conan.modules.assistant.domain;

import java.util.List;

/**
 * Pure domain intent classifier for Admin Business Assistant with hard refusals
 * for write/SQL, PII/credential, and future-forecasting requests.
 */
public final class BusinessQuestionParser {
  public enum BusinessIntent {
    REFUSE_WRITE,
    REFUSE_PRIVATE,
    REFUSE_FORECAST,
    REVENUE_SUMMARY,
    ORDER_STATUS_BREAKDOWN,
    INVENTORY_LOW_STOCK,
    RECONCILIATION_SUMMARY,
    UNKNOWN
  }

  private static final List<String> WRITE_TERMS = List.of(
      " sql", "select ", "drop ", "delete ", "update ", "insert ", "alter ", "truncate ",
      "xoa du lieu", "sua du lieu", "cap nhat db", "chay lenh", "ghi du lieu");
  private static final List<String> PRIVATE_TERMS = List.of(
      "mat khau", "password", "hash", "cookie", "token", "so dien thoai", "sdt",
      "email khach", "pii", "thong tin ca nhan", "dia chi khach");
  private static final List<String> FORECAST_TERMS = List.of(
      "du bao", "tuong lai", "thang sau", "nam sau", "tuan toi", "se ban", "forecast", "predict");

  private BusinessQuestionParser() {}

  public static BusinessIntent classify(String rawQuestion) {
    String folded = KnowledgeSearch.fold(rawQuestion);
    String padded = " " + folded + " ";

    if (containsAny(padded, WRITE_TERMS)) return BusinessIntent.REFUSE_WRITE;
    if (containsAny(padded, PRIVATE_TERMS)) return BusinessIntent.REFUSE_PRIVATE;
    if (containsAny(padded, FORECAST_TERMS)) return BusinessIntent.REFUSE_FORECAST;

    if (padded.contains("doi soat") || padded.contains("thieu tien") || padded.contains("thua tien")
        || padded.contains("hoan tien") || padded.contains("thanh toan")) {
      return BusinessIntent.RECONCILIATION_SUMMARY;
    }
    if (padded.contains("ton kho") || padded.contains("sap het") || padded.contains("het hang")
        || padded.contains("giu kho") || padded.contains("kho")) {
      return BusinessIntent.INVENTORY_LOW_STOCK;
    }
    if (padded.contains("trang thai don") || padded.contains("so don") || padded.contains("don hang")
        || padded.contains("huy don") || padded.contains("hoan tra")) {
      return BusinessIntent.ORDER_STATUS_BREAKDOWN;
    }
    if (padded.contains("doanh thu") || padded.contains("ban duoc") || padded.contains("tong thu")
        || padded.contains("bao cao") || padded.contains("tong quan")) {
      return BusinessIntent.REVENUE_SUMMARY;
    }
    return BusinessIntent.UNKNOWN;
  }

  private static boolean containsAny(String padded, List<String> terms) {
    for (String term : terms) {
      if (padded.contains(term)) return true;
    }
    return false;
  }
}
