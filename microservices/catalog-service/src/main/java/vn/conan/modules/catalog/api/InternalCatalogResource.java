package vn.conan.modules.catalog.api;

import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import java.time.Instant;
import java.util.*;
import vn.conan.common.internal.*;
import vn.conan.common.security.InternalEndpoint;
import vn.conan.modules.catalog.application.*;
import vn.conan.modules.catalog.infrastructure.*;
import static vn.conan.modules.catalog.application.ReservationService.Action.*;

@Path("/internal/catalog")
@InternalEndpoint
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class InternalCatalogResource {
  @Inject ReservationService stock;
  @Inject CatalogService catalog;
  @Inject SkuRepository skus;
  @Inject CatalogRepository books;
  @Inject PromotionCampaignRepository promotions;

  @POST @Path("quote")
  public InternalCatalogQuoteResponse quote(InternalCatalogQuoteRequest r) { return stock.quote(r == null ? null : r.items()); }
  @POST @Path("reserve")
  public InternalReserveResponse reserve(InternalReserveRequest r) { return stock.reserve(r); }
  @POST @Path("commit")
  public Map<String,Boolean> commit(InternalStockMutationRequest r) { stock.mutate(COMMIT, r); return Map.of("ok", true); }
  @POST @Path("release")
  public Map<String,Boolean> release(InternalStockMutationRequest r) { stock.mutate(RELEASE, r); return Map.of("ok", true); }
  @POST @Path("restock")
  public Map<String,Boolean> restock(InternalStockMutationRequest r) { stock.mutate(RESTOCK, r); return Map.of("ok", true); }

  @GET @Path("books-for-rag") @Transactional
  public List<CatalogBook> forRag() {
    return catalog.list().stream().map(b -> toBook(catalog.detail(b.id()))).toList();
  }

  public static CatalogBook toBook(BookDetailResponse book) {
    var variants = book.variants().stream().map(v -> new CatalogBook.Variant(v.id(), v.volume(), v.edition(),
        v.listPrice(), v.price(), v.salePercent(), v.listPrice() - v.price(),
        v.promotion() == null ? null : v.promotion().name(), v.onHand(), v.held(), v.available())).toList();
    var prices = variants.stream().mapToInt(CatalogBook.Variant::price).summaryStatistics();
    return new CatalogBook(book.id(), book.title(), book.author(), book.genre(), book.description(),
        variants.isEmpty() ? null : prices.getMin(), variants.isEmpty() ? null : prices.getMax(),
        variants.stream().map(CatalogBook.Variant::effectivePrice).min(Integer::compare).orElse(null),
        variants.stream().anyMatch(v -> v.discountAmount() > 0), variants);
  }

  @GET @Path("summary") @Transactional
  public CatalogSummaryResponse summary() {
    var rows = skus.listActiveBookVariants();
    var low = rows.stream().filter(s -> s.getAvailable() > 0 && s.getAvailable() <= 5)
        .map(s -> new CatalogSummaryResponse.LowStockItem(s.getBook().getId(), s.getId(),
            s.getBook().getTitle(), s.getEdition(), s.getAvailable())).toList();
    return new CatalogSummaryResponse(books.count("active", true), rows.size(),
        rows.stream().filter(s -> s.getAvailable() == 0).count(), low.size(),
        promotions.findRunningWithTargets(Instant.now()).size(), low);
  }
}
