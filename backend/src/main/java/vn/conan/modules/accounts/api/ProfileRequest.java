package vn.conan.modules.accounts.api;

import vn.conan.modules.address.api.AddressDetails;

public record ProfileRequest(
    String displayName, String phone, String address, AddressDetails addressDetails) {
  public ProfileRequest(String displayName, String phone, String address) {
    this(displayName, phone, address, null);
  }
}
