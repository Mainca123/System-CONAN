package vn.conan.modules.assistant.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record AssistantResponse(
    String answer,
    List<String> sources,
    String mode,
    List<AssistantAction> actions) {

  public AssistantResponse(String answer, List<String> sources, String mode) {
    this(answer, sources, mode, List.of());
  }
}
