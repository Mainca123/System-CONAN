import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { money } from "./api";
import Icon from "./Icon";

function genreProfile(genre = "") {
  const g = genre.toLocaleLowerCase("vi");
  if (g.includes("trinh thám") || g.includes("bí ẩn")) {
    return {
      setting: "Mưa đêm gõ nhẹ lên khung cửa sổ cũ kỹ của căn phòng lưu trữ hồ sơ, nơi ánh đèn bàn hắt xuống những mảnh giấy ố vàng.",
      atmosphere: "Mỗi chi tiết tưởng chừng vụn vặt đều mang theo một dấu vết bị ai đó cố tình che giấu suốt nhiều năm trời.",
      character: "Nhân vật chính dừng lại trước phong bì không đề tên người gửi, nét mực bên trong vẫn còn vương mùi mưa lạnh.",
      dialogue: "“Nếu mọi chứng cứ đều quá hoàn hảo, thì chính sự hoàn hảo ấy là lỗ hổng lớn nhất.”",
      twist: "Khi lật sang mặt sau của tấm ảnh cũ, một dòng số viết vội bằng bút chì hiện ra — trùng khớp đến từng chữ số với vụ án vừa khép lại tuần trước.",
      cliffhanger: "Tiếng bước chân bất ngờ vang lên ngoài hành lang vắng, rồi dừng hẳn ngay trước cánh cửa đang khép hờ…",
      epigraph: "Sự thật không bao giờ biến mất; nó chỉ chờ người đủ kiên nhẫn lắng nghe.",
    };
  }
  if (g.includes("kỳ ảo") || g.includes("giả tưởng") || g.includes("huyền huyễn")) {
    return {
      setting: "Sương bạc trôi là đà trên những mái ngói cổ khi mặt trăng thứ hai bắt đầu nhô lên khỏi đường chân trời.",
      atmosphere: "Trong không khí thoang thoảng mùi giấy cổ và bụi sao, những cổ ngữ khắc trên đá bỗng khẽ rung lên từng nhịp trầm.",
      character: "Người giữ chìa khóa trẻ tuổi siết chặt chiếc la bàn đồng — kim chỉ giờ đây không còn hướng về phương Bắc mà xoay tròn về phía khu rừng cấm.",
      dialogue: "“Cánh cổng chỉ mở một lần trong trăm năm, và nó chưa từng gọi nhầm tên ai.”",
      twist: "Bản đồ da dê trên bàn bỗng tự vẽ thêm một con đường mới bằng ánh sáng xanh lam, dẫn thẳng đến tòa tháp đã biến mất khỏi ký ức của cả vương quốc.",
      cliffhanger: "Từ sâu trong lòng đất, tiếng chuông cổ ngân lên hồi đầu tiên — dấu hiệu cho thấy lời hứa ngàn năm đã chính thức thức tỉnh…",
      epigraph: "Phép màu bắt đầu ở nơi ranh giới của điều quen thuộc khép lại.",
    };
  }
  if (g.includes("viễn tưởng") || g.includes("khoa học")) {
    return {
      setting: "Ánh sáng xanh lạnh từ bảng điều khiển phản chiếu lên khoang quan sát, bên ngoài là dải tinh vân trải dài vô tận.",
      atmosphere: "Hệ thống liên lạc vừa bắt được một tín hiệu lặp lại theo chu kỳ chuẩn xác đến từng phần nghìn giây.",
      character: "Kỹ sư trực ca phóng lớn phổ tần số và nhận ra cấu trúc mã hóa không hề thuộc về bất kỳ trạm vệ tinh nào từng được phóng lên quỹ đạo.",
      dialogue: "“Đây không phải nhiễu nền vũ trụ. Có ai đó đang gửi lời chào từ phía bên kia vành đai.”",
      twist: "Khi giải mã lớp dữ liệu cuối cùng, tọa độ đích hiện ra lại nằm ngay trên bản đồ quỹ đạo cũ của chính con tàu mà họ đang đứng bên trong.",
      cliffhanger: "Cảnh báo áp suất khoang cửa đột ngột nhấp nháy đỏ rực, và màn hình hiện lên một dòng tin nhắn mới chưa từng có trong giao thức…",
      epigraph: "Tương lai luôn đến sớm hơn một bước so với những gì con người kịp chuẩn bị.",
    };
  }
  if (g.includes("tình cảm") || g.includes("lãng mạn") || g.includes("đời thường") || g.includes("học đường")) {
    return {
      setting: "Nắng chiều cuối thu đổ nghiêng qua hàng cây ven phố, nhuộm vàng những trang vở mở dở bên khung cửa quán nhỏ.",
      atmosphere: "Tiếng chuông gió khẽ rung mỗi khi có người đẩy cửa bước vào, mang theo hương trà ấm và những kỷ niệm tưởng đã ngủ yên.",
      character: "Giữa dòng người hối hả của buổi tan tầm, một câu nói quen thuộc chợt vang lên khiến thời gian như chậm lại vài nhịp.",
      dialogue: "“Có những cuộc hẹn không cần ghi vào lịch, vì chỉ cần đúng mùa là người ta lại nhớ đường quay về.”",
      twist: "Cuốn sổ tay nhỏ bị bỏ quên trên bàn kẹp đúng tấm vé cũ của chuyến tàu năm ấy, kèm theo một dòng nhắn viết tay chưa từng được gửi đi.",
      cliffhanger: "Đúng khoảnh khắc cánh cửa quán mở ra lần nữa, bóng dáng quen thuộc xuất hiện trong ánh chiều chạng vạng…",
      epigraph: "Có những điều nhỏ bé đủ sức làm ấm cả một quãng đời rất dài.",
    };
  }
  if (g.includes("phiêu lưu") || g.includes("hành động")) {
    return {
      setting: "Gió biển mặn chát thổi căng cánh buồm khi hòn đảo chưa từng có tên trên hải đồ dần hiện ra sau màn sương dày.",
      atmosphere: "Mặt biển lặng đến kỳ lạ, chỉ còn tiếng sóng vỗ đều vào mạn tàu như lời thách thức dành cho kẻ dám đặt chân lên bờ.",
      character: "Người dẫn đường kiểm tra lại cuộn dây thừng và mảnh bản đồ rách góc, ánh mắt kiên định hướng về dãy núi đá dựng đứng phía trước.",
      dialogue: "“Đường dễ đi thì ai cũng đã đi hết rồi. Điều chúng ta tìm nằm ở phía sau vách đá kia.”",
      twist: "Vừa bước qua cửa hang đầu tiên, cả nhóm phát hiện dấu tích của một đoàn thám hiểm khác — mới chỉ rời đi chưa đầy vài giờ trước.",
      cliffhanger: "Một tiếng rền trầm vang lên từ vách đá phía sau khi phiến đá cổ bắt đầu trượt xuống, khép kín lối quay về…",
      epigraph: "Chuyến đi đáng nhớ nhất luôn bắt đầu từ bước chân đầu tiên ra khỏi vùng an toàn.",
    };
  }
  return {
    setting: "Buổi sáng hôm ấy bắt đầu bằng một khoảng lặng hiếm hoi, khi ánh nắng đầu tiên vừa kịp chạm tới hiên nhà cũ.",
    atmosphere: "Mọi thứ xung quanh vẫn vận hành theo nhịp điệu quen thuộc, nhưng sâu bên dưới là cảm giác rõ rệt rằng một bước ngoặt đang tới rất gần.",
    character: "Nhân vật chính mở cuốn sổ bìa vải đã sờn góc, đọc lại dòng ghi chú ngắn ngủi được để lại từ nhiều tháng trước.",
    dialogue: "“Mỗi câu chuyện lớn đều khởi đầu từ một quyết định tưởng chừng rất nhỏ.”",
    twist: "Một cuộc gặp gỡ ngoài dự tính vào cuối buổi chiều đã đảo lộn toàn bộ kế hoạch ban đầu và mở ra một cánh cửa hoàn toàn mới.",
    cliffhanger: "Ngay khi tưởng mọi chuyện đã rõ ràng, một mảnh ghép quan trọng bất ngờ xuất hiện khiến tất cả phải nhìn lại từ đầu…",
    epigraph: "Mỗi trang sách mở ra là một hành trình mới bắt đầu.",
  };
}

