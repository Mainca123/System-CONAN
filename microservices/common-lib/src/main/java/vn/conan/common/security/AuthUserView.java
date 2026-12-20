package vn.conan.common.security;

public record AuthUserView(String id, String email, String displayName, String role) {}
