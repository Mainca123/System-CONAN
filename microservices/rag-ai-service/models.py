from typing import Annotated, Literal, Self

from pydantic import AliasChoices, BaseModel, ConfigDict, Field, PositiveInt, StringConstraints, model_validator

Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=180)]
Nonnegative = Annotated[int, Field(ge=0)]


class Turn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(validation_alias=AliasChoices("content", "text"), max_length=16000)


class Question(BaseModel):
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=600)] = Field(
        validation_alias=AliasChoices("question", "message", "query"))
    history: list[Turn] = Field(default_factory=list, max_length=12)


class Document(BaseModel):
    title: Title
    source: str = Field(default="Nhà sách Conan", max_length=240)
    body: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=12000)] = Field(
        validation_alias=AliasChoices("body", "content"))


class SettingsUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    enabled: bool = Field(default=True, validation_alias=AliasChoices("enabled", "ragEnabled"))
    apiUrl: str = Field(default="", max_length=500, validation_alias=AliasChoices("apiUrl", "llmApiUrl"))
    apiKey: str = Field(default="", max_length=500, repr=False, validation_alias=AliasChoices("apiKey", "llmApiKey"))
    model: str = Field(default="", max_length=120, validation_alias=AliasChoices("model", "llmModel"))
    provider: Literal["openai", "ollama", "mock"] = "openai"
    ollamaUrl: str = Field(default="", max_length=500)
    ollamaModel: str = Field(default="", max_length=120)
    temperature: float = Field(default=0.2, ge=0, le=1.5)
    maxTokens: int = Field(default=500, ge=64, le=2000)
    systemNote: str = Field(default="", max_length=2000)


class Variant(BaseModel):
    id: PositiveInt
    format: str = Field(default="", validation_alias=AliasChoices("format", "edition"), max_length=180)
    volume: PositiveInt | None = None
    price: Nonnegative
    listPrice: Nonnegative | None = None
    effectivePrice: Nonnegative | None = None
    available: Nonnegative | None = Field(default=None, validation_alias=AliasChoices("available", "availableStock"))
    stock: Nonnegative | None = Field(default=None, validation_alias=AliasChoices("stock", "on_hand"))
    reserved: Nonnegative = Field(default=0, validation_alias=AliasChoices("reserved", "held"))
    salePercent: float | None = None
    discountAmount: Nonnegative | None = None
    promotionName: str | None = None
    promotion: dict | None = None

    @property
    def cost(self):
        return self.price if self.effectivePrice is None else self.effectivePrice

    @property
    def original_price(self):
        # Catalog events use price/effectivePrice. Direct card sync can use listPrice/price.
        return self.price if self.listPrice is None else self.listPrice

    @property
    def remaining(self):
        if self.available is not None:
            return self.available
        return None if self.stock is None else max(0, self.stock - self.reserved)

    @property
    def promoted(self):
        return bool(self.promotion or self.promotionName or self.salePercent or self.discountAmount
                    or self.cost < self.original_price)


class Book(BaseModel):
    id: PositiveInt = Field(validation_alias=AliasChoices("id", "bookId"))
    title: Title
    author: str = ""
    genre: str = ""
    description: str = ""
    active: bool = True
    demo: bool = False
    minPrice: Nonnegative | None = None
    minEffectivePrice: Nonnegative | None = None
    hasPromotion: bool = False
    variants: list[Variant] = Field(default_factory=list)

    @model_validator(mode="after")
    def distinct_variants(self) -> Self:
        if len({v.id for v in self.variants}) != len(self.variants):
            raise ValueError("Duplicate variant IDs")
        return self

    @property
    def text(self):
        editions = " ".join(dict.fromkeys(v.format for v in self.variants))
        return f"{self.title} {self.title} {self.author} {self.genre} {self.description} {editions}"
