package vn.conan.modules.catalog.api;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record VariantRequest(
    @Min(value = 1, message = "Số tập phải lớn hơn hoặc bằng 1.")
    int volume,
    @NotBlank(message = "Vui lòng nhập tên phiên bản.")
    @Size(max = 80, message = "Tên phiên bản tối đa 80 ký tự.")
    String edition,
    @Min(value = 1, message = "Giá phải lớn hơn 0.")
    @Max(value = 100000000, message = "Giá tối đa 100.000.000 đ.")
    int price,
    @Min(value = 0, message = "Số lượng không được âm.")
    int quantity,
    @Min(value = 0, message = "Phần trăm giảm từ 0 đến 90.")
    @Max(value = 90, message = "Phần trăm giảm tối đa 90%.")
    Integer salePercent) {

  public VariantRequest(int volume, String edition, int price, int quantity) {
    this(volume, edition, price, quantity, 0);
  }
}
