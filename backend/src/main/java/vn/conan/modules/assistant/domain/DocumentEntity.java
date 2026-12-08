package vn.conan.modules.assistant.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "documents")
public class DocumentEntity {
  @Id
  @Column(length = 100)
  private String id;
  @Column(nullable = false, length = 180)
  private String title;
  @Column(nullable = false, length = 240)
  private String source;
  @Column(nullable = false, columnDefinition = "TEXT")
  private String body;
  @Column(nullable = false)
  private int version;

  public String getId() {
    return id;
  }

  public String getTitle() {
    return title;
  }

  public void setTitle(String title) {
    this.title = title;
  }

  public String getSource() {
    return source;
  }

  public void setSource(String source) {
    this.source = source;
  }

  public String getBody() {
    return body;
  }

  public void setBody(String body) {
    this.body = body;
  }

  public int getVersion() {
    return version;
  }

}
