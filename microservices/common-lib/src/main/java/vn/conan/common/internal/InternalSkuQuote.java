package vn.conan.common.internal;

public record InternalSkuQuote(int skuId, int bookId, String title, String genre, String format, int listPrice,
    int effectivePrice, int discountAmount, Integer promotionCampaignId, String promotionName,
    int available, int reserved, int stock, int volume, int regularPrice) {}
