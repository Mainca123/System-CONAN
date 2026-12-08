package vn.conan.modules.assistant.api;

public record AiSettingsResponse(
    boolean enabled,
    String llmApiUrl,
    boolean hasApiKey,
    String llmModel,
    double temperature,
    int maxTokens,
    String systemNote) {}
