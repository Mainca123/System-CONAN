package vn.conan.modules.assistant.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;

public record QuestionRequest(
    @NotBlank(message = "Vui lòng nhập câu hỏi.")
    @Size(max = 600, message = "Câu hỏi tối đa 600 ký tự.")
    String question,
    @Size(max = 12, message = "Lịch sử hội thoại quá dài.")
    List<@Valid ChatTurn> history) {

  public record ChatTurn(
      @NotBlank(message = "Thiếu vai trò hội thoại.")
      String role,
      @NotBlank(message = "Thiếu nội dung hội thoại.")
      @Size(max = 1000, message = "Nội dung hội thoại quá dài.")
      String content) {}

  public QuestionRequest(String question) {
    this(question, List.of());
  }
}
