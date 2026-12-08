package vn.conan.modules.assistant.api;

import io.vertx.core.http.HttpServerRequest;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import vn.conan.modules.assistant.application.AssistantService;

@Path("/api/assistant")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Tag(name = "Assistant")
public class AssistantController {
  private final AssistantService assistant;
  private final HttpServerRequest http;

  @Inject
  public AssistantController(AssistantService assistant, HttpServerRequest http) {
    this.assistant = assistant;
    this.http = http;
  }

  @POST
  @Path("/ask")
  public AssistantResponse ask(@Valid QuestionRequest request) {
    String client = http.remoteAddress() == null ? "local" : http.remoteAddress().host();
    if (request == null) {
      return assistant.ask(client, null, List.of());
    }
    return assistant.ask(client, request.question(), request.history());
  }

  @GET
  @Path("/settings")
  @RolesAllowed("admin")
  public AiSettingsResponse getSettings() {
    return assistant.getSettings();
  }

  @PUT
  @Path("/settings")
  @RolesAllowed("admin")
  public AiSettingsResponse updateSettings(@Valid AiSettingsRequest request) {
    return assistant.updateSettings(request);
  }

  @GET
  @Path("/documents")
  @RolesAllowed("admin")
  public List<DocumentResponse> documents() {
    return assistant.documents();
  }

  @POST
  @Path("/documents")
  @RolesAllowed("admin")
  public DocumentIdResponse add(@Valid DocumentRequest request) {
    return assistant.add(request);
  }

  @PUT
  @Path("/documents/{id}")
  @RolesAllowed("admin")
  public void edit(@PathParam("id") String id, @Valid DocumentRequest request) {
    assistant.edit(id, request);
  }

  @DELETE
  @Path("/documents/{id}")
  @RolesAllowed("admin")
  public void remove(@PathParam("id") String id) {
    assistant.remove(id);
  }
}
