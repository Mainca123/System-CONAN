package vn.conan.modules.assistant.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record BusinessAssistantRequest(
    @NotBlank(message = "Vui lòng nhập câu hỏi phân tích.")
    @Size(max = 500, message = "Câu hỏi tối đa 500 ký tự.")
    String question) {}
