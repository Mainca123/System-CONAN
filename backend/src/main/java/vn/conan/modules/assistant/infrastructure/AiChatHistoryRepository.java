package vn.conan.modules.assistant.infrastructure;

import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import vn.conan.modules.assistant.domain.AiChatHistoryEntity;

@ApplicationScoped
public class AiChatHistoryRepository implements PanacheRepositoryBase<AiChatHistoryEntity, Integer> {
  public List<AiChatHistoryEntity> findActiveByConversation(String conversationKey) {
    return list("conversationKey", Sort.ascending("createdAt", "id"), conversationKey);
  }

  public int archiveConversation(String conversationKey, long timestampMillis) {
    String archivedKey = "ARCHIVED:" + timestampMillis + ":" + conversationKey;
    if (archivedKey.length() > 120) {
      archivedKey = archivedKey.substring(0, 120);
    }
    return update("conversationKey = ?1 where conversationKey = ?2", archivedKey, conversationKey);
  }
}
