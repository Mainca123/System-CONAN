package vn.conan.modules.auth.api;

public record AdminCreateUserRequest(
    String email, String displayName, String password, String role) {}
