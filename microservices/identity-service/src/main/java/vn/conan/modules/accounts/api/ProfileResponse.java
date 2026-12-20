package vn.conan.modules.accounts.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import vn.conan.common.internal.AddressDetails;

public record ProfileResponse(String displayName, String phone, String address,
    @JsonInclude(JsonInclude.Include.NON_NULL) AddressDetails addressDetails) {}
