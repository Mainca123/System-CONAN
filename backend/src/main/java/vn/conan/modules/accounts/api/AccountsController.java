package vn.conan.modules.accounts.api;

import vn.conan.common.security.CurrentUser;

import io.quarkus.security.Authenticated;
import jakarta.inject.Inject;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import vn.conan.modules.accounts.application.AccountService;

@Path("/api/accounts/me")
@Authenticated
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Tag(name = "Accounts")
public class AccountsController {
  private final AccountService accounts;
  private final CurrentUser user;

  @Inject
  public AccountsController(AccountService accounts, CurrentUser user) {
    this.accounts = accounts;
    this.user = user;
  }

  @GET
  public ProfileResponse get() {
    return accounts.get(user.subject(), user.username());
  }

  @PUT
  public ProfileResponse save(ProfileRequest request) {
    return accounts.save(user.subject(), request);
  }
}
