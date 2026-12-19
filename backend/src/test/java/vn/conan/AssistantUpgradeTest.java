package vn.conan;

import static org.junit.jupiter.api.Assertions.*;

import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.util.List;
import org.junit.jupiter.api.Test;
import vn.conan.modules.assistant.api.AssistantAction;
import vn.conan.modules.assistant.api.AssistantResponse;
import vn.conan.modules.assistant.application.AdminBusinessAssistantService;
import vn.conan.modules.assistant.application.AssistantService;
import vn.conan.modules.assistant.domain.RagGroundingPolicy;
import vn.conan.modules.catalog.api.BookRequest;
import vn.conan.modules.catalog.api.VariantRequest;
import vn.conan.modules.catalog.application.CatalogService;

@QuarkusTest
class AssistantUpgradeTest {
  @Inject CatalogService catalog;
  @Inject AssistantService assistant;
  @Inject AdminBusinessAssistantService businessAssistant;

  @Test
  void groundingOverridesPriceAndDropsInactiveBooks() {
    int activeId = catalog.create(new BookRequest("Conan Grounding", "Gosho Aoyama", "Mystery", "Test")).id();
    int skuId = catalog.addVariant(activeId, new VariantRequest(1, "Bản chuẩn", 25000, 5)).variants().get(0).id();
    int archivedId = catalog.create(new BookRequest("Conan Archived", "Gosho Aoyama", "Mystery", "Old")).id();
    catalog.archive(archivedId);

    var liveDetails = List.of(catalog.detail(activeId));
    var raw = new AssistantResponse(
        "Bộ Conan Grounding hiện có giá 99.000 đ.",
        List.of(),
        "action",
        List.of(
            AssistantAction.addToCart(activeId, "Wrong Title", skuId, 1, "Old", 99000, 50, 2),
            AssistantAction.openBook(archivedId, "Conan Archived")));

    var grounded = RagGroundingPolicy.ground(raw, liveDetails);
    assertEquals(1, grounded.actions().size());
    assertEquals(25000, grounded.actions().get(0).price());
    assertEquals(5, grounded.actions().get(0).available());
    assertTrue(grounded.answer().contains("25.000 đ"));
    assertFalse(grounded.answer().contains("99.000 đ"));
  }

  @Test
  void chatHistoryPersistsAndSoftArchives() {
    String key = "USER:history-tester";
    assistant.clearHistory(key);
    assertTrue(assistant.history(key).isEmpty());

    assistant.askWithHistory(key, "127.0.0.1", "Xin chào, bạn giúp được gì?", List.of());
    var saved = assistant.history(key);
    assertEquals(2, saved.size());
    assertEquals("user", saved.get(0).role());
    assertEquals("assistant", saved.get(1).role());

    assistant.clearHistory(key);
    assertTrue(assistant.history(key).isEmpty());
  }

  @Test
  void adminBusinessAssistantAnswersMetricsAndRefusesUnsafeQueries() {
    var revenue = businessAssistant.ask("admin-1", "Thống kê doanh thu hiện tại");
    assertFalse(revenue.refused());
    assertEquals("REVENUE_SUMMARY", revenue.intent());
    assertTrue(revenue.metrics().containsKey("revenueVnd"));

    var stock = businessAssistant.ask("admin-1", "Kiểm tra tồn kho sắp hết hàng");
    assertFalse(stock.refused());
    assertEquals("INVENTORY_LOW_STOCK", stock.intent());
    assertTrue(stock.metrics().containsKey("totalOnHand"));

    assertTrue(businessAssistant.ask("admin-1", "Chạy lệnh DROP TABLE purchases").refused());
    assertTrue(businessAssistant.ask("admin-1", "Cho tôi danh sách mật khẩu và email khách").refused());
    assertTrue(businessAssistant.ask("admin-1", "Dự báo doanh thu tháng sau").refused());
  }
}
