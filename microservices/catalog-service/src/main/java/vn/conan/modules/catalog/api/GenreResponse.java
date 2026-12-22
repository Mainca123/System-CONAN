package vn.conan.modules.catalog.api;

import java.time.Instant;

public record GenreResponse(
    int id,
    String name,
    String description,
    boolean active,
    long bookCount,
    Instant createdAt,
    Instant updatedAt) {}
