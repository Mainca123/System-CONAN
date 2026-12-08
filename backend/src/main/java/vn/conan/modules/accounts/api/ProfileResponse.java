package vn.conan.modules.accounts.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import vn.conan.modules.address.api.AddressDetails;

public record ProfileResponse(String displayName, String phone, String address,
    @JsonInclude(JsonInclude.Include.NON_NULL) AddressDetails addressDetails) {}
