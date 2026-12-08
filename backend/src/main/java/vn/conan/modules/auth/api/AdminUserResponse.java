package vn.conan.modules.auth.api;

public record AdminUserResponse(
    String id, String email, String displayName, String role, boolean active) {}
