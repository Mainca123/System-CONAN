package vn.conan.modules.assistant.domain;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import vn.conan.modules.assistant.api.AssistantAction;
import vn.conan.modules.assistant.api.AssistantResponse;
import vn.conan.modules.catalog.api.BookDetailResponse;
import vn.conan.modules.catalog.api.VariantResponse;

/**
 * Pure domain post-response grounding policy: overrides prices/stock from live catalog,
 * drops inactive/missing books, and corrects stale price numbers in text.
 */
public final class RagGroundingPolicy {
  private static final Pattern PRICE_MENTION = Pattern.compile("(\\d{1,3}(?:[.,]\\d{3})+)\\s*(?:đ|vnd|d)\\b", Pattern.CASE_INSENSITIVE);

  private RagGroundingPolicy() {}

  public static AssistantResponse ground(
      AssistantResponse response,
      List<BookDetailResponse> liveCatalog) {
    if (response == null) return null;
    if (liveCatalog == null || liveCatalog.isEmpty()) return response;

    List<AssistantAction> rawActions = response.actions() == null ? List.of() : response.actions();
    List<AssistantAction> groundedActions = new ArrayList<>();
    Set<String> groundedSources = new LinkedHashSet<>(response.sources() == null ? List.of() : response.sources());
    List<String> notes = new ArrayList<>();

    for (AssistantAction action : rawActions) {
      if (action == null) continue;
      if ("OPEN_BOOK".equals(action.type()) && action.bookId() != null) {
        BookDetailResponse live = findActiveBook(action.bookId(), liveCatalog);
        if (live == null) {
          notes.add("Một đầu sách gợi ý hiện đã ngừng kinh doanh.");
          continue;
        }
        groundedActions.add(AssistantAction.openBook(live.id(), live.title()));
        groundedSources.add("Danh mục · Bộ #" + live.id());
      } else if ("ADD_TO_CART".equals(action.type()) && action.bookId() != null && action.variantId() != null) {
        BookDetailResponse live = findActiveBook(action.bookId(), liveCatalog);
        if (live == null) {
          notes.add("Một đầu sách gợi ý hiện đã ngừng kinh doanh.");
          continue;
        }
        VariantResponse variant = findVariant(action.variantId(), live);
        if (variant == null || variant.available() <= 0) {
          notes.add(live.title() + " hiện đã tạm hết hàng.");
          continue;
        }
        int qty = Math.max(1, Math.min(action.quantity() == null ? 1 : action.quantity(), Math.min(99, variant.available())));
        groundedActions.add(AssistantAction.addToCart(
            live.id(), live.title(), variant.id(), variant.volume(),
            variant.edition(), variant.price(), variant.available(), qty));
        groundedSources.add("API danh mục · Bộ #" + live.id());
      } else {
        groundedActions.add(action);
      }
    }

    String answer = groundPriceText(response.answer(), groundedActions, liveCatalog, notes);
    if (!notes.isEmpty()) {
      answer = answer + "\n\n(" + String.join(" ", notes) + ")";
    }

    String mode = response.mode();
    if ("action".equals(mode) && groundedActions.isEmpty() && !rawActions.isEmpty()) {
      mode = "rag";
    }
    return new AssistantResponse(answer, List.copyOf(groundedSources), mode, List.copyOf(groundedActions));
  }

  private static String groundPriceText(
      String answer,
      List<AssistantAction> groundedActions,
      List<BookDetailResponse> liveCatalog,
      List<String> notes) {
    if (answer == null || answer.isBlank()) return answer;
    BookDetailResponse targetBook = resolveMentionedBook(answer, groundedActions, liveCatalog);
    if (targetBook == null || targetBook.variants().isEmpty()) return answer;

    int minLivePrice = targetBook.variants().stream().mapToInt(VariantResponse::price).min().orElse(-1);
    int maxLivePrice = targetBook.variants().stream().mapToInt(VariantResponse::price).max().orElse(-1);
    if (minLivePrice <= 0) return answer;

    Set<Integer> validPrices = new LinkedHashSet<>();
    for (VariantResponse v : targetBook.variants()) {
      validPrices.add(v.price());
      if (v.listPrice() != null) validPrices.add(v.listPrice());
    }

    Matcher m = PRICE_MENTION.matcher(answer);
    StringBuffer sb = new StringBuffer();
    boolean replaced = false;
    while (m.find()) {
      String digits = m.group(1).replaceAll("[.,]", "");
      try {
        int mentioned = Integer.parseInt(digits);
        if (!validPrices.contains(mentioned) && Math.abs(mentioned - minLivePrice) > 1) {
          String formatted = String.format(Locale.ROOT, "%,d đ", minLivePrice).replace(',', '.');
          m.appendReplacement(sb, Matcher.quoteReplacement(formatted));
          replaced = true;
          continue;
        }
      } catch (NumberFormatException ignored) {
        // Ignore unparseable numbers
      }
      m.appendReplacement(sb, Matcher.quoteReplacement(m.group(0)));
    }
    m.appendTail(sb);
    if (replaced && minLivePrice == maxLivePrice) {
      notes.add("Giá đã được đồng bộ trực tiếp từ hệ thống.");
    }
    return sb.toString();
  }

  private static BookDetailResponse resolveMentionedBook(
      String answer,
      List<AssistantAction> actions,
      List<BookDetailResponse> liveCatalog) {
    for (AssistantAction a : actions) {
      if (a.bookId() != null) {
        BookDetailResponse found = findActiveBook(a.bookId(), liveCatalog);
        if (found != null) return found;
      }
    }
    String lower = answer.toLowerCase(Locale.ROOT);
    BookDetailResponse matched = null;
    for (BookDetailResponse book : liveCatalog) {
      if (book.active() && book.title() != null && lower.contains(book.title().toLowerCase(Locale.ROOT))) {
        if (matched != null) return null; // ambiguous multiple books
        matched = book;
      }
    }
    return matched;
  }

  private static BookDetailResponse findActiveBook(int bookId, List<BookDetailResponse> liveCatalog) {
    for (BookDetailResponse b : liveCatalog) {
      if (b.id() == bookId && b.active()) return b;
    }
    return null;
  }

  private static VariantResponse findVariant(int variantId, BookDetailResponse book) {
    for (VariantResponse v : book.variants()) {
      if (v.id() == variantId) return v;
    }
    return null;
  }
}
