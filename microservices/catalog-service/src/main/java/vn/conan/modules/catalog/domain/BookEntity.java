package vn.conan.modules.catalog.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "books")
public class BookEntity {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Integer id;
  @Column(nullable = false, length = 150)
  private String title;
  @Column(nullable = false, length = 100)
  private String author;
  @Column(nullable = false, length = 80)
  private String genre;
  @Column(nullable = false, length = 4000)
  private String description;
  @Column(name = "cover_url", columnDefinition = "LONGTEXT")
  private String coverUrl;
  @Column(name = "preview_json", columnDefinition = "LONGTEXT")
  private String previewJson;
  @Column(nullable = false)
  private boolean active;

  public BookEntity() {
    active = true;
  }

  public void archive() {
    active = false;
  }

  public Integer getId() {
    return id;
  }

  public String getTitle() {
    return title;
  }

  public void setTitle(String title) {
    this.title = title;
  }

  public String getAuthor() {
    return author;
  }

  public void setAuthor(String author) {
    this.author = author;
  }

  public String getGenre() {
    return genre;
  }

  public void setGenre(String genre) {
    this.genre = genre;
  }

  public String getDescription() {
    return description;
  }

  public void setDescription(String description) {
    this.description = description;
  }

  public String getCoverUrl() {
    return coverUrl;
  }

  public void setCoverUrl(String coverUrl) {
    this.coverUrl = coverUrl;
  }

  public String getPreviewJson() {
    return previewJson;
  }

  public void setPreviewJson(String previewJson) {
    this.previewJson = previewJson;
  }

  public boolean isActive() {
    return active;
  }

}
