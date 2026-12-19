package vn.conan.modules.catalog.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "sku")
public class SkuEntity {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Integer id;
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "book_id", nullable = false)
  private BookEntity book;
  @Column(nullable = false)
  private int volume;
  @Column(nullable = false, length = 80)
  private String edition;
  @Column(nullable = false)
  private int price;
  @Column(name = "sale_percent", nullable = false)
  private int salePercent;
  @Column(name = "on_hand", nullable = false)
  private int onHand;
  @Column(nullable = false)
  private int held;

  public int getAvailable() {
    return Math.max(0, onHand - held);
  }

  public void reserve(int quantity) {
    if (quantity <= 0 || getAvailable() < quantity) {
      throw new IllegalStateException("Không đủ tồn kho khả dụng để giữ hàng.");
    }
    held += quantity;
  }

  public void confirmReserved(int quantity, boolean wasReserved) {
    if (quantity <= 0 || onHand < quantity) {
      throw new IllegalStateException("Không đủ tồn kho vật lý để xuất kho.");
    }
    onHand -= quantity;
    if (wasReserved) {
      held = Math.max(0, held - quantity);
    }
  }

  public void releaseReserved(int quantity) {
    if (quantity <= 0) return;
    held = Math.max(0, held - quantity);
  }

  public void restoreDeducted(int quantity) {
    if (quantity <= 0) return;
    onHand += quantity;
  }

  public void sell(int quantity) {
    onHand -= quantity;
  }

  public Integer getId() {
    return id;
  }

  public BookEntity getBook() {
    return book;
  }

  public void setBook(BookEntity book) {
    this.book = book;
  }

  public int getVolume() {
    return volume;
  }

  public void setVolume(int volume) {
    this.volume = volume;
  }

  public String getEdition() {
    return edition;
  }

  public void setEdition(String edition) {
    this.edition = edition;
  }

  public int getPrice() {
    return price;
  }

  public void setPrice(int price) {
    this.price = price;
  }

  public int getSalePercent() {
    return salePercent;
  }

  public void setSalePercent(int salePercent) {
    this.salePercent = salePercent;
  }

  public int getOnHand() {
    return onHand;
  }

  public void setOnHand(int onHand) {
    this.onHand = onHand;
  }

  public int getHeld() {
    return held;
  }

}
