import { themeFor } from "./bookThemes";

function normalizeTitle(title) {
  return String(title || "").trim().replace(/\s+/g, " ").toLowerCase();
}

function previewText(value) {
  return typeof value === "string" ? value.trim() || undefined : undefined;
}

function cleanPreview(value) {
  const pages = Array.isArray(value?.pages) ? value.pages.slice(0, 5).map((page) => ({
    caption: previewText(page?.caption),
    dialogue: previewText(page?.dialogue),
    imageUrl: previewText(page?.imageUrl),
  })) : [];
  // Keep gaps so an edit to page 5 never moves it to page 1.
  while (pages.length && !Object.values(pages.at(-1)).some(Boolean)) pages.pop();
  return { chapter: previewText(value?.chapter), quote: previewText(value?.quote), pages };
}

export function parsePreview(json) {
  try {
    return cleanPreview(JSON.parse(json || "null"));
  } catch {
    return { pages: [] };
  }
}

export function serializePreview(value) {
  const { chapter, quote, pages } = cleanPreview(value);
  return chapter || quote || pages.length
    ? JSON.stringify({ chapter, quote, pages: pages.length ? pages : undefined })
    : null;
}

/**
 * Each book entry defines EXACTLY 5 manga pages (Trang 1..Trang 5),
 * paired into 3 spreads:
 *   Spread 1: Bìa lót | Trang 1
 *   Spread 2: Trang 2 | Trang 3
 *   Spread 3: Trang 4 | Trang 5 (with cliffhanger + Buy Now CTA)
 */
