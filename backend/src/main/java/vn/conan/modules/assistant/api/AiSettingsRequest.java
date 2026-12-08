package vn.conan.modules.assistant.api;

public record AiSettingsRequest(
    boolean enabled,
    String llmApiUrl,
    String llmApiKey,
    String llmModel,
    double temperature,
    int maxTokens,
    String systemNote) {}
