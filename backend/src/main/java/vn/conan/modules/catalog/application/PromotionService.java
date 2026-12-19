package vn.conan.modules.catalog.application;

import java.util.List;
import vn.conan.modules.catalog.api.PromotionRequest;
import vn.conan.modules.catalog.api.PromotionResponse;

public interface PromotionService {
  List<PromotionResponse> list();

  PromotionResponse create(PromotionRequest request);

  PromotionResponse update(int id, PromotionRequest request);

  PromotionResponse activate(int id);

  PromotionResponse pause(int id);
}