const MANGA_SCRIPTS = {
  "thư viện lúc không giờ": {
    chapter: "Chương 1 · Bức thư lúc 00:00",
    quote: "“Đừng bao giờ trả lời lá thư đề ngày của năm sau.”",
    pages: [
      {
        layout: "opener",
        panels: [
          { scene: "library", caption: "23:58 — Kho sách tầng hầm, Thư viện Cổ.", sfx: "TÍCH… TẮC…" },
          { scene: "letters", speaker: "Lâm", speech: "Lạ thật… tủ sách số 13 khóa kín mà sao có mùi giấy mới?", mood: "curious" },
          { scene: "glow", caption: "Đúng 00:00, một phong bì rơi ra từ gáy sách.", sfx: "SỘT SOẠT!" },
        ],
      },
      {
        layout: "split-top",
        panels: [
          { scene: "letters", speaker: "Lâm", speech: "Ngày gửi: 12/10/2027?! Nhưng hôm nay mới là năm 2026!" },
          { scene: "library", speaker: "Ông Khải", speech: "Cậu nhặt được rồi à? Đừng mở phong bì màu đỏ." },
          { scene: "glow", caption: "Trên dấu sáp in hình chiếc đồng hồ không có kim phút.", sfx: "RÙNG MÌNH" },
        ],
      },
      {
        layout: "split-bottom",
        panels: [
          { scene: "library", speaker: "Lâm", speech: "Trong thư viết tên tôi… và số ghế tôi đang ngồi!" },
          { scene: "letters", caption: "“Ngày mai 7 giờ sáng, đừng lên chuyến xe buýt số 09.”" },
          { scene: "glow", speaker: "Ông Khải", speech: "Chào mừng cậu đến ca trực lúc không giờ.", sfx: "KÉT—" },
        ],
      },
      {
        layout: "split-top",
        panels: [
          { scene: "glow", caption: "Cả dãy kệ tầng hầm bất ngờ sáng lên ánh đèn hổ phách.", sfx: "BỪNG!" },
          { scene: "library", speaker: "Lâm", speech: "Những cuốn sách kia… đang tự lật trang?!" },
          { scene: "letters", speaker: "Giọng lạ", speech: "Thủ thư mới, bạn còn 4 phút để tìm quyển số 0." },
        ],
      },
      {
        layout: "ending",
        panels: [
          { scene: "glow", caption: "Trên bàn trực hiện ra một chiếc chìa khóa bạc khắc tên Lâm.", sfx: "LENG KENG!" },
          { scene: "library", speaker: "Lâm", speech: "Nếu mình mở cánh cửa kho cuối hành lang… chuyện gì sẽ xảy ra?" },
        ],
      },
    ],
  },
  "chuyến tàu cuối hạ": {
    chapter: "Chương 1 · Sân ga mười tám tuổi",
    quote: "“Mười tám tuổi là chuyến tàu đi qua biển mà ai cũng muốn chậm lại một ga.”",
    pages: [
      {
        layout: "opener",
        panels: [
          { scene: "train", caption: "13:40 — Ga Huế, chuyến tàu SE7 hướng vào Nam.", sfx: "TU… TU…" },
          { scene: "sea", speaker: "An", speech: "Ngồi cứng mới nghe rõ tiếng ray tàu và ngửi thấy gió biển chứ!" },
          { scene: "camera", speaker: "Quân", speech: "Đứng yên nào — kiểu 01 của cuộn phim mùa hè!", sfx: "TÁCH!" },
        ],
      },
      {
        layout: "split-top",
        panels: [
          { scene: "train", caption: "Toa số 4 lắc lư nhịp nhàng qua đèo Hải Vân.", sfx: "CẤC-TÙNG…" },
          { scene: "sea", speaker: "An", speech: "Đẹp quá Quân ơi! Mặt biển Lăng Cô xanh như thủy tinh ấy!" },
          { scene: "camera", caption: "An mở sổ ký họa, phác nhanh bóng quạt trần và nắng chiều." },
        ],
      },
      {
        layout: "split-bottom",
        panels: [
          { scene: "sea", speaker: "Quân", speech: "Năm ngày nữa tớ ra Hà Nội, cậu vào Sài Gòn… mình còn viết thư không?" },
          { scene: "train", speaker: "An", speech: "Đồ ngốc! Tớ sẽ gửi tranh ký họa cho cậu mỗi tháng." },
          { scene: "camera", caption: "Tiếng loa thông báo tàu sắp dừng ga Đà Nẵng 10 phút.", sfx: "RÈ… RÈ…" },
        ],
      },
      {
        layout: "split-top",
        panels: [
          { scene: "train", caption: "Trên sân ga vắng, một cuốn sổ bìa xanh rơi bên ghế đá." },
          { scene: "letters", speaker: "An", speech: "Khoan đã Quân! Bên trong kẹp một bản đồ đường ray vẽ mực đỏ!" },
          { scene: "train", caption: "Còi tàu rúc gấp gáp báo sắp chuyển bánh!", sfx: "TU—TU!" },
        ],
      },
      {
        layout: "ending",
        panels: [
          { scene: "letters", caption: "Dòng chữ viết vội: “Đừng lên lại toa số 4 nếu muốn tìm người mất tích năm 2016.”" },
          { scene: "sea", speaker: "Quân", speech: "An ơi, cửa toa sắp đóng rồi — mình ở lại hay lên tàu đây?!" },
        ],
      },
    ],
  },
  "mật mã phố cổ": {
    chapter: "Chương 1 · Dấu phấn trên mái ngói",
    quote: "“Mỗi con phố cổ đều giấu một câu đố trên những bức tường rêu.”",
    pages: [
      {
        layout: "opener",
        panels: [
          { scene: "rooftop", caption: "Phố Hàng Bạc — Chiều mưa phùn đầu thu.", sfx: "TÍ TÁCH…" },
          { scene: "mystery", speaker: "Minh", speech: "Nhìn mái ngói nhà số 48 kìa! Có 3 hình thoi vẽ bằng phấn trắng!" },
          { scene: "letters", speaker: "Hà", speech: "Giống hệt ký hiệu trong cuốn nhật ký ông nội để lại!", sfx: "BẤT NGỜ!" },
        ],
      },
      {
        layout: "split-top",
        panels: [
          { scene: "rooftop", caption: "Ba đứa học sinh men theo ngõ nhỏ chỉ rộng một sải tay." },
          { scene: "mystery", speaker: "Khoa", speech: "Ở đầu ngõ có thêm mũi tên chỉ về phía đình cổ!" },
          { scene: "letters", speaker: "Minh", speech: "Đây không phải hình vẽ bậy — là tọa độ dẫn đường." },
        ],
      },
      {
        layout: "split-bottom",
        panels: [
          { scene: "mystery", caption: "Trước cổng đình, ông thợ khóa già ngước nhìn nhóm bạn." },
          { scene: "rooftop", speaker: "Ông thợ khóa", speech: "Các cháu đang tìm viên gạch khắc chữ Hán thứ bảy phải không?" },
          { scene: "letters", speaker: "Hà", speech: "Sao bác biết chuyện này?!", sfx: "KHỰNG!" },
        ],
      },
      {
        layout: "split-top",
        panels: [
          { scene: "letters", caption: "Dưới chân cột gỗ lim lộ ra một khe đồng hẹp vừa chiếc chìa." },
          { scene: "mystery", speaker: "Minh", speech: "Ghép 3 ký hiệu mái ngói lại… nó tạo thành dãy số 1-9-5-4!" },
          { scene: "glow", caption: "Một tiếng lách cách vang lên từ bên trong hốc tường.", sfx: "CẠCH!" },
        ],
      },
      {
        layout: "ending",
        panels: [
          { scene: "mystery", caption: "Bên trong hộp thiếc cũ chỉ có một tấm ảnh đen trắng… chụp chính ngôi trường của họ." },
          { scene: "rooftop", speaker: "Hà", speech: "Chờ đã… bóng người đứng ở góc ảnh vừa mới đi ngang qua chúng ta lúc nãy!" },
        ],
      },
    ],
  },
  "đường đua sao băng": {
    chapter: "Chương 1 · Vòng cua gió ngược",
    quote: "“Không ai về đích một mình trên con dốc mười phần trăm.”",
    pages: [
      {
        layout: "opener",
        panels: [
          { scene: "bike", caption: "05:30 — Dốc đèo Ngoại Ô, 3 ngày trước giải trẻ toàn quốc.", sfx: "VÙ—VÙ!" },
          { scene: "sports", speaker: "Huy", speech: "Đạp nhanh lên! Gió ngược thế này mà tách đoàn là hụt hơi ngay!" },
          { scene: "bike", speaker: "Đức", speech: "Để tớ kéo gió phía trước 500 mét nữa!", sfx: "RÈT!" },
        ],
      },
      {
        layout: "split-top",
        panels: [
          { scene: "sports", caption: "Đồng hồ tốc độ chạm mốc 46 km/h trên đoạn đường nghiêng." },
          { scene: "bike", speaker: "HLV Sơn", speech: "Đội Sao Băng! Nhịp chân còn lệch nhau kìa — giữ cự ly bánh xe!" },
          { scene: "sports", speaker: "Phong", speech: "Chết rồi… dây xích của tớ vừa trượt một nấc!" },
        ],
      },
      {
        layout: "split-bottom",
        panels: [
          { scene: "bike", speaker: "Huy", speech: "Đừng phanh gấp! Dạt sang trái, Đức chắn gió cho Phong!" },
          { scene: "sports", caption: "Cả ba tay đua đổi đội hình chỉ trong 2 giây sát mép cua.", sfx: "XOẸT!" },
          { scene: "bike", speaker: "Phong", speech: "Cảm ơn hai cậu… tớ vào lại số được rồi!" },
        ],
      },
      {
        layout: "split-top",
        panels: [
          { scene: "sports", caption: "Phía trước xuất hiện áo vàng của đội đương kim vô địch Sấm Sét." },
          { scene: "bike", speaker: "Đội trưởng đối thủ", speech: "Đội tân binh mà dám tập cung đường này sao? Thử bám đuôi xem!" },
          { scene: "sports", caption: "Khoảng cách lập tức bị kéo giãn 30 mét.", sfx: "VÚT!" },
        ],
      },
      {
        layout: "ending",
        panels: [
          { scene: "bike", speaker: "Huy", speech: "Đức, Phong — chiến thuật Sao Băng! Tới khúc cua cuối mình tung nước rút!" },
          { scene: "sports", caption: "Ba bóng xe lao vút vào ánh bình minh vừa ló rạng sau đỉnh đèo.", sfx: "XÉ GIÓ!" },
        ],
      },
    ],
  },
  "khu vườn trên mây": {
    chapter: "Chương 1 · Hạt giống biết bay",
    quote: "“Có những khu vườn chỉ nảy mầm khi bạn dám thả tay lên trời.”",
    pages: [
      {
        layout: "opener",
        panels: [
          { scene: "sky", caption: "Sân thượng tầng 9 — Nơi ông nội để lại nhà kính bằng đồng.", sfx: "VI VU…" },
          { scene: "garden", speaker: "Mây", speech: "Ủa? Hạt bồ công anh này… sao lại phát sáng màu xanh biếc?!" },
          { scene: "glow", caption: "Vừa chạm nước tưới, hạt giống khẽ nhấc bổng khỏi lòng bàn tay.", sfx: "LẤP LÁNH!" },
        ],
      },
      {
        layout: "split-top",
        panels: [
          { scene: "sky", speaker: "Mây", speech: "Đứng lại đã! Nó đang bay lên đám mây phía trên mái nhà!" },
          { scene: "garden", caption: "Một chiếc thang dây kết từ rễ cây bất ngờ thả xuống từ tầng mây.", sfx: "RÀO RÀO…" },
          { scene: "glow", speaker: "Chim Sứ", speech: "Người làm vườn mới, khu vườn trên cao đang chờ bạn tưới nước." },
        ],
      },
      {
        layout: "split-bottom",
        panels: [
          { scene: "sky", caption: "Bước qua lớp sương trắng là cả một đảo hoa trôi lơ lửng." },
          { scene: "garden", speaker: "Mây", speech: "Hoa hướng dương ở đây xoay theo… ánh trăng?!" },
          { scene: "glow", speaker: "Chim Sứ", speech: "Nhưng cây Mây Cổ ở trung tâm đang bắt đầu héo úa rồi." },
        ],
      },
      {
        layout: "split-top",
        panels: [
          { scene: "garden", caption: "Những cánh hoa thủy tinh rơi xuống vỡ tan thành hạt mưa." },
          { scene: "sky", speaker: "Mây", speech: "Nếu cây cổ thụ tàn lụi thì cả khu vườn này sẽ tan biến sao?" },
          { scene: "glow", speaker: "Chim Sứ", speech: "Chỉ hạt giống trong túi áo cậu mới cứu được nó trước hoàng hôn." },
        ],
      },
      {
        layout: "ending",
        panels: [
          { scene: "sky", caption: "Bầu trời bỗng tối sầm — một cơn gió đen đang tiến thẳng về đảo hoa!", sfx: "ẦM ẦM!" },
          { scene: "garden", speaker: "Mây", speech: "Mình nhất định sẽ giữ khu vườn này sống lại!" },
        ],
      },
    ],
  },
};

