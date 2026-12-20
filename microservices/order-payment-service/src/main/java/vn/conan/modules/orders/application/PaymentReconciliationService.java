package vn.conan.modules.orders.application;

import java.util.List;
import vn.conan.modules.orders.api.ReconcileActionRequest;
import vn.conan.modules.orders.api.ReconciliationItemResponse;
import vn.conan.modules.orders.api.SepayWebhookResponse;
import vn.conan.modules.orders.domain.PaymentTransactionEntity;

public interface PaymentReconciliationService {
  SepayWebhookResponse handleSepayWebhook(String timestampHeader, String signatureHeader, String rawBody);

  List<ReconciliationItemResponse> listReconciliation();

  List<PaymentTransactionEntity> recentTransactions(int limit);

  ReconciliationItemResponse reconcile(String orderId, ReconcileActionRequest request, String actor, boolean isAdmin);
}
