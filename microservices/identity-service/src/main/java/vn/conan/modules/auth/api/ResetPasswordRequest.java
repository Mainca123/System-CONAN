package vn.conan.modules.auth.api;

public record ResetPasswordRequest(String email, String code, String newPassword) {}
