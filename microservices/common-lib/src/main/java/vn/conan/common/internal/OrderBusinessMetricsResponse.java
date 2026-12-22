package vn.conan.common.internal;

import java.util.List;
import java.util.Map;

public record OrderBusinessMetricsResponse(long totalOrders, long confirmedOrders, long pendingOrders, long cancelledOrders,
    long completedOrders, long totalRevenue, long todayRevenue, long unreconciledPayments,
    long pendingReturns, List<TopBook> topBooks, Map<String, Long> ordersByStatus) {
  public record TopBook(String title, long unitsSold, long revenue) {}
}
