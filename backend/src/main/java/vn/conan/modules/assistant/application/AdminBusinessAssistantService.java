package vn.conan.modules.assistant.application;

import vn.conan.modules.assistant.api.BusinessAssistantResponse;

public interface AdminBusinessAssistantService {
  BusinessAssistantResponse ask(String adminSubject, String question);
}
