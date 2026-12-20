package vn.conan.modules.catalog.domain;

import jakarta.persistence.*;

@Entity
@Table(name = "catalog_reservations")
public class Reservation {
  @Id @Column(name = "order_id") public String orderId;
  public String state;
  public String owner;
  @Column(name = "items_json") public String itemsJson;
  @Column(name = "quote_json") public String quoteJson;
}
