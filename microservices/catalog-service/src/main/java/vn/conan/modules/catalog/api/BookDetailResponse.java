package vn.conan.modules.catalog.api;

import java.util.List;

public record BookDetailResponse(
    int id, String title, String author, String genre, String description, boolean active,
    List<VariantResponse> variants, String coverUrl, String previewJson) {}
