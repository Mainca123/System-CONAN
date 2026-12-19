package vn.conan.modules.assistant.api;

import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import vn.conan.common.security.CurrentUser;
import vn.conan.modules.assistant.application.AdminBusinessAssistantService;

@Path("/api/admin/assistant")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RolesAllowed("admin")
@Tag(name = "Admin Business Assistant")
public class AdminBusinessAssistantController {
  private final AdminBusinessAssistantService businessAssistant;
  private final CurrentUser currentUser;

  @Inject
  public AdminBusinessAssistantController(
      AdminBusinessAssistantService businessAssistant,
      CurrentUser currentUser) {
    this.businessAssistant = businessAssistant;
    this.currentUser = currentUser;
  }

  @POST
  @Path("/ask")
  public BusinessAssistantResponse ask(@Valid BusinessAssistantRequest request) {
    return businessAssistant.ask(currentUser.subject(), request == null ? null : request.question());
  }
}
