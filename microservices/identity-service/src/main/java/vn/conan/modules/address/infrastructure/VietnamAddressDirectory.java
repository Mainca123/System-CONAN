package vn.conan.modules.address.infrastructure;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.io.IOException;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import vn.conan.modules.address.api.ProvinceResponse;
import vn.conan.modules.address.api.WardResponse;

@ApplicationScoped
public class VietnamAddressDirectory {
  private record Dataset(List<ProvinceResponse> provinces, List<WardResponse> wards) {}

  private final Map<String, ProvinceResponse> provinces;
  private final Map<String, WardResponse> wards;
  private final Map<String, List<WardResponse>> wardsByProvince;

  @Inject
  public VietnamAddressDirectory(ObjectMapper json) {
    try (var input = VietnamAddressDirectory.class.getResourceAsStream("/address/vietnam.json")) {
      if (input == null) throw new IllegalStateException("Vietnam address catalog is missing");
      var data = json.readValue(input, Dataset.class);
      provinces = data.provinces().stream()
          .collect(Collectors.toUnmodifiableMap(ProvinceResponse::code, Function.identity()));
      wards = data.wards().stream()
          .collect(Collectors.toUnmodifiableMap(WardResponse::code, Function.identity()));
      wardsByProvince = data.wards().stream().collect(Collectors.groupingBy(
          WardResponse::provinceCode, Collectors.toUnmodifiableList()));
    } catch (IOException e) {
      throw new IllegalStateException("Cannot read Vietnam address catalog", e);
    }
  }

  public ProvinceResponse province(String code) {
    return code == null ? null : provinces.get(code);
  }

  public WardResponse ward(String code) {
    return code == null ? null : wards.get(code);
  }

  public List<ProvinceResponse> provinces() {
    return provinces.values().stream().sorted(Comparator.comparing(ProvinceResponse::code)).toList();
  }

  public List<WardResponse> wards(String provinceCode) {
    return wardsByProvince.getOrDefault(provinceCode, List.of());
  }
}