function buildPages(book, selectedVariant) {
  const title = book?.title || "Tác phẩm chọn lọc";
  const author = book?.author || "Tác giả";
  const genre = book?.genre || "Văn học";
  const description = book?.description?.trim()
    || "Một hành trình giàu cảm xúc, dẫn dắt người đọc qua từng nút thắt tinh tế và những khoảnh khắc khó quên.";
  const profile = genreProfile(genre);
  const editionNote = selectedVariant
    ? `Tập ${selectedVariant.volume} · ${selectedVariant.edition}`
    : "Ấn bản tiêu chuẩn";

  return [
    {
      num: 1,
      leftKicker: "Trang bìa trong",
      leftTitle: title,
      leftSubtitle: author,
      leftMeta: [genre, editionNote, "Nhà sách Conan"],
      leftQuote: profile.epigraph,
      rightKicker: "Lời mở đầu",
      rightTitle: "Đôi dòng trước khi lật trang",
      paragraphs: [
        `Chào mừng bạn đến với bản đọc thử 5 trang đầu của “${title}” — tác phẩm thuộc thể loại ${genre} do ${author} chắp bút, phát hành tại Nhà sách Conan.`,
        description,
        "Hãy lật nhẹ sang trang tiếp theo để bước vào chương mở màn và cảm nhận nhịp điệu kể chuyện đặc trưng của bộ truyện này.",
      ],
    },
    {
      num: 2,
      leftKicker: "Chương 1",
      leftTitle: "Mở màn",
      leftSubtitle: title,
      leftMeta: [genre, author],
      leftQuote: "“Mọi hành trình dài đều bắt đầu bằng một khoảnh khắc lặng im trước cơn gió lớn.”",
      rightKicker: "Chương 1 · Mở màn",
      rightTitle: "Khi bức màn đầu tiên khẽ mở",
      paragraphs: [
        profile.setting,
        profile.atmosphere,
        `Giữa bối cảnh ấy, câu chuyện của “${title}” dần hé lộ những đường nét đầu tiên: ${description}`,
      ],
    },
    {
      num: 3,
      leftKicker: "Chương 1 (tiếp)",
      leftTitle: "Nhân vật & tình tiết đầu tiên",
      leftSubtitle: title,
      leftMeta: ["Nhịp truyện mở rộng", editionNote],
      leftQuote: profile.dialogue,
      rightKicker: "Chương 1 · Tiếp theo",
      rightTitle: "Dấu hiệu không thể bỏ qua",
      paragraphs: [
        profile.character,
        profile.dialogue,
        `Không ai trong số những người có mặt lúc ấy ngờ rằng quyết định ngắn ngủi này sẽ kéo theo cả một chuỗi biến cố liên hoàn, buộc họ phải đối diện với lựa chọn khó khăn nhất từ trước đến nay.`,
      ],
    },
    {
      num: 4,
      leftKicker: "Chương 1 (tiếp)",
      leftTitle: "Nút thắt bất ngờ",
      leftSubtitle: title,
      leftMeta: ["Cao trào bản đọc thử", genre],
      leftQuote: "“Đôi khi câu trả lời đã nằm ngay trước mắt, chỉ là ta chưa từng nhìn từ góc độ ấy.”",
      rightKicker: "Chương 1 · Nút thắt",
      rightTitle: "Mảnh ghép làm thay đổi tất cả",
      paragraphs: [
        profile.twist,
        `Bầu không khí lập tức đổi khác. Từng giả thuyết vừa dựng lên chỉ vài phút trước bỗng chốc sụp đổ, nhường chỗ cho một câu hỏi lớn hơn nhiều về những gì thực sự đang diễn ra phía sau bức màn của “${title}”.`,
        "Mọi dấu vết giờ đây chỉ còn hướng về một đích đến duy nhất, và thời gian dành cho sự chần chừ gần như không còn.",
      ],
    },
    {
      num: 5,
      leftKicker: "Kết thúc bản đọc thử",
      leftTitle: "Hết 5 trang đọc thử",
      leftSubtitle: title,
      leftMeta: [editionNote, selectedVariant ? money(selectedVariant.price) : "Nhà sách Conan"],
      leftQuote: "Cảm ơn bạn đã đọc thử tại Nhà sách Conan.",
      rightKicker: "Trang cuối bản đọc thử",
      rightTitle: "Câu chuyện vẫn còn tiếp diễn…",
      paragraphs: [
        profile.cliffhanger,
        `Bản đọc thử 5 trang đầu của “${title}” tạm khép lại tại đây. Sở hữu ngay ấn bản trọn vẹn để theo dõi trọn vẹn diễn biến tiếp theo và khám phá lời giải cuối cùng của tác giả ${author}.`,
      ],
      isLast: true,
    },
  ];
}

