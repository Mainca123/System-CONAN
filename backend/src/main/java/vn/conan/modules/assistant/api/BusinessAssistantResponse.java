package vn.conan.modules.assistant.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.Map;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record BusinessAssistantResponse(
    String answer,
    String intent,
    Map<String, Object> metrics,
    boolean refused) {}
