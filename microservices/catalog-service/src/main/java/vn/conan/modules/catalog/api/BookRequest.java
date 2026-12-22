package vn.conan.modules.catalog.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record BookRequest(
    @NotBlank(message = "Vui lòng nhập tên bộ truyện.")
    @Size(max = 150, message = "Tên bộ truyện tối đa 150 ký tự.")
    String title,
    @NotBlank(message = "Vui lòng nhập tên tác giả.")
    @Size(max = 100, message = "Tên tác giả tối đa 100 ký tự.")
    String author,
    @NotBlank(message = "Vui lòng nhập thể loại.")
    @Size(max = 80, message = "Thể loại tối đa 80 ký tự.")
    String genre,
    @NotBlank(message = "Vui lòng nhập mô tả.")
    @Size(max = 4000, message = "Mô tả tối đa 4000 ký tự.")
    String description,
    @Size(max = 200000, message = "Ảnh bìa tối đa 200000 ký tự.")
    String coverUrl,
    @Size(max = 1000000, message = "Nội dung xem trước tối đa 1000000 ký tự.")
    String previewJson) {

  public BookRequest(String title, String author, String genre, String description) {
    this(title, author, genre, description, null, null);
  }
}
