package vn.conan.modules.address.application;

import java.util.List;
import vn.conan.modules.address.api.AddressDetails;
import vn.conan.modules.address.api.ProvinceResponse;
import vn.conan.modules.address.api.WardResponse;

public interface AddressService {
  record ResolvedAddress(AddressDetails details, String formatted) {}

  ResolvedAddress resolve(AddressDetails details);

  List<ProvinceResponse> provinces();

  List<WardResponse> wards(String provinceCode);

  List<String> localities(String wardCode);
}
