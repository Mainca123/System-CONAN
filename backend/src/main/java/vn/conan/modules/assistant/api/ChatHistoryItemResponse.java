package vn.conan.modules.assistant.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ChatHistoryItemResponse(
    int id,
    String role,
    String content,
    List<String> sources,
    String mode,
    List<AssistantAction> actions,
    Instant createdAt) {}
