package vn.conan.modules.address.application;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.util.ArrayList;
import java.util.List;
import vn.conan.common.domain.BusinessException;
import vn.conan.common.internal.AddressDetails;
import vn.conan.modules.address.api.ProvinceResponse;
import vn.conan.modules.address.api.WardResponse;
import vn.conan.modules.address.infrastructure.LocalitySuggestions;
import vn.conan.modules.address.infrastructure.VietnamAddressDirectory;

@ApplicationScoped
public class AddressServiceImpl implements AddressService {
  @Inject VietnamAddressDirectory directory;
  @Inject LocalitySuggestions suggestions;

  @Override
  public List<ProvinceResponse> provinces() {
    return directory.provinces();
  }

  @Override
  public List<WardResponse> wards(String provinceCode) {
    if (directory.province(provinceCode) == null) {
      throw new BusinessException(404, "Không tìm thấy tỉnh/thành.");
    }
    if (!"01".equals(provinceCode)) {
      throw new IllegalStateException("Lỗi tải danh mục xã/phường cho mã tỉnh " + provinceCode);
    }
    return directory.wards(provinceCode);
  }

  @Override
  public List<String> localities(String wardCode) {
    if (directory.ward(wardCode) == null) throw new BusinessException(404, "Không tìm thấy xã/phường.");
    return suggestions.find(wardCode);
  }

  @Override
  public ResolvedAddress resolve(AddressDetails details) {
    if (details == null) throw new BusinessException(400, "Vui lòng nhập địa chỉ giao hàng.");

    String provinceCode = clean(details.provinceCode());
    String wardCode = clean(details.wardCode());
    var province = directory.province(provinceCode);
    if (province == null) throw new BusinessException(400, "Hãy chọn tỉnh hoặc thành phố.");

    var ward = directory.ward(wardCode);
    if (ward == null || !province.code().equals(ward.provinceCode())) {
      throw new BusinessException(400, "Hãy chọn xã, phường hoặc đặc khu thuộc tỉnh/thành đã chọn.");
    }
    String locality = details.locality() == null ? "" : details.locality().strip();
    if (locality.length() > 80) {
      throw new BusinessException(400, "Tên thôn hoặc tổ dân phố tối đa 80 ký tự.");
    }
    String detail = clean(details.detail());
    if (detail.isEmpty()) throw new BusinessException(400, "Vui lòng nhập địa chỉ chi tiết.");
    if (detail.length() > 150) {
      throw new BusinessException(400, "Địa chỉ chi tiết tối đa 150 ký tự.");
    }
    var parts = new ArrayList<String>();
    parts.add(detail);
    if (!locality.isEmpty()) parts.add(locality);
    parts.addAll(List.of(ward.name(), province.name()));
    String formatted = String.join(", ", parts);
    if (formatted.length() > 300) {
      throw new BusinessException(400, "Địa chỉ giao hàng tối đa 300 ký tự.");
    }
    return new ResolvedAddress(new AddressDetails(province.code(), ward.code(), locality, detail), formatted);
  }

  private static String clean(String value) {
    return value == null ? "" : value.strip();
  }
}
