package vn.conan.modules.assistant.application;

import vn.conan.modules.catalog.api.BookDetailResponse;

/**
 * Port interface for syncing catalog updates to an external Vector DB / RAG service.
 */
public interface ProductSyncPort {
  boolean isEnabled();

  void syncBook(BookDetailResponse book);

  void removeBook(int bookId);
}