export default function BookPreviewModal({ book, selectedVariant, onClose, onBuyNow }) {
  const dialogRef = useRef(null);
  const flipTimerRef = useRef(null);
  const [page, setPage] = useState(1);
  const [flipDir, setFlipDir] = useState("");

  const pages = useMemo(() => buildPages(book, selectedVariant), [book, selectedVariant]);
  const totalPages = pages.length;
  const current = pages[page - 1];
  const canBuy = Boolean(selectedVariant?.available > 0);

  useEffect(() => {
    const el = dialogRef.current;
    if (el && !el.open) el.showModal();
    return () => {
      if (flipTimerRef.current) clearTimeout(flipTimerRef.current);
    };
  }, []);

  const goToPage = useCallback((nextPage) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setPage((prev) => {
      if (clamped === prev) return prev;
      setFlipDir(clamped > prev ? "next" : "prev");
      if (flipTimerRef.current) clearTimeout(flipTimerRef.current);
      flipTimerRef.current = setTimeout(() => setFlipDir(""), 450);
      return clamped;
    });
  }, [totalPages]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        goToPage(page + 1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        goToPage(page - 1);
      } else if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [page, goToPage, onClose]);

  const sheetClass = `book-sheet${flipDir ? ` flip-${flipDir}` : ""}`;

  return (
    <dialog
      ref={dialogRef}
      className="book-preview-dialog"
      aria-labelledby="book-preview-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <header className="book-preview-header">
        <div>
          <span className="book-preview-kicker">Đọc thử 5 trang đầu</span>
          <h2 id="book-preview-title">{book?.title}</h2>
        </div>
        <button type="button" className="icon-button" aria-label="Đóng" onClick={onClose}>
          <Icon name="close" size={20} /> <span>Đóng</span>
        </button>
      </header>

      <div className="book-stage">
        <div className={sheetClass}>
          <section className="book-page-left" aria-label="Trang trái">
            <span className="book-page-kicker">{current.leftKicker}</span>
            <h3>{current.leftTitle}</h3>
            <p className="book-page-subtitle">{current.leftSubtitle}</p>
            <ul className="book-page-meta">
              {current.leftMeta.map((item, idx) => <li key={idx}>{item}</li>)}
            </ul>
            <blockquote className="book-page-quote">{current.leftQuote}</blockquote>
            <span className="book-page-num">Nhà sách Conan</span>
          </section>

          <section className="book-page-right" aria-label={`Trang ${current.num}`}>
            <span className="book-page-kicker">{current.rightKicker}</span>
            <h3>{current.rightTitle}</h3>
            <div className="book-page-body">
              {current.paragraphs.map((text, idx) => <p key={idx}>{text}</p>)}
            </div>
            {current.isLast && (
              <div className="book-preview-cta">
                {canBuy ? (
                  <button type="button" className="primary buy-now" onClick={onBuyNow}>
                    Mua ngay để đọc tiếp <Icon name="arrow" size={18} />
                  </button>
                ) : (
                  <p className="book-preview-unavailable">Phiên bản này hiện tạm hết hàng.</p>
                )}
              </div>
            )}
            <span className="book-page-num">Trang {current.num} / {totalPages}</span>
          </section>
        </div>
      </div>

      <footer className="book-preview-controls">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => goToPage(page - 1)}
        >
          <Icon name="back" size={17} /> Trang trước
        </button>

        <div className="book-dots" role="tablist" aria-label="Chọn trang đọc thử">
          {pages.map((item) => (
            <button
              key={item.num}
              type="button"
              role="tab"
              aria-selected={page === item.num}
              aria-label={`Trang ${item.num}`}
              className={`book-dot${page === item.num ? " active" : ""}`}
              onClick={() => goToPage(item.num)}
            />
          ))}
          <span className="book-page-indicator">Trang {page} / {totalPages}</span>
        </div>

        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => goToPage(page + 1)}
        >
          Trang sau <Icon name="arrow" size={17} />
        </button>
      </footer>
    </dialog>
  );
}
