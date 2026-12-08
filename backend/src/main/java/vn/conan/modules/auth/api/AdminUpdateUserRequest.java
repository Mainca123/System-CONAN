package vn.conan.modules.auth.api;

public record AdminUpdateUserRequest(String displayName, String role, Boolean active) {}
