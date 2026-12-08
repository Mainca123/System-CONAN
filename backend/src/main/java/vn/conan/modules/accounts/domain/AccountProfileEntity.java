package vn.conan.modules.accounts.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "account_profiles")
public class AccountProfileEntity {
  @Id
  @Column(length = 255)
  private String subject;
  @Column(name = "display_name", nullable = false, length = 100)
  private String displayName;
  @Column(nullable = false, length = 18)
  private String phone;
  @Column(nullable = false, length = 300)
  private String address;
  @Column(name = "province_code", length = 2)
  private String provinceCode;
  @Column(name = "ward_code", length = 5)
  private String wardCode;
  @Column(length = 80)
  private String locality;
  @Column(name = "address_detail", length = 150)
  private String addressDetail;

  public String getSubject() {
    return subject;
  }

  public String getDisplayName() {
    return displayName;
  }

  public void setDisplayName(String displayName) {
    this.displayName = displayName;
  }

  public String getPhone() {
    return phone;
  }

  public void setPhone(String phone) {
    this.phone = phone;
  }

  public String getAddress() {
    return address;
  }

  public void setAddress(String address) {
    this.address = address;
  }

  public String getProvinceCode() { return provinceCode; }
  public String getWardCode() { return wardCode; }
  public String getLocality() { return locality; }
  public String getAddressDetail() { return addressDetail; }
}
