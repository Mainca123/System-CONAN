package vn.conan.modules.accounts.infrastructure;

import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import jakarta.enterprise.context.ApplicationScoped;
import vn.conan.modules.address.api.AddressDetails;
import vn.conan.modules.accounts.domain.AccountProfileEntity;

@ApplicationScoped
public class AccountRepository implements PanacheRepositoryBase<AccountProfileEntity, String> {
  public void save(String subject, String displayName, String phone, String address, AddressDetails details) {
    getEntityManager().createNativeQuery("""
        INSERT INTO account_profiles(subject,display_name,phone,address,province_code,ward_code,locality,address_detail)
        VALUES (?1,?2,?3,?4,?5,?6,?7,?8)
        ON DUPLICATE KEY UPDATE display_name=VALUES(display_name),phone=VALUES(phone),address=VALUES(address),
          province_code=VALUES(province_code),ward_code=VALUES(ward_code),locality=VALUES(locality),
          address_detail=VALUES(address_detail)
        """)
        .setParameter(1, subject)
        .setParameter(2, displayName)
        .setParameter(3, phone)
        .setParameter(4, address)
        .setParameter(5, details == null ? null : details.provinceCode())
        .setParameter(6, details == null ? null : details.wardCode())
        .setParameter(7, details == null ? null : details.locality())
        .setParameter(8, details == null ? null : details.detail())
        .executeUpdate();
  }
}
