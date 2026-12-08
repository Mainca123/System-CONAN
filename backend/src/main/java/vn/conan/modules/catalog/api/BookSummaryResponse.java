package vn.conan.modules.catalog.api;

public record BookSummaryResponse(
    int id, String title, String author, String genre, String description, boolean active,
    Integer price, long available) {}
