package vn.conan.modules.accounts.application;

import static vn.conan.common.domain.Validation.required;
import static vn.conan.common.domain.Validation.validPhone;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import vn.conan.common.domain.BusinessException;
import vn.conan.modules.address.api.AddressDetails;
import vn.conan.modules.accounts.api.ProfileRequest;
import vn.conan.modules.accounts.api.ProfileResponse;
import vn.conan.modules.accounts.infrastructure.AccountMapper;
import vn.conan.modules.accounts.infrastructure.AccountRepository;
import vn.conan.modules.address.application.AddressService;

@ApplicationScoped
public class AccountServiceImpl implements AccountService {
  private final AccountRepository profiles;
  private final AccountMapper mapper;
  private final AddressService addresses;

  @Inject
  public AccountServiceImpl(AccountRepository profiles, AccountMapper mapper, AddressService addresses) {
    this.profiles = profiles;
    this.mapper = mapper;
    this.addresses = addresses;
  }

  @Override
  public ProfileResponse get(String subject, String username) {
    return profiles.findByIdOptional(subject).map(mapper::toResponse).orElseGet(
        () -> new ProfileResponse(username == null || username.length() > 100 ? "" : username, "", "", null));
  }

  @Override
  @Transactional
  public ProfileResponse save(String subject, ProfileRequest request) {
    if (request == null) throw new BusinessException(400, "Vui lòng nhập thông tin tài khoản");
    String name = required(request.displayName(), 100);
    String phone = request.phone() == null ? "" : request.phone().strip();
    String address = request.address() == null ? "" : request.address().strip();
    if (!phone.isEmpty() && !validPhone(phone)) {
      throw new BusinessException(400, "Số điện thoại không hợp lệ");
    }
    AddressDetails details = request.addressDetails();
    if (details != null) {
      boolean completeDetails = hasText(details.provinceCode())
          && hasText(details.wardCode())
          && hasText(details.detail());
      if (completeDetails || address.isEmpty()) {
        var resolved = addresses.resolve(details);
        details = resolved.details();
        address = resolved.formatted();
      } else {
        // A partial structured address must not overwrite a usable legacy address.
        details = null;
      }
    }
    if (address.length() > 300) throw new BusinessException(400, "Địa chỉ tối đa 300 ký tự");
    profiles.save(subject, name, phone, address, details);
    return new ProfileResponse(name, phone, address, details);
  }

  private static boolean hasText(String value) {
    return value != null && !value.isBlank();
  }
}
