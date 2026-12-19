package vn.conan.modules.assistant.application;

import java.util.List;
import vn.conan.modules.assistant.api.AiSettingsRequest;
import vn.conan.modules.assistant.api.AiSettingsResponse;
import vn.conan.modules.assistant.api.AssistantResponse;
import vn.conan.modules.assistant.api.ChatHistoryItemResponse;
import vn.conan.modules.assistant.api.DocumentIdResponse;
import vn.conan.modules.assistant.api.DocumentRequest;
import vn.conan.modules.assistant.api.DocumentResponse;
import vn.conan.modules.assistant.api.QuestionRequest;

public interface AssistantService {
  default AssistantResponse ask(String client, String question) {
    return ask(client, question, List.of());
  }

  AssistantResponse ask(String client, String question, List<QuestionRequest.ChatTurn> history);

  AssistantResponse askWithHistory(
      String conversationKey, String client, String question, List<QuestionRequest.ChatTurn> history);

  List<ChatHistoryItemResponse> history(String conversationKey);

  void clearHistory(String conversationKey);

  AiSettingsResponse getSettings();

  AiSettingsResponse updateSettings(AiSettingsRequest request);

  List<DocumentResponse> documents();

  DocumentIdResponse add(DocumentRequest request);

  void edit(String id, DocumentRequest request);

  void remove(String id);
}
