package vn.conan.modules.catalog.application;

import java.util.List;
import vn.conan.modules.catalog.api.GenreRequest;
import vn.conan.modules.catalog.api.GenreResponse;

public interface GenreService {
  List<GenreResponse> listPublic();

  List<GenreResponse> listAll();

  GenreResponse create(GenreRequest request);

  GenreResponse update(int id, GenreRequest request);

  GenreResponse setActive(int id, boolean active);

  void delete(int id);
}