function buildDynamicManga(book) {
  const title = book?.title || "Bộ truyện mới";
  const author = book?.author || "Tác giả";
  const genre = book?.genre || "Truyện tranh";
  const desc = book?.description || "Một hành trình bất ngờ bắt đầu từ khoảnh khắc đầu tiên.";
  const { scene } = themeFor(book);
  const altScene = scene === "sports" ? "bike" : scene === "mystery" ? "rooftop" : scene === "adventure" ? "sea" : scene === "slice" ? "train" : "glow";

  return {
    chapter: "Chương 1 · Khởi đầu bất ngờ",
    quote: `“${desc}”`,
    pages: [
      {
        layout: "opener",
        panels: [
          { scene, caption: `${title} — Mở màn câu chuyện.`, sfx: "VÙ…" },
          { scene: altScene, speaker: "Nhân vật chính", speech: "Chuyện này không thể là trùng hợp được… mọi thứ bắt đầu ngay từ hôm nay!" },
          { scene, caption: desc, sfx: "TÍCH TẮC!" },
        ],
      },
      {
        layout: "split-top",
        panels: [
          { scene: altScene, speaker: "Bạn đồng hành", speech: "Cậu chắc chắn muốn đi tiếp chứ? Phía trước không có đường quay lại đâu." },
          { scene, speaker: "Nhân vật chính", speech: "Chắc chắn! Nếu bỏ qua bây giờ, chúng ta sẽ hối hận cả đời." },
          { scene: altScene, caption: "Một manh mối mới vừa xuất hiện ngay trước mắt họ.", sfx: "BẤT NGỜ!" },
        ],
      },
      {
        layout: "split-bottom",
        panels: [
          { scene, caption: `Nhịp truyện ${genre.toLowerCase()} bắt đầu tăng tốc.` },
          { scene: altScene, speaker: "Người bí ẩn", speech: "Tôi đã đợi hai người ở đây từ rất lâu rồi." },
          { scene, speaker: "Nhân vật chính", speech: "Ông là ai?! Sao ông biết chúng tôi sẽ tới đây?", sfx: "KHỰNG!" },
        ],
      },
      {
        layout: "split-top",
        panels: [
          { scene: altScene, caption: "Không khí chùng xuống trong giây lát trước bước ngoặt đầu tiên." },
          { scene, speaker: "Người bí ẩn", speech: "Hãy giữ lấy vật này — câu trả lời nằm ở cuối chương." },
          { scene: altScene, caption: "Ánh sáng lóe lên mở ra cánh cửa mới.", sfx: "LOÉ SÁNG!" },
        ],
      },
      {
        layout: "ending",
        panels: [
          { scene, caption: "Thử thách thực sự của hành trình vừa mới bắt đầu…" },
          { scene: altScene, speaker: "Nhân vật chính", speech: `Cùng khám phá tiếp bí mật của “${title}” ở trang kế tiếp nào!` },
        ],
      },
    ],
  };
}

