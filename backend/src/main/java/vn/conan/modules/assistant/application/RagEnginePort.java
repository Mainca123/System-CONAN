package vn.conan.modules.assistant.application;

import java.util.List;
import java.util.Optional;
import vn.conan.modules.assistant.api.QuestionRequest;

/**
 * Port interface for external or pluggable RAG microservice engines (e.g. FastAPI RAG).
 */
public interface RagEnginePort {
  record RecommendedItem(int bookId, Integer variantId, Integer claimedPrice, Integer claimedAvailable) {}

  record RagReply(
      String answer,
      List<String> sources,
      List<RecommendedItem> recommendations,
      double confidenceScore) {}

  Optional<RagReply> chat(
      String conversationKey,
      String question,
      List<QuestionRequest.ChatTurn> history);
}
