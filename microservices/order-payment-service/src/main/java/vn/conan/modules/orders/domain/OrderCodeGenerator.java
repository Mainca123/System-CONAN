package vn.conan.modules.orders.domain;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.concurrent.ThreadLocalRandom;

public final class OrderCodeGenerator {
  private static final ZoneId ZONE_VN = ZoneId.of("Asia/Ho_Chi_Minh");
  private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("yyyyMMdd");

  private OrderCodeGenerator() {}

  public static String generate(Instant now) {
    String date = DATE_FMT.format(now.atZone(ZONE_VN));
    int num = ThreadLocalRandom.current().nextInt(1000, 10000);
    return "DH" + date + "-" + num;
  }
}