export function getBookPreviewPages(book, selectedVariant) {
  const key = normalizeTitle(book?.title);
  const custom = parsePreview(book?.previewJson);
  const fallback = Object.hasOwn(MANGA_SCRIPTS, key) ? MANGA_SCRIPTS[key] : buildDynamicManga(book);
  const chapter = custom.chapter || fallback.chapter;
  const theme = themeFor(book);
  const title = book?.title || "Bộ truyện";
  const author = book?.author || "Tác giả";
  const genre = book?.genre || "Truyện tranh";
  const variantLabel = selectedVariant
    ? `Tập ${selectedVariant.volume} · ${selectedVariant.edition}`
    : "Tập 1 · Bìa mềm";

  function page(number) {
    const base = fallback.pages[number - 1];
    const { caption, dialogue, imageUrl } = custom.pages[number - 1] || {};
    const hasText = caption || dialogue;
    return {
      pageNumber: number,
      runningHeader: number % 2 ? chapter : title,
      palette: theme.palette,
      layout: hasText ? "custom" : base.layout,
      panels: hasText ? [{ scene: base.panels[0].scene, caption, speech: dialogue }] : base.panels,
      imageUrl,
      caption,
      dialogue,
      isEnding: number === 5,
    };
  }

  return [
    {
      spreadNum: 1,
      rangeLabel: "Bìa lót & Trang 1",
      left: {
        isTitlePage: true,
        pageLabel: "BÌA LÓT",
        runningHeader: "NHÀ SÁCH CONAN · BẢN ĐỌC THỬ",
        eyebrow: genre,
        heading: title,
        author,
        chapter,
        quote: custom.quote || fallback.quote,
        meta: [variantLabel, "Đọc thử 5 trang truyện tranh đầu tiên"],
        palette: theme.palette,
      },
      right: page(1),
    },
    {
      spreadNum: 2,
      rangeLabel: "Trang 2 – 3",
      left: page(2),
      right: page(3),
    },
    {
      spreadNum: 3,
      rangeLabel: "Trang 4 – 5",
      left: page(4),
      right: page(5),
    },
  ];
}
