package vn.conan.modules.orders.infrastructure;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Locale;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import vn.conan.modules.orders.config.AppConfig;
import vn.conan.common.domain.BusinessException;

@ApplicationScoped
public class SepayWebhookAuthenticator {
  private static final long REPLAY_WINDOW_SECONDS = 300L;
  private final AppConfig config;

  @Inject
  public SepayWebhookAuthenticator(AppConfig config) {
    this.config = config;
  }

  public String verifyAndSource(String timestampHeader, String signatureHeader, String rawBody) {
    String mode = config.payment().sepayMode();
    if ("sepay".equalsIgnoreCase(mode)) {
      String secret = config.payment().sepayWebhookSecret().orElse("");
      if (secret.length() < 16 || secret.chars().distinct().count() < 8) {
        throw new BusinessException(503, "Cấu hình SePay webhook secret chưa hợp lệ.");
      }
      long ts;
      try {
        ts = Long.parseLong(timestampHeader == null ? "" : timestampHeader.strip());
      } catch (NumberFormatException e) {
        throw new BusinessException(401, "Thiếu hoặc sai X-SePay-Timestamp.");
      }
      long nowSeconds = Instant.now().getEpochSecond();
      if (Math.abs(nowSeconds - ts) > REPLAY_WINDOW_SECONDS) {
        throw new BusinessException(401, "Webhook timestamp vượt quá cửa sổ ±300s.");
      }
      String expected = "sha256=" + hmacSha256Hex(secret, ts + "." + (rawBody == null ? "" : rawBody));
      String provided = signatureHeader == null ? "" : signatureHeader.strip().toLowerCase(Locale.ROOT);
      if (!MessageDigest.isEqual(
          expected.getBytes(StandardCharsets.UTF_8),
          provided.getBytes(StandardCharsets.UTF_8))) {
        throw new BusinessException(401, "Chữ ký webhook SePay không hợp lệ.");
      }
      return "SEPAY";
    }
    return "DEMO";
  }

  public static String hmacSha256Hex(String secret, String message) {
    try {
      Mac mac = Mac.getInstance("HmacSHA256");
      mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
      byte[] digest = mac.doFinal(message.getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(digest);
    } catch (NoSuchAlgorithmException | InvalidKeyException e) {
      throw new IllegalStateException("Cannot compute HMAC-SHA256", e);
    }
  }
}
