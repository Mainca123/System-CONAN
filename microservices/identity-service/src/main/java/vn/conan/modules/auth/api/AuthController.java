package vn.conan.modules.auth.api;

import io.quarkus.security.Authenticated;
import io.vertx.core.http.HttpServerRequest;
import jakarta.inject.Inject;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.NewCookie;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import vn.conan.modules.identity.config.AppConfig;
import vn.conan.modules.auth.security.AuthThrottle;
import vn.conan.common.security.CurrentUser;
import vn.conan.modules.auth.security.SessionToken;
import vn.conan.modules.auth.application.AuthService;

@Path("/api/auth")
@Consumes(MediaType.APPLICATION_JSON)
@Produces(MediaType.APPLICATION_JSON)
@Tag(name = "Authentication")
public class AuthController {
  @Inject AuthService auth;
  @Inject AuthThrottle throttle;
  @Inject CurrentUser user;
  @Inject HttpServerRequest http;
  @Inject AppConfig config;

  @POST
  @Path("/register")
  public Response register(RegistrationRequest request, @CookieParam(SessionToken.COOKIE) String previousToken) {
    throttle.check(http.remoteAddress().host(), true);
    return session(Response.Status.CREATED, auth.register(request, previousToken));
  }

  @POST
  @Path("/login")
  public Response login(LoginRequest request, @CookieParam(SessionToken.COOKIE) String previousToken) {
    throttle.check(http.remoteAddress().host(), false);
    return session(Response.Status.OK, auth.login(request, previousToken));
  }

  @GET
  @Path("/me")
  @Authenticated
  public Response me() {
    return Response.ok(user.view()).header("Cache-Control", "no-store").build();
  }

  @POST
  @Path("/logout")
  public Response logout(@CookieParam(SessionToken.COOKIE) String token) {
    auth.logout(token);
    return Response.noContent().cookie(cookie("", 0)).header("Cache-Control", "no-store").build();
  }

  @POST
  @Path("/forgot-password")
  public MessageResponse forgotPassword(ForgotPasswordRequest request) {
    throttle.check(http.remoteAddress().host(), true);
    return auth.requestPasswordReset(request);
  }

  @POST
  @Path("/reset-password")
  public MessageResponse resetPassword(ResetPasswordRequest request) {
    throttle.check(http.remoteAddress().host(), false);
    return auth.resetPassword(request);
  }

  private Response session(Response.Status status, AuthService.Grant grant) {
    return Response.status(status).entity(grant.user())
        .cookie(cookie(grant.token(), (int) config.auth().sessionLifetime().toSeconds()))
        .header("Cache-Control", "no-store")
        .build();
  }

  private NewCookie cookie(String token, int maxAge) {
    return new NewCookie.Builder(SessionToken.COOKIE).value(token).path("/api")
        .maxAge(maxAge).httpOnly(true).secure(config.auth().cookieSecure() || http.isSSL())
        .sameSite(NewCookie.SameSite.LAX).build();
  }
}
