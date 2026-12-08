// Dữ liệu bản đọc thử văn học cho 15 tựa sách trong danh mục và bộ tạo dự phòng cho sách mới.

const CATALOG_PREVIEWS = {
  "thư viện lúc không giờ": {
    collection: "Tủ sách Kỳ Ảo Việt",
    specs: "Khổ 14 × 20,5 cm · Giấy kem định lượng 80gsm",
    quote: "“Có những cuốn sách không đợi người mở trang — chúng tự tìm đến kẻ cần đọc chúng vào đúng khoảnh khắc đồng hồ điểm không giờ.”",
    blurb: "Trong căn hầm lưu trữ sâu nhất của Thư viện Thành phố, thực tập sinh Kiên bắt gặp một ngăn kéo không có trong sơ đồ. Bên trong là những phong thư đề ngày tháng của mười năm sau, mang nét chữ giống hệt nét chữ của chính cậu.",
    chapterTitle: "Ngăn kéo không đánh số",
    pages: [
      // Spread 1 right (story page 1)
      [
        "Tiếng chuông đồng hồ quả lắc ngoài đại sảnh ngân lên mười hai nhịp trầm đục, dội qua những dãy giá gỗ lim cao chạm trần rồi tan vào mùi giấy mục. Kiên khép sổ kiểm kê, chỉnh lại gọng kính cận trượt xuống sống mũi. Ca trực khuya ở tầng hầm B2 vốn chẳng có ai ngoài cậu và ông Tám bảo vệ lúc này chắc đã ngủ gật bên ấm chè mạn trên tầng một.",
        "Ánh đèn vàng từ chiếc đèn bàn chụp men xanh chỉ đủ soi sáng một khoảng nhỏ quanh bàn phân loại. Phía sau lưng cậu, hàng nghìn cuốn sách xuất bản từ thế kỷ trước đứng san sát nhau như những người gác đền im lặng. Không khí dưới hầm luôn lạnh hơn mặt đất chừng ba độ, thoang thoảng mùi keo gáy cũ và hương gỗ thông khô.",
        "Khi Kiên đẩy chiếc xe gỗ trả tập tạp chí văn học năm 1968 về cuối hành lang số 9, bánh xe bất ngờ khựng lại vì vướng một mảnh đồng mỏng rơi dưới khe gạch. Cậu cúi xuống nhặt lên: đó là một chiếc chìa khóa nhỏ xíu, trên cán khắc ba con số 000 mảnh như sợi tóc."
      ],
      // Spread 2 left
      [
        "Kiên xoay chiếc chìa khóa trong lòng bàn tay, ánh sáng hắt lên lớp gỉ xanh mờ. Trong toàn bộ thư viện này, không một phòng kho nào mang mã số 000. Cậu ngẩng đầu nhìn dãy tủ mục lục bằng gỗ sồi đặt sát tường đá — thứ đồ cổ giờ chỉ còn giữ lại làm kỷ niệm từ ngày thư viện chuyển sang quản lý bằng máy tính.",
        "Ở hàng dưới cùng, sát chân tường ẩm, một khe gỗ hẹp tưởng chừng là phần nẹp trang trí lại có lỗ khóa vừa khít. Kiên do dự chừng hai giây rồi tra chìa vào. Một tiếng “tách” khô khốc vang lên, nhẹ đến mức tưởng như tiếng gáy sách vừa khép lại.",
        "Ngăn kéo trượt ra êm ru trên ray đồng. Bên trong không có phiếu mục lục nào cả, chỉ có một xấp phong bì giấy dó màu ngà, buộc gọn bằng sợi dây cói mảnh. Trên góc phải mỗi phong bì đều đóng một con dấu tròn màu chàm: Bưu cục Thời Gian — Không chuyển hoàn."
      ],
      // Spread 2 right
      [
        "Kiên rút phong bì trên cùng. Dòng địa chỉ viết bằng bút máy mực tím nghiêng nghiêng, dứt khoát ở nét móc chữ g và hơi run ở dấu hỏi. Tim cậu chợt thắt lại một nhịp. Cậu biết rõ nét chữ ấy — nó nằm trong mọi cuốn vở ghi chép từ năm nhất đại học của chính cậu.",
        "“Gửi Hoàng Kiên, tầng hầm B2. Mở lúc 00:05, ngày 14 tháng 10.”",
        "Cậu liếc nhìn chiếc đồng hồ đeo tay. Kim phút chỉ đúng số một. Bốn phút nữa mới tới 00:05, nhưng ngày hôm nay chính xác là ngày mười bốn tháng mười. Kiên đặt xấp thư lên bàn, hai ngón tay khẽ chạm vào dấu niêm phong bằng sáp đỏ vẫn còn hơi ấm như vừa mới nhỏ xuống."
      ],
      // Spread 3 left
      [
        "— Cậu định đứng nhìn đến sáng hay sao, chàng thủ thư?",
        "Giọng nói cất lên từ phía cuối dãy giá sách khiến Kiên giật bắn mình, suýt làm rơi phong thư. Dưới vầng sáng mờ ảo của bóng đèn hành lang, một cô gái mặc áo khoác dạ màu xanh rêu đang ngồi vắt vẻo trên chiếc thang gỗ, tay ôm một cuốn sổ bìa da sờn mép.",
        "— Cô… cô vào đây bằng cách nào? Thư viện đóng cửa từ chín giờ tối rồi mà! — Kiên lùi lại nửa bước, theo phản xạ đưa tay che xấp thư.",
        "— Bằng lối cầu thang xoắn sau giá sách Địa lý. — Cô gái nhảy nhẹ xuống nền gạch, đôi giày vải không phát ra lấy một tiếng động. — Tôi là Minh Châu. Và nếu tôi đoán không nhầm, cậu vừa tìm thấy hòm thư của mười năm tới."
      ],
      // Spread 3 right
      [
        "Minh Châu tiến lại gần bàn, không hề tỏ vẻ ngại ngùng. Cô chỉ tay vào tờ phong bì trên tay Kiên, ánh mắt sáng quắc dưới hàng mi dài:",
        "— Đừng vội xé trước giờ hẹn. Ở tầng hầm này, mở thư sai phút cũng giống như lật nhầm chương cuối trước khi đọc mở đầu — mọi thứ sẽ tự xóa sạch mực.",
        "— Cô đang nói chuyện gì vậy? Đây là trò đùa của câu lạc bộ sinh viên khoa Văn à? — Kiên cố giữ giọng bình tĩnh, dù đầu ngón tay cậu đang lạnh toát.",
        "Cô gái không đáp ngay. Cô lật cuốn sổ bìa da ra trước mặt cậu. Trên trang giấy ố vàng là sơ đồ tầng hầm B2 vẽ bằng mực tàu, nhưng ở giữa dãy giá số 9 lại hiện ra một cánh cửa hình vòm mà suốt ba tháng thực tập ở đây, Kiên chưa từng nhìn thấy."
      ],
      // Spread 4 left
      [
        "Đúng lúc ấy, kim phút trên đồng hồ Kiên khẽ nhích sang số một. Một luồng gió mát lạnh thoảng qua giữa căn hầm vốn kín bưng không cửa sổ. Mùi giấy cũ bỗng nhường chỗ cho hương hoa sữa đầu đông và mùi mưa đêm ngoài phố.",
        "Dấu sáp đỏ trên phong bì tự nứt làm đôi với một tiếng rắc khẽ. Minh Châu gật đầu ra hiệu. Kiên hít sâu một hơi, rút tờ giấy gấp tư bên trong ra dưới ánh đèn men xanh.",
        "Chỉ có ba dòng chữ ngắn ngủi, viết vội đến mức mực nhòe ở cuối câu: “Đừng tin ông Tám khi ông ấy hỏi về cuốn sách không có tên tác giả. Rời khỏi B2 trước 00:30. Nếu cánh cửa sau giá số 9 mở ra, hãy đi cùng Minh Châu.”"
      ],
      // Spread 4 right
      [
        "Kiên đọc đi đọc lại ba dòng ấy, cảm giác lưng áo mình ướt đẫm mồ hôi lạnh. Nét chữ đúng là của cậu, nhưng chữ ký dưới cùng lại có thêm một vết sẹo nhỏ cắt ngang nét sổ — dấu tích mà bàn tay phải của cậu hiện giờ chưa hề có.",
        "— Làm sao… làm sao cô biết tên mình có trong lá thư này? — Kiên ngẩng lên nhìn Minh Châu.",
        "— Vì tôi cũng nhận được một lá thư y hệt như thế cách đây ba tuần, ở nhà kho của hiệu sách cũ phố Đinh Lễ. — Giọng Minh Châu hạ xuống, mất hẳn vẻ trêu chọc ban đầu. — Lá thư của tôi dặn phải có mặt ở đây đúng nửa đêm nay, nếu không thư viện này sẽ mất tích một người trước bình minh."
      ],
      // Spread 5 left
      [
        "Bỗng nhiên, tiếng bước chân nặng nề vang lên từ phía cầu thang sắt dẫn xuống tầng hầm. Kèm theo đó là tiếng chùm chìa khóa va vào nhau lanh canh — âm thanh quen thuộc mà đêm nào Kiên cũng nghe khi ông Tám đi tuần.",
        "Nhưng đêm nay nhịp bước ấy không hề thong thả. Nó đều đặn, dồn dập và nặng nề như tiếng búa gõ trên đá. Ánh đèn pin trắng lóa quét qua kẽ hở giữa các giá sách, cắt ngang bóng tối thành những vệt sắc lạnh.",
        "— Kiên ơi, còn ở dưới đó không cháu? — Giọng ông Tám vọng vào, nghe vừa quen vừa xa lạ như phát ra từ một chiếc máy ghi âm cũ. — Ban nãy chú thấy có cuốn sách bìa trơn rơi ngoài sảnh, không ghi tên tác giả…"
      ],
      // Spread 5 right (ending cliffhanger)
      [
        "Minh Châu lập tức tắt phụt chiếc đèn bàn chụp men xanh. Cả căn hầm chìm vào thứ bóng tối đặc quánh, chỉ còn ánh sáng xanh lam kỳ lạ hắt ra từ bức tường gạch phía sau giá sách số 9.",
        "Những viên gạch cổ đang từ từ tách nhau ra không một tiếng động, để lộ một cánh cửa vòm cao quá đầu người. Bên kia ngưỡng cửa không phải là đất đá, mà là một hành lang thư viện dài vô tận với hàng nghìn ngọn đèn dầu lơ lửng giữa không trung.",
        "— Chạy ngay! — Minh Châu nắm chặt cổ tay Kiên kéo về phía ánh sáng xanh, đúng lúc luồng đèn pin lạnh ngắt của ông Tám rọi thẳng vào mặt cả hai người."
      ]
    ]
  },

  "chuyến tàu cuối hạ": {
    collection: "Tủ sách Tuổi Trẻ & Ký Ức",
    specs: "Khổ 13 × 20,5 cm · Bìa gập có tay gấp",
    quote: "“Mùa hạ không kết thúc khi tiếng ve tắt; nó chỉ thật sự khép lại khi sân ga cuối cùng lùi dần sau ô cửa kính.”",
    blurb: "Trước ngày nhập học ở hai thành phố cách nhau nghìn cây số, An và Quân mua hai tấm vé ngồi cứng trên chuyến tàu SE7 chạy dọc miền Trung, mang theo một cuốn sổ vẽ và lời hứa sẽ ghi lại đủ mười hai ga tàu đẹp nhất.",
    chapterTitle: "Sân ga mười tám tuổi",
    pages: [
      [
        "Tiếng còi tàu hú dài một hồi khàn đặc, rung nhẹ lên tận mặt ghế nhựa màu xanh sẫm. Qua khung cửa kính còn lấm tấm bụi nắng, ga Huế lùi lại chậm rãi với những hàng phượng đã rụng gần hết hoa, chỉ còn lác đác vài chùm đỏ thẫm bám víu trên cành cao.",
        "An tựa cằm lên mu bàn tay, nhìn bóng mái tôn cũ trôi vùn vụt. Trên đùi cô là cuốn sổ ký họa khổ A5 dày cộp, gáy đã sờn vì mang theo suốt ba năm cấp ba. Đối diện cô, Quân đang loay hoay nhét hai chiếc ba lô lên giá hành lý, trán lấm tấm mồ hôi.",
        "— Đã bảo mua vé giường nằm cho đỡ mệt, cứ đòi ngồi cứng để ngắm biển! — Quân thả người xuống ghế, rút trong túi áo ra hai hộp sữa đậu nành còn mát lạnh đưa cho cô một hộp. — Lát qua đèo Hải Vân mà ngủ gật là tôi vẽ râu lên mặt đấy."
      ],
      [
        "— Ai thèm ngủ gật! — An bật cười, chọc ống hút vào hộp sữa. — Ngồi cứng mới nghe rõ tiếng ray tàu xình xịch, với lại mới ngửi thấy mùi gió biển lùa qua khe cửa sổ chứ. Giường nằm kín bưng, khác gì nằm trong phòng điều hòa ở nhà.",
        "Toa tàu số 4 lúc đầu giờ chiều không quá đông. Hai dãy ghế gỗ bọc nệm xanh đã phai màu theo năm tháng, phía trên là chiếc quạt trần quay chậm rãi tạo ra tiếng rì rì đều đặn. Cách họ hai hàng ghế, một bà cụ đang cẩn thận gói lại nắm xôi bắp trong lá chuối khô, mùi hành phi thơm lừng lan khắp khoang.",
        "Quân rút chiếc máy ảnh phim cũ mượn của anh trai, xoay vòng lấy nét rồi bất ngờ hướng về phía An. Tiếng màn trập kêu “tách” một cái gọn lỏn."
      ],
      [
        "— Này, chưa chuẩn bị gì mà đã chụp! — An giơ tay che mặt nhưng khóe môi vẫn cong lên.",
        "— Cuộn phim này chỉ có ba mươi sáu kiểu, phải chụp lúc người ta không phòng bị mới giữ được đúng vẻ mặt năm mười tám tuổi chứ. — Quân cẩn thận ghi vào cuốn sổ nhỏ dòng chú thích: “Kiểu 01: Rời Huế, 13h42, An đang uống sữa và nhăn mặt.”",
        "An lắc đầu, mở trang đầu tiên của cuốn sổ ký họa. Cô đặt ngòi bút chì 2B xuống mặt giấy nhám, phác nhanh đường viền của chiếc quạt trần, ô cửa sổ hình chữ nhật và dải mây trắng đang kéo dài ngoài trời. Tiếng bánh sắt gõ nhịp đều đều: cắc-tùng, cắc-tùng, như ai đang gõ nhịp cho một bản nhạc không lời."
      ],
      [
        "Tàu bắt đầu bò chậm lại khi men theo chân đèo Hải Vân. Rừng cây xanh thẫm áp sát vào thành toa, thỉnh thoảng vài nhành lá dại quệt nhẹ qua kính cửa sổ. Phía bên tay trái, mặt biển Lăng Cô bất ngờ mở ra, xanh ngắt một màu thủy tinh dưới nắng tháng tám.",
        "Cả khoang tàu như lặng đi vài giây trước khung cảnh ấy. Vài em nhỏ ghế trên reo lên thích thú, áp sát mũi vào kính. An đặt bút xuống, kéo nhẹ chốt cửa sổ lên một gang tay. Gió biển lập tức ùa vào, mặn mòi và mát rượi, thổi tung mấy sợi tóc mai vương trên má cô.",
        "— Đẹp quá Quân ơi! Nhìn bãi cát trắng kia kìa, cong như vầng trăng non ấy!"
      ],
      [
        "Quân không trả lời ngay. Cậu nhìn ra khoảng trời rộng lớn ngoài kia, rồi lại quay sang nhìn gương mặt An đang ánh lên màu nắng chiều. Chỉ còn đúng năm ngày nữa, cậu sẽ ra Hà Nội nhập học Kiến trúc, còn An vào Sài Gòn theo ngành Thiết kế đồ họa.",
        "Suốt mùa hè, cả hai đều tránh nhắc đến hai chữ “chia tay”. Họ nói về những món ăn ngon ở Đà Nẵng, về ngọn hải đăng ở Quy Nhơn, về kế hoạch mua vé khứ hồi dịp Tết — nói đủ mọi chuyện trên đời để che đi khoảng trống đang lớn dần giữa hai bờ cửa kính.",
        "— An này, — Quân bỗng lên tiếng, giọng nhỏ đi giữa tiếng gió rít qua vách đá. — Nếu sau này lên đại học bận quá, mình có còn viết thư cho nhau không?"
      ],
      [
        "An khựng lại, ngón tay vẫn giữ mép trang giấy đang rung phần phật trước gió. Cô quay lại nhìn cậu bạn thân từ năm lớp sáu, người từng chia đôi chiếc áo mưa với cô suốt mùa lụt năm lớp chín và ngồi chờ cô học thêm mỹ thuật mỗi tối thứ năm.",
        "— Bây giờ ai còn viết thư giấy nữa, nhắn tin mất có một giây thôi mà. — Cô nói, nhưng giọng lại chẳng hề cứng cỏi như lời.",
        "— Tin nhắn trôi nhanh lắm. — Quân lấy trong túi áo khoác ra một xấp bưu thiếp trắng chưa viết chữ. — Mỗi tháng một tấm thôi. Ghi địa chỉ ký túc xá, dán tem đàng hoàng. Để còn biết người kia vẫn sống tốt ở đầu bên kia bản đồ."
      ],
      [
        "Tàu chui vào một đường hầm ngắn xuyên qua sườn núi. Ánh sáng mặt trời vụt tắt, thay bằng thứ ánh sáng vàng vọt của bóng đèn tuýp trên trần toa. Trong khoảnh khắc tối mờ ấy, bóng hai người phản chiếu rõ mồn một trên tấm kính cửa sổ — gần nhau đến mức tưởng như vai đã chạm vai.",
        "An nghe rõ tiếng tim mình đập lẫn trong tiếng bánh tàu vang vọng trên vách đá hầm. Cô muốn nói rằng cô đã mua sẵn hai chiếc móc khóa hình con tàu ở chợ Đông Ba từ tuần trước, nhưng cổ họng bỗng nghẹn lại.",
        "Khi đoàn tàu lao ra khỏi cửa hầm, ánh nắng chiều rực rỡ lại òa vào khoang, nhuộm vàng cả mặt bàn gỗ nhỏ giữa hai người."
      ],
      [
        "Bác soát vé đẩy xe hàng đi qua, rao đều đều tiếng bánh mì nóng, cà phê đá và nước suối. Tàu giảm tốc, chuẩn bị dừng tránh tàu ngược chiều ở ga Lăng Cô — nhà ga nhỏ nép mình bên đầm nước phẳng lặng như gương.",
        "— Dừng mười phút đấy! Xuống mua hai quả dừa xiêm đi, tôi đãi! — Quân đứng bật dậy, kéo tay áo An.",
        "Hai đứa chen qua lối đi hẹp, bước xuống bậc thang sắt nóng hổi. Nắng cuối hạ đổ nghiêng trên mái ngói đỏ của nhà ga nhỏ, mùi cỏ dại cháy nắng quyện với mùi dầu máy tàu hỏa tạo nên một thứ hương vị chỉ thuộc về những chuyến đi xa."
      ],
      [
        "Đang đứng chờ cô bán hàng chặt dừa sát hàng rào sắt, An chợt thấy một chiếc ba lô màu nâu quen mắt nằm lăn lóc trên băng ghế đá vắng người, cạnh đó là một cuốn sổ nhạc bìa xanh rơi mở trang giữa gió.",
        "Tiếng còi tàu bỗng rúc lên hai hồi gấp gáp báo hiệu sắp chuyển bánh. Mọi hành khách vội vã ùa lên toa. An cúi xuống nhặt cuốn sổ định tìm chủ nhân thì một tờ giấy gập đôi rơi ra, lướt qua mũi giày cô.",
        "Trên tờ giấy chỉ vẽ một sơ đồ đường ray cũ kỹ, khoanh tròn bằng mực đỏ tên một nhà ga bỏ hoang không có trên lịch trình của chuyến SE7 — kèm dòng chữ viết vội: “Đừng lên lại toa số 4 nếu muốn tìm thấy người đã biến mất mùa hè năm 2016.”"
      ]
    ]
  },

  "mật mã phố cổ": {
    collection: "Tủ sách Trinh Thám Thiếu Niên",
    specs: "Khổ 14,5 × 20,5 cm · Kèm bản đồ gấp phố cổ",
    quote: "“Mái ngói rêu phong không chỉ che mưa nắng cho người Hà Nội — chúng còn giữ hộ những bí mật mà chẳng ai dám viết xuống giấy.”",
    blurb: "Trong một buổi chiều leo lên sân thượng nhà cổ phố Hàng Bạc chụp ảnh bài tập, nhóm bốn học sinh lớp 10 phát hiện những viên ngói âm dương được xếp thành ký hiệu lạ chỉ nhìn thấy khi nắng xiên góc bốn giờ chiều.",
    chapterTitle: "Bóng nắng trên mái ngói Hàng Bạc",
    pages: [
      [
        "Bốn giờ chiều tháng mười, nắng Hà Nội không còn gắt mà đổ xuống như một lớp mật ong mỏng phủ lên biển ngói nâu sẫm của khu phố cổ. Lâm nheo mắt, kê khuỷu tay lên thành tường gạch đã tróc vữa trên sân thượng tầng bốn nhà ông ngoại ở phố Hàng Bạc, cẩn thận căn khung hình chiếc máy ảnh cũ.",
        "— Này, nghiêng ống kính sang trái chút đi Lâm! — Thảo đứng bên cạnh, tay giữ chặt chiếc mũ lưỡi trai khỏi bị gió thổi bay. — Cô giáo dặn chụp kiến trúc nhà ống nhìn từ trên cao, chứ không phải chụp dây phơi quần áo nhà hàng xóm đâu.",
        "— Biết rồi, bà cụ non ạ! — Lâm vừa bấm máy vừa cằn nhằn. — Đứng yên xem nào, chỗ mái ngói bên nhà số 42 có cái gì lạ lắm."
      ],
      [
        "Nghe tiếng Lâm hạ giọng, cả Thảo lẫn thằng Tùng — nãy giờ đang ngồi bệt dưới nền xi măng gặm bánh mì pate — đều nhổm dậy ghé sát lan can. Cách sân thượng nhà Lâm một bức tường thu hồi là dãy mái ngói âm dương cổ kính chạy dài sang phố Hàng Mắm.",
        "Lúc bình thường nhìn thẳng thì mái nhà nào cũng giống mái nhà nào: ngói đất nung ngả màu nâu xám, điểm xuyết vài khóm dương xỉ mọc dại. Nhưng dưới góc nắng xiên lúc bốn giờ chiều, bóng đổ của những viên ngói nhô cao hơn mặt bằng chung lại tạo thành một chuỗi hình tam giác và dấu gạch nối thẳng tắp.",
        "— Khoan đã… — Tùng đặt vội ổ bánh mì xuống nắp hộp bút, lấy cặp kính cận lau vội vào vạt áo đồng phục. — Kia không phải ngói bị xô lệch do bão đâu. Khoảng cách giữa chúng đều tăm tắp, như mã Morse ấy!"
      ],
      [
        "Lâm phóng to bức ảnh vừa chụp trên màn hình LCD nhỏ xíu. Quả thật, chạy dọc theo sống mái của ba ngôi nhà liền kề là bảy cụm ngói được đặt nghiêng một góc rất khéo, nếu không đứng đúng cao độ tầng bốn vào giờ nắng xiên thì tuyệt nhiên không ai nhận ra.",
        "— Mày có chắc không Tùng? Hay là thợ lợp ngói ngày xưa làm ẩu? — Thảo nghiêng đầu nhìn màn hình, đôi mắt đen láy lộ rõ vẻ tò mò.",
        "— Thợ nào làm ẩu mà xếp đúng ba chấm, một gạch, hai chấm rồi lại lặp lại quy luật đối xứng? — Tùng rút cuốn sổ tay kẻ ô li từ ba lô ra, vẽ thoăn thoắt những ký hiệu vừa thấy. — Hơn nữa, nhìn kỹ viên ngói đầu tiên đi: trên mặt nó có khắc hình một con chim hạc nhỏ xíu."
      ],
      [
        "Đúng lúc cả ba đang chụm đầu vào cuốn sổ, cánh cửa sắt dẫn lên sân thượng kẹt mở. Minh — cậu bạn lớp phó trầm tính nhất nhóm — bước ra, trên tay cầm một chai nước lọc mát lạnh và một tờ báo cũ ngả vàng.",
        "— Tớ vừa hỏi ông ngoại Lâm dưới nhà rồi. — Minh đặt tờ báo xuống thành tường, chỉ vào mục tin ngắn in góc dưới trang tư. — Năm 1954, dãy nhà từ số 40 đến 46 Hàng Bạc từng là xưởng kim hoàn lớn nhất phố. Trước khi gia đình chủ xưởng chuyển đi, có lời đồn họ để lại một chiếc hộp bạc chứa bản thiết kế bộ ấn triện cổ, nhưng tìm suốt bảy mươi năm không ai thấy.",
        "— Đừng bảo với tớ là bọn mình vừa tìm ra bản đồ kho báu nhé! — Lâm cười khì, nhưng đôi mắt đã sáng rực lên."
      ],
      [
        "Minh không cười. Cậu cầm lấy cuốn sổ của Tùng, đối chiếu những ký hiệu gạch chấm với bảng chữ cái quốc ngữ và cả bảng mã điện báo cũ. Gió chiều thổi qua khiến mấy tàu lá chuối dưới sân giếng trời xào xạc.",
        "— Không phải mã Morse thông thường. — Minh lẩm bẩm, đầu bút bi gõ nhịp trên giấy. — Nếu chia theo cặp ba ký hiệu và ghép với tên các phố xung quanh Hàng Bạc… Nhìn này: hướng mũi nhọn của cụm ngói cuối cùng không chỉ xuống nhà số 42, mà chỉ thẳng sang mái đình Kim Ngân bên kia đường.",
        "— Đình Kim Ngân á? — Thảo mở to mắt. — Chiều nay đình vẫn mở cửa tới năm giờ rưỡi đấy. Mình qua xem thử không?"
      ],
      [
        "Mười phút sau, bốn đứa đã đứng trước cổng đình Kim Ngân rêu phong. Phố Hàng Bạc giờ tan tầm rộn ràng tiếng còi xe máy, tiếng rao bánh khúc và mùi cốm mới thoang thoảng từ gánh hàng rong bên vỉa hè. Bước qua bậc cửa gỗ cao, mọi ồn ào ngoài phố như bị chặn lại sau bức tường dày.",
        "Sân đình vắng vẻ, chỉ có một bác thủ từ đang quét lá bàng khô ở góc sân và vài du khách nước ngoài lặng lẽ chụp ảnh bức hoành phi sơn son thếp vàng. Cả nhóm tách nhau ra, giả vờ ngắm kiến trúc gỗ trong khi mắt dáo dác tìm dấu hiệu của hình chim hạc.",
        "Lâm đi vòng ra phía sau bệ đá cổ đặt chiếc lư hương lớn. Dưới ánh nắng cuối ngày lọt qua mái hiên, cậu chợt thấy một vết khắc mảnh nằm khuất dưới chân rồng đá."
      ],
      [
        "— Ê, lại đây nhanh lên! — Lâm khẽ huýt sáo gọi ba đứa bạn.",
        "Trên mặt đá xanh nhẵn bóng vì thời gian, hình một con chim hạc đang sải cánh hiện ra mờ mờ, mỏ chim ngậm một chiếc nhẫn tròn. Bên dưới là bốn chữ số khắc chìm: 18 – 04 – 07 – 12.",
        "— Ngày tháng năm à? Hay là số nhà? — Thảo lấy điện thoại ra chụp lại ngay lập tức.",
        "— Phố Hàng Bạc có nhà số 18, nhưng làm gì có bốn số nhà liền nhau kiểu đó. — Tùng nhíu mày. — Chờ đã, nãy giờ có ai để ý ông mặc áo sơ mi xám đứng gần cổng đình không? Từ lúc bọn mình rời khỏi nhà Lâm, ông ta đã đứng đối diện bên kia đường rồi đấy."
      ],
      [
        "Cả bốn đứa đồng loạt liếc nhẹ ra phía cổng đình. Quả thật, bên cạnh gốc bàng già đối diện cửa đình, một người đàn ông đội mũ phớt mềm, tay cầm chiếc cặp da cũ đang nhìn chằm chằm về phía sân đình. Khi thấy ánh mắt của Lâm chạm phải mình, ông ta không hề quay đi mà chỉ khẽ gật đầu, rồi thong thả rẽ vào con ngõ nhỏ mang tên ngõ Trung Yên.",
        "— Này, ông ta cố tình để mình nhìn thấy đấy! — Minh nói nhỏ, giọng cảnh giác.",
        "— Đuổi theo không? — Lâm hỏi, tay nắm chặt quai chiếc máy ảnh."
      ],
      [
        "Chưa kịp chờ cả nhóm thống nhất, Tùng đã chạy vụt ra cổng đình. Ba đứa còn lại vội vã bám theo. Ngõ Trung Yên ngoằn ngoèo và hẹp đến mức hai chiếc xe máy tránh nhau cũng khó, hai bên là những bức tường vàng bong tróc và mùi bún chả thơm nồng từ quán ăn đầu ngõ.",
        "Khi cả nhóm rẽ qua khúc cua chữ L, con ngõ hoàn toàn trống không. Người đàn ông đội mũ phớt biến mất như chưa từng tồn tại. Chỉ có cánh cửa gỗ lim sơn xanh của một căn nhà bỏ trống khẽ khép hờ.",
        "Kẹp giữa khe cửa là một mảnh giấy bạc gấp thành hình con hạc, bên trong ghi đúng một dòng chữ in hoa sắc lẹm: “Các cháu giải nhanh hơn ông tưởng — nhưng nếu bước qua cánh cửa này, sẽ không còn đường quay lại phố cũ nữa đâu.”"
      ]
    ]
  },

  "vương quốc dưới mưa": {
    collection: "Tủ sách Kỳ Ảo Việt",
    specs: "Khổ 14 × 20,5 cm · Bìa cán mờ phủ UV giọt mưa",
    quote: "“Khi giọt mưa thứ bảy nghìn rơi xuống mái hiên, ranh giới giữa thành phố của người sống và vương quốc của nước sẽ khẽ mở ra một khe nhỏ.”",
    blurb: "Thịnh là người thợ trẻ cuối cùng còn giữ nghề làm ô giấy dầu thủ công trong con hẻm nhỏ ở Huế. Một đêm mưa tầm tã tháng mười một, có vị khách áo choàng ướt sũng bước vào tiệm, đặt làm một chiếc ô có thể che được những giọt mưa rơi ngược từ mặt đất lên trời.",
    chapterTitle: "Vị khách mang mùi sông đêm",
    pages: [
      [
        "Mưa ở Huế vào tháng mười một không rơi từng hạt mà giăng thành từng tấm màn trắng xóa, dai dẳng từ sáng đến khuya. Trong căn tiệm nhỏ rộng chưa đầy hai chục mét vuông cuối kiệt 14, Thịnh ngồi bên ngọn đèn dầu hỏa, tỉ mỉ quét lớp dầu trẩu cuối cùng lên tán ô giấy dó màu chàm.",
        "Mùi dầu trẩu ngai ngái hòa với hương tre hun khói và hơi ẩm từ ngoài hiên len vào qua khe cửa gỗ. Quanh cậu, hàng chục khung nan tre vót mảnh treo lủng lẳng trên xà nhà như những cánh dơi đang ngủ. Thời buổi này chẳng mấy ai còn dùng ô giấy dầu, người ta chỉ mua về treo trang trí quán cà phê, nhưng Thịnh vẫn giữ thói quen làm từng chiếc cẩn thận như lời ông nội dặn.",
        "Chuông gió bằng vỏ ốc treo trước cửa bỗng rung lên bần bật. Một luồng gió lạnh mang theo mùi phù sa và rêu nước ùa thẳng vào tiệm, làm ngọn đèn dầu chao đảo."
      ],
      [
        "Trước ngưỡng cửa là một người đàn ông dáng cao gầy, khoác chiếc áo tơi dệt bằng thứ sợi trong suốt như tơ nhện. Lạ lùng là dù ngoài trời đang mưa như trút nước, vạt áo ông ta không hề nhỏ giọt xuống nền gạch mà chỉ ánh lên thứ sắc lam nhàn nhạt tựa mặt hồ đêm.",
        "— Tiệm còn mở không, chú thợ trẻ? — Giọng người khách trầm và vang, nghe như tiếng nước chảy dưới gầm cầu đá.",
        "— Dạ còn. Mời bác vào ngồi cho đỡ lạnh ạ. — Thịnh vội đặt cây cọ xuống, kéo chiếc ghế đẩu gỗ lại gần bếp than hồng. — Bác muốn mua ô đi mưa hay ô che nắng?",
        "Người khách không ngồi. Ông ta bước tới giữa tiệm, đôi mắt sâu thẳm nhìn lướt qua từng nan tre treo trên trần nhà rồi dừng lại ở chiếc ô màu chàm Thịnh vừa quét dầu."
      ],
      [
        "— Tôi không cần ô che mưa rơi từ trên trời. — Ông ta khẽ nói, lấy từ trong tay áo ra một chiếc hộp gỗ sơn đen nhỏ bằng lòng bàn tay. — Tôi cần một chiếc ô che được thứ mưa bay ngược từ mặt đất lên.",
        "Thịnh tưởng mình nghe nhầm giữa tiếng mưa gõ lộp bộp trên mái tôn. Cậu cười trừ:",
        "— Bác nói đùa cháu rồi. Trên đời này làm gì có mưa rơi ngược ạ?",
        "Người khách mở nắp hộp gỗ. Bên trong không phải tiền bạc, mà là ba giọt nước tròn xoe, cứng và trong vắt như pha lê, đang lơ lửng cách đáy hộp chừng một đốt ngón tay. Chúng tự xoay chầm chậm, tỏa ra ánh sáng dịu mát khiến cả căn tiệm nhỏ bỗng thoang thoảng mùi sen nở giữa mùa đông."
      ],
      [
        "Thịnh nín thở, hai bàn tay bất giác siết chặt lấy mép tạp dề vải bố. Suốt hai mươi hai năm sống ở khu kiệt cũ này, cậu từng nghe ông nội kể chuyện về Thủy Thành — một vương quốc chìm dưới đáy sông Hương chỉ hiện ra vào những đêm mưa không dứt. Cậu cứ ngỡ đó chỉ là chuyện cổ tích ru ngủ trẻ con.",
        "— Ông nội cháu… từng làm ô cho người của Thủy Thành phải không? — Thịnh khẽ hỏi, giọng hơi run.",
        "Ánh mắt người khách dịu lại đôi phần. Ông khép nắp hộp gỗ, đặt nhẹ lên bàn làm việc:",
        "— Cụ Tín là nghệ nhân duy nhất trong năm mươi năm qua chế được nan tre chịu nổi áp lực của Mưa Ngược. Bây giờ thành phố sắp vào mùa Triều Lên. Nếu không có chiếc ô dẫn đường trước đêm rằm, con gái đức vua sẽ không thể trở về mặt đất."
      ],
      [
        "— Nhưng cháu chưa từng học cách làm loại ô đó! — Thịnh lắc đầu. — Ông nội mất khi cháu mới mười sáu tuổi, ông chỉ kịp dạy cháu cách vót nan, phết hồ và pha dầu trẩu bình thường thôi.",
        "— Cụ Tín có để lại cho cháu một cuốn sổ bìa xanh có hình con cá chép hóa rồng không? — Người khách hỏi.",
        "Thịnh sững người. Cuốn sổ ấy cậu vẫn cất trong đáy rương gỗ dưới gầm giường, cứ nghĩ đó là sổ ghi nợ cũ của tiệm nên chưa bao giờ mở ra xem kỹ. Cậu chạy vội vào buồng trong, lôi cuốn sổ phủ bụi ra đặt lên bàn.",
        "Khi người khách chạm nhẹ đầu ngón tay ướt nước vào trang giấy trống ở giữa cuốn sổ, hàng chục nét vẽ bằng mực bạc từ từ hiện lên: sơ đồ một tán ô hai tầng với ba mươi sáu nan tre ghép ngược chiều nhau."
      ],
      [
        "— Thấy chưa? Mực nước mưa chỉ hiện hình khi gặp nước của Thủy Thành. — Người khách nói. — Tôi là Quan Giữ Cổng. Nếu cháu nhận lời, tôi sẽ dẫn cháu đi lấy loại tre mọc bên bờ sương mù. Tiền công là bất cứ điều gì cháu mong ước.",
        "Thịnh nhìn xuống bản vẽ tinh xảo đang phát sáng dìu dịu, rồi lại nhìn ra màn mưa trắng xóa ngoài hiên. Cậu nhớ đến những đêm cuối đời ông nội cứ hay ngồi bên cửa sổ, lẩm bẩm rằng vẫn còn một món nợ chưa trả xong với dòng sông.",
        "— Cháu không cần tiền công gì to tát. — Thịnh hít một hơi sâu, gập cuốn sổ lại. — Cháu chỉ muốn biết tại sao năm xưa ông nội lại rời khỏi nơi đó."
      ],
      [
        "Quan Giữ Cổng im lặng hồi lâu. Ngoài kia, tiếng mưa bỗng đổi nhịp, không còn rơi thẳng nữa mà xoáy tròn quanh mảnh sân nhỏ trước cửa tiệm.",
        "— Vậy thì cầm lấy chiếc ô màu chàm kia đi. Lớp dầu trẩu mới quét sẽ giữ cho cháu không bị ướt trong mười phút đầu tiên. Bước theo đúng dấu chân tôi, tuyệt đối đừng ngoái đầu nhìn lại nếu nghe thấy ai gọi tên mình.",
        "Thịnh khoác vội chiếc áo tơi vải, bung chiếc ô giấy dầu vừa làm xong rồi bước qua bậc cửa. Ngay khi mũi giày cậu chạm vào vũng nước đọng trước hiên, mặt nước không hề bắn tung tóe mà gợn lên những vòng sóng phát sáng màu ngọc bích."
      ],
      [
        "Con kiệt nhỏ quen thuộc của Huế bỗng kéo dài ra vô tận. Những bức tường rêu thấp biến thành hàng cột đá chạm khắc hình mây nước cao vút. Mưa ngoài trời đột ngột dừng lại giữa không trung — hàng triệu giọt nước treo lơ lửng như những hạt thủy tinh trong suốt, rồi từ từ bay ngược lên bầu trời đen thẫm.",
        "Thịnh ngước mắt kinh ngạc. Phía trước cậu, giữa màn sương mù lấp lánh, hiện ra một cổng thành khổng lồ đúc bằng đồng xanh, trên đỉnh treo hàng trăm chiếc đèn lồng hình giọt nước tỏa sáng rực rỡ.",
        "— Chào mừng tới Vương Quốc Dưới Mưa, chú thợ trẻ. — Quan Giữ Cổng quay lại, giọng trầm hẳn xuống."
      ],
      [
        "Đúng lúc hai người bước qua bậc đá đầu tiên của cổng thành, một hồi trống đồng vang rền từ sâu trong nội điện. Hàng trăm ngọn đèn lồng đồng loạt chuyển từ màu vàng ấm sang sắc đỏ thẫm báo động.",
        "Từ trên mặt nước phẳng lì bên dưới cây cầu đá, những bóng đen mặc giáp vảy cá trồi lên, tay cầm giáo bạc chặn kín lối đi. Quan Giữ Cổng lập tức rút thanh đoản kiếm bằng thủy tinh bên hông, đẩy Thịnh lùi lại phía sau.",
        "— Chạy vào con hẻm đèn xanh bên trái và tìm cô gái cầm ô trắng! — Ông hét lớn giữa tiếng mưa gầm rú. — Triều Lên đến sớm hơn dự kiến rồi — cánh cổng về mặt đất đang bắt đầu đóng lại!"
      ]
    ]
  },

  "tiệm trà bên sông": {
    collection: "Tủ sách Văn Học Đời Thường",
    specs: "Khổ 13 × 19 cm · Giấy ngà chống lóa",
    quote: "“Có những nỗi buồn không cần lời khuyên giải — chỉ cần một ấm trà nóng, một ô cửa nhìn ra sông và ai đó chịu ngồi nghe hết buổi chiều.”",
    blurb: "Nằm nép mình dưới tán cây bàng già ven sông Thu Bồn, tiệm trà Mộc của cô chủ trẻ Vy không có thực đơn cố định. Mỗi vị khách ghé qua đều được pha một ấm trà riêng, đổi lại họ sẽ để lại một câu chuyện chưa từng kể với ai.",
    chapterTitle: "Ấm trà sen cho người lỡ chuyến đò",
    pages: [
      [
        "Nước trong ấm đất nung bắt đầu reo lên những tiếng lách tách nhỏ như tiếng mưa rơi trên lá chuối non. Vy nhấc ấm khỏi bếp than hoa, tráng qua chiếc chén tống bằng sứ men rạn rồi nhẹ tay thả vào ấm một nhúm trà ướp hương sen Tây Hồ. Làn khói mỏng bay lên, mang theo mùi ngọt dịu len lỏi qua khung cửa sổ gỗ mở toang ra mặt sông.",
        "Buổi chiều cuối thu ở Hội An trôi chậm như chính dòng sông Thu Bồn trước hiên nhà. Mặt nước nhuộm màu đồng cũ dưới nắng xiên, thỉnh thoảng một chiếc ghe gỗ lướt qua để lại hai vệt sóng mềm mại vỗ nhẹ vào bậc đá rêu.",
        "Tiệm trà Mộc chỉ kê bốn bộ bàn ghế gỗ mộc mạc, trên tường treo vài bức tranh thủy mặc vẽ hoa cúc và một tấm bảng gỗ nhỏ viết phấn trắng: “Hôm nay có trà sen, trà gừng mật ong và một chỗ ngồi yên tĩnh.”"
      ],
      [
        "Chuông đồng gắn trên cánh cửa gỗ khẽ leng keng. Một người phụ nữ ngoài năm mươi tuổi bước vào, tay xách chiếc túi vải thô màu nâu, trên vai còn vương chút bụi đường. Bà đứng ngập ngừng bên ngưỡng cửa, ánh mắt lướt qua hàng kệ hũ trà gốm xếp ngay ngắn.",
        "— Chào cô, tiệm mình còn phục vụ không ạ? — Giọng bà nhẹ và hơi khàn, mang âm sắc miền Bắc pha chút gió biển.",
        "— Dạ còn ạ. Mời cô ngồi bàn gần cửa sổ cho mát, giờ này gió sông lên dễ chịu lắm. — Vy mỉm cười, rót sẵn một chén nước lọc ấm đặt xuống bàn. — Cô muốn uống trà gì ạ?",
        "Người phụ nữ đặt chiếc túi xuống ghế bên cạnh, thở ra một hơi dài như vừa trút bỏ một chặng đường xa."
      ],
      [
        "— Cô cũng không rõ nữa. Cháu có loại trà nào uống vào đỡ thấy lòng chênh vênh không? Cô vừa lỡ chuyến đò chiều sang Cẩm Kim.",
        "Vy không hỏi vì sao bà lỡ chuyến, cũng không hỏi bà sang bên kia sông tìm ai. Ba năm mở tiệm trà nhỏ này dạy cô một điều: khi người ta tìm đến một quán vắng bên sông, điều họ cần nhất là khoảng lặng trước khi mở lòng.",
        "— Vậy cháu pha cho cô ấm trà sen ướp nhụy nhé. Vị đầu hơi chát nhẹ, nhưng hậu ngọt sâu và thơm lâu lắm. — Vy quay lại quầy, nâng ấm nước sôi rót theo vòng tròn chậm rãi. — Ở tiệm cháu có một lệ nhỏ: nếu uống thấy hợp, lúc nào tiện cô kể cho cháu nghe một câu chuyện làm quà, còn không cứ ngồi ngắm sông đến tối cũng được ạ."
      ],
      [
        "Khói trà quyện trong ánh nắng vàng mật. Người phụ nữ nâng chén trà nhỏ bằng hai tay, đưa lên gần mũi hít một hơi thật sâu. Khóe mắt bà chợt dịu lại, những nếp nhăn mảnh nơi đuôi mắt giãn ra đôi chút.",
        "— Thơm quá… giống hệt mùi trà ông nội cô hay pha hồi còn sống. — Bà nhấp một ngụm nhỏ, đặt chén xuống đĩa sứ. — Hồi ấy cô mới mười chín tuổi, bỏ nhà đi theo đoàn cải lương về tận miền Tây, chỉ kịp để lại mảnh giấy trên bàn trà.",
        "Vy lặng lẽ ngồi xuống chiếc ghế đối diện, đặt thêm một đĩa mứt gừng dẻo thái sợi mỏng lên bàn. Ngoài sông, đàn chim én chao liệng sát mặt nước, báo hiệu hoàng hôn sắp buông xuống."
      ],
      [
        "— Ba mươi hai năm rồi cháu ạ. — Giọng bà đều đều, không còn vẻ gượng gạo lúc mới bước vào. — Cô cứ nghĩ mình không đủ can đảm quay về nữa. Hôm qua nhận được thư của đứa cháu gọi bằng cô ruột báo tin căn nhà gỗ bên Cẩm Kim sắp phải bán đi, cô mới vội vàng mua vé tàu.",
        "— Thế sao tới bến rồi cô lại lỡ chuyến đò? — Vy khẽ hỏi, giọng mềm như tiếng nước vỗ mạn thuyền.",
        "Người phụ nữ cười buồn, ngón tay xoay nhẹ vành chén sứ:",
        "— Thật ra đò chưa chạy đâu cháu. Cô đứng ngay trên cầu gỗ, nhìn thấy mái ngói rêu bên kia sông rồi, nhưng hai chân cứ nặng như đeo chì. Cô sợ bước vào sân mà chẳng còn ai nhận ra mình nữa."
      ],
      [
        "Vy im lặng châm thêm nước sôi vào ấm. Hương sen lại bốc lên lần thứ hai, đằm hơn và sâu lắng hơn nước đầu. Cô nhớ đến chiếc hộp gỗ dưới quầy thu ngân — nơi cô lưu giữ hàng trăm mẩu giấy ghi lại những câu chuyện của khách qua đường suốt ba năm qua.",
        "— Cô biết không, tháng trước cũng có một chú thợ mộc bên Cẩm Kim sang tiệm cháu uống trà. — Vy chậm rãi nói. — Chú ấy bảo cả đời làm nghề đóng thuyền, chỉ tiếc nhất là chiếc thuyền nhỏ đóng tặng em gái năm chú hai mươi tuổi vẫn còn cất dưới mái hiên, chưa một lần hạ thủy.",
        "Bàn tay đang cầm chén trà của người phụ nữ chợt khựng lại. Đôi mắt bà mở lớn, ánh lên một tia sáng run rẩy."
      ],
      [
        "— Chú ấy… có phải tên là Tấn không cháu? Trên bàn tay trái có vết sẹo dài do đục gỗ hồi trẻ?",
        "Vy mỉm cười gật đầu. Thật ra hôm ấy ông Tấn còn gửi lại ở tiệm một chiếc hộp nhỏ bọc khăn lụa cũ, dặn rằng nếu có người phụ nữ nào từ xa về hỏi đường sang xóm mộc Cẩm Kim thì đưa giúp ông.",
        "— Chú ấy không bán nhà đâu cô ạ. Chú chỉ nhờ con gái viết thư thế để xem cô có chịu về không thôi. Hôm trước ghé đây, chú còn hỏi cháu cách ướp trà sen cho khỏi đắng."
      ],
      [
        "Một giọt nước mắt lăn xuống gò má rám nắng của người phụ nữ, rơi lặng lẽ lên mặt bàn gỗ sẫm màu. Bà vội lấy khăn tay chấm nhẹ, vừa cười vừa nấc khẽ. Ngoài hiên, những chiếc đèn lồng vải lụa dọc bờ sông bắt đầu thắp sáng, đổ bóng lung linh xuống mặt nước tím thẫm.",
        "Vy đứng dậy, bước tới quầy thu ngân lấy chiếc hộp bọc khăn lụa đặt nhẹ trước mặt bà. Bên ngoài hộp cột một sợi dây đỏ đã phai màu.",
        "— Chuyến đò cuối cùng trong ngày là lúc sáu giờ rưỡi. Từ đây ra bến chỉ mất năm phút đi bộ thôi ạ."
      ],
      [
        "Người phụ nữ ôm chặt chiếc hộp vào ngực, đứng dậy cảm ơn Vy rối rít rồi vội vã bước ra khỏi tiệm, bóng dáng hòa vào dòng người tản bộ dưới ánh đèn lồng vàng ấm.",
        "Vy mỉm cười thu dọn chén trà, lòng nhẹ bẫng. Khi nhấc chiếc đĩa sứ nhỏ lên, cô thấy bên dưới có kẹp một tờ giấy gấp tư cùng chiếc chìa khóa đồng cũ kỹ không phải của vị khách vừa rời đi.",
        "Cô mở tờ giấy ra dưới ánh đèn vàng. Nét chữ quen thuộc đến nhói tim hiện ra trước mắt — nét chữ của người anh trai đã bặt vô âm tín suốt năm năm nay: “Vy à, anh vừa ghé tiệm lúc sáng nhưng chưa dám bước vào. Hẹn em ở bến đò cũ lúc bảy giờ tối nay.”"
      ]
    ]
  },

  "đường đua sao băng": {
    collection: "Tủ sách Thể Thao & Khát Vọng",
    specs: "Khổ 14 × 20,5 cm · Giấy trắng định lượng 85gsm",
    quote: "“Một tay đua giỏi có thể thắng một chặng nước rút, nhưng chỉ có cả đội cùng cắt gió mới đưa được chiếc áo vàng về tới đích.”",
    blurb: "Đội xe đạp trẻ Sao Băng của trường Trung học phổ thông Hòa Bình đứng trước nguy cơ giải thể nếu không lọt vào top 3 giải Vô địch Trẻ miền Trung. Năm chàng trai với năm cái tôi khác biệt buộc phải học cách tin tưởng nhau trên từng vòng quay bàn đạp.",
    chapterTitle: "Vòng quay đầu tiên trên đèo Cả",
    pages: [
      [
        "Năm giờ sáng, sương mù còn giăng trắng xóa trên mặt đường nhựa chạy men sườn đồi. Tiếng líp xe đạp quay rào rào xé toạc không gian tĩnh mịch của buổi sớm. Khôi cúi rạp người trên ghi-đông, hai cánh tay ghì chặt lấy tay lái cong, mồ hôi lăn từ thái dương xuống cằm rồi rơi thẳng lên khung xe hợp kim màu xanh coban.",
        "Đồng hồ tốc độ gắn trên cổ xe báo 42 km/h. Phía trước cậu chừng ba thân xe, bóng áo thi đấu màu vàng cam của Đức đang nhấp nhô đều đặn theo từng nhịp đạp đứng. Gió sớm táp thẳng vào mặt lạnh buốt, rát như kim châm, nhưng đôi chân Khôi vẫn guồng không ngừng nghỉ.",
        "— Này, giữ cự ly đi Khôi! Cậu tách xa quá là ăn trọn gió ngược đấy! — Giọng Sơn vọng lên từ phía sau, hơi thở dồn dập nhưng vẫn giữ được nhịp đều."
      ],
      [
        "— Ai cần núp gió! Tớ tự kéo lên được! — Khôi gắt nhẹ, gồng bắp chân nhấn mạnh bàn đạp để vượt qua Đức ở khúc cua chữ S.",
        "Chiếc xe lao vút lên, bánh lốp mảnh ma sát với mặt đường ẩm tạo ra tiếng rít sắc lạnh. Chỉ trong năm giây, Khôi đã vọt lên dẫn đầu. Cảm giác xé gió lao đi một mình khiến lồng ngực cậu rộn ràng phấn khích — thứ cảm giác tự do tuyệt đối mà cậu luôn tìm kiếm kể từ ngày đầu tiên chạm vào chiếc xe đạp đua cũ của bố.",
        "Nhưng niềm phấn khích ấy chỉ kéo dài được đúng năm trăm mét. Con dốc 8% dài hai cây số bất ngờ hiện ra trước mặt như một bức tường nhựa đen."
      ],
      [
        "Cơn gió ngược từ phía biển thổi thốc thẳng vào ngực Khôi, nặng như có ai đang đặt hai bàn tay đẩy vai cậu lại. Đôi chân vừa bung sức lúc nãy bắt đầu căng cứng, axit lactic tràn xuống bắp đùi nóng ran. Đồng hồ tốc độ tụt nhanh từ 38 xuống 26, rồi 21 km/h.",
        "Từ phía sau, Đức, Sơn và hai thành viên còn lại của đội Sao Băng — Hải và Minh — lướt qua Khôi thành một hàng dọc thẳng tắp, bánh xe người sau chỉ cách bánh xe người trước chưa đầy một gang tay. Họ thay phiên nhau lên đầu cắt gió mỗi ba mươi giây, nhịp đạp đều như một cỗ máy đồng bộ.",
        "— Thấy hậu quả của việc làm anh hùng đơn độc chưa? — Đức liếc sang Khôi khi lướt qua, ánh mắt lạnh lùng không chút cảm thông. — Đu bám vào đuôi xe Sơn đi, không thì hôm nay khỏi về ăn sáng."
      ],
      [
        "Khôi cắn chặt môi, cổ họng đắng ngắt vì cả mệt lẫn tự ái. Cậu hạ số đĩa xuống tầng nhẹ nhất, gồng mình bám theo vệt bánh xe của Sơn. Kỳ lạ thay, ngay khi cậu lọt vào khoảng không ngay sau lưng đồng đội, sức cản của gió giảm hẳn đi như vừa bước vào sau một bức tường vô hình.",
        "Tiếng còi tuýt vang lên từ chiếc xe máy bấm giờ chạy song song bên lề đường. Huấn luyện viên Hùng — người đàn ông có làn da cháy nắng và mái tóc cắt cua ngắn ngủn — vẫy tay ra hiệu cả đội tấp vào bãi đất trống trên đỉnh đèo.",
        "Năm chiếc xe dừng lại, hơi nóng từ người các tay đua bốc lên hòa vào làn sương sớm. Khôi chống hai tay lên ghi-đông, thở hồng hộc, lồng ngực phập phồng dữ dội."
      ],
      [
        "— Mười bảy phút bốn mươi hai giây! — Thầy Hùng bấm tắt đồng hồ, ném cái nhìn nghiêm khắc về phía cả đội. — Chậm hơn chuẩn giải năm ngoái tận một phút rưỡi. Với thành tích này, các cậu định đi thi hay định đi dạo ngắm cảnh hả?",
        "— Tại Khôi phá đội hình ở đoạn chân dốc đấy thầy! — Đức rút bình nước, tu một ngụm lớn rồi quệt miệng. — Đã thống nhất chạy đội hình kéo luân phiên rồi mà cậu ta cứ mạnh ai nấy vọt.",
        "— Tớ tưởng chặng leo đèo ai khỏe hơn thì lên trước chứ! — Khôi bật lại, mặt đỏ bừng. — Chứ cứ lề mề 35 km/h ở đoạn bằng thì bao giờ mới bỏ xa được đội Trường Năng Khiếu?"
      ],
      [
        "— Cậu tưởng đua xe đạp đường trường là chạy 100 mét cá nhân à? — Đức bước tới một bước, ánh mắt tóe lửa. — Nếu cậu bung hết sức ở cây số thứ mười, thì ai sẽ là người kéo nước rút ở năm trăm mét cuối cùng?",
        "— Đủ rồi! — Giọng thầy Hùng trầm xuống nhưng đủ sức làm cả hai im bặt. — Giải Vô địch Trẻ miền Trung chỉ còn đúng ba tuần nữa. Hôm qua ban giám hiệu đã thông báo: nếu năm nay câu lạc bộ không đứng trong top 3 đồng đội, nhà trường sẽ cắt kinh phí và giải thể đội xe đạp.",
        "Cả bãi đất trống bỗng lặng ngắt. Sơn ngừng lau mồ hôi, Hải và Minh nhìn nhau lo lắng. Căn nhà kho cũ sau sân thể dục — nơi năm đứa tự tay sửa từng chiếc săm xe, sơn lại từng khung sườn — bỗng hiện lên rõ mồn một trong đầu Khôi."
      ],
      [
        "— Đứng thứ ba đồng đội nghĩa là ít nhất bốn người trong năm đứa các cậu phải về đích trong nhóm đầu. — Thầy Hùng chỉ tay xuống cung đường quanh co phía dưới thung lũng. — Khôi có lực nước rút tốt nhất đội, nhưng không có Đức giữ nhịp và Sơn kéo đèo, cậu chỉ là một tay đua nghiệp dư hết hơi giữa đường.",
        "Khôi cúi đầu nhìn xuống đôi giày cá bám đầy bụi đường. Lần đầu tiên cậu nhận ra khoảng cách giữa việc “đạp thật nhanh” và việc “chiến thắng một cuộc đua” xa nhau đến thế nào.",
        "— Chiều nay tập lại bài cắt gió ở đoạn đường ven biển. — Đức bỗng lên tiếng, ném cho Khôi một thanh lương khô từ túi áo sau. — Nếu cậu chịu nghe hiệu lệnh của tớ trong ba tuần tới, tớ hứa sẽ đưa cậu tới đúng vạch 300 mét cuối mà không tốn một giọt sức nào."
      ],
      [
        "Khôi bắt lấy thanh lương khô, ngẩng lên nhìn đội trưởng của mình. Ánh nắng bình minh vừa ló rạng sau rặng núi xa, chiếu rọi cả một vùng biển bạc lấp lánh dưới chân đèo.",
        "— Được thôi. Nhưng nếu cậu kéo chậm hơn 45 km/h ở đoạn bằng thì đừng trách tớ vượt mặt đấy! — Khôi nhếch mép cười.",
        "— Cứ chờ đấy mà xem! — Sơn bật cười vỗ mạnh lên vai cả hai đứa, phá tan bầu không khí căng thẳng."
      ],
      [
        "Đúng lúc cả đội chuẩn bị quay xe đổ đèo về trường, một nhóm sáu tay đua mặc áo đen sọc đỏ lướt vút qua bãi đất trống với tốc độ kinh người. Tiếng bánh xe carbon rền vang như tiếng gió lốc.",
        "Người đi đầu — cao lớn, đeo kính râm tráng gương — hơi ngoái đầu lại liếc nhìn tấm biển tên “Sao Băng” in mờ trên lưng áo Khôi, rồi giơ ba ngón tay chỉ xuống mặt đường trước khi biến mất sau khúc cua.",
        "— Là Hoàng Vũ, đương kim áo vàng của Trường Năng Khiếu! — Hải hít sâu một hơi, giọng lạc đi. — Hắn vừa đăng ký thi đấu ở cự ly trẻ năm nay… và hắn đang nhắm thẳng vào kỷ lục đèo Cả!"
      ]
    ]
  },

  "ngọn hải đăng xanh": {
    collection: "Tủ sách Phiêu Lưu & Khám Phá",
    specs: "Khổ 14 × 20,5 cm · Minh họa mực xanh dương",
    quote: "“Ánh đèn trắng dẫn lối cho tàu thuyền tránh đá ngầm; còn ánh đèn xanh chỉ bật sáng khi có ai đó ngoài khơi đang gọi một cái tên.”",
    blurb: "Nghỉ hè ở đảo Lý Sơn cùng ông ngoại là cựu nhân viên trạm khí tượng, hai chị em Diệp và Bi phát hiện ngọn hải đăng cũ phía mũi đông — vốn đã ngừng hoạt động mười năm nay — bỗng phát ra ba chớp sáng màu xanh ngọc mỗi đêm không trăng.",
    chapterTitle: "Ba nhịp sáng từ mũi Đông",
    pages: [
      [
        "Biển Lý Sơn vào đêm cuối tháng tối đen như mực, chỉ còn tiếng sóng vỗ rì rào vào bờ kè đá bazan và ánh đèn vàng từ những con tàu câu mực nhấp nháy ngoài khơi xa. Trên gác mái nhà ông ngoại, Diệp đang mở cuốn sổ ghi chép thiên văn thì thằng Bi — em trai mười hai tuổi của cô — chạy ù lên cầu thang gỗ, thở không ra hơi.",
        "— Chị Diệp ơi! Ra ban công mau lên! Cái tháp cũ ở mũi Đông lại sáng đèn rồi kìa!",
        "Diệp vội đặt bút xuống, cầm chiếc ống nhòm cũ của ông ngoại chạy theo em ra hiên. Gió biển thổi lồng lộng làm chiếc áo phông rộng thùng thình của hai chị em bay phần phật. Xa xa, trên mỏm đá đen nhô ra biển ở phía đông hòn đảo, bóng dáng sừng sững của ngọn hải đăng cũ hiện lên lờ mờ trên nền trời đầy sao."
      ],
      [
        "Chính xác vào lúc Diệp đưa ống nhòm lên mắt, đỉnh tháp bỗng lóe lên một tia sáng màu xanh ngọc bích — không phải màu vàng ấm của đèn hải đăng mới ở phía tây đảo, mà là thứ ánh sáng trong trẻo như màu nước biển sâu.",
        "Sáng ngắn. Sáng ngắn. Rồi một nhịp sáng dài kéo ra gần ba giây. Sau đó tất cả lại chìm vào bóng tối đặc quánh.",
        "— Chị thấy chưa! Em đâu có nhìn gà hóa cuốc! — Bi níu chặt tay áo chị, giọng vừa hồi hộp vừa đắc thắng. — Đêm qua cũng đúng chín giờ rưỡi, nó chớp y hệt ba nhịp như thế!"
      ],
      [
        "Diệp hạ ống nhòm xuống, tim đập thình thịch. Tháng trước khi mới ra đảo, ông ngoại đã kể rằng ngọn hải đăng mũi Đông bị bỏ hoang từ sau cơn bão lớn năm 2014. Toàn bộ hệ thống điện dẫn ra mũi đá đã bị cắt, thấu kính xoay cũng được tháo đem về đất liền bảo quản. Một ngọn tháp không điện, không đèn thì lấy gì mà phát sáng?",
        "— Hai đứa chưa ngủ à? Gió ngoài ấy lạnh lắm đấy! — Giọng ông ngoại vang lên từ dưới nhà, kèm theo tiếng lạch cạch của ấm nước chè.",
        "— Dạ tụi con xuống ngay ạ! — Diệp đáp vọng xuống, rồi quay sang ra hiệu cho Bi giữ im lặng. — Đừng nói với ông vội, kẻo ông cấm hai đứa ra bãi đá. Mai sáng mình ra tận nơi kiểm tra."
      ],
      [
        "Sáng hôm sau, khi mặt trời mới lên quá ngọn dừa chừng hai sào, hai chị em đã đạp chiếc xe mini cũ men theo con đường đất đỏ dẫn ra mũi Đông. Hai bên đường là những ruộng tỏi xanh mướt trải dài trên nền cát trắng, thơm hăng hắc trong nắng sớm.",
        "Càng gần chân tháp, đường càng gập ghềnh những tảng đá núi lửa đen bóng. Ngọn hải đăng cao gần ba mươi mét hiện ra trước mắt: lớp sơn vôi trắng đã loang lổ rêu xanh, nhưng dải sơn xanh dương chạy vòng quanh đỉnh tháp vẫn còn rõ nét.",
        "Cánh cửa sắt ở chân tháp bị khóa bằng một ổ khóa đồng lớn đã hoen gỉ. Thế nhưng khi Bi đi vòng ra phía mặt hướng biển, cậu bé bỗng reo khẽ."
      ],
      [
        "— Chị Diệp, nhìn chỗ nền cát này đi! Có dấu giày mới tinh!",
        "Diệp bước tới cúi xuống quan sát. Trên dải cát mịn sát chân tường đá, những vết hằn đế giày thể thao còn sắc nét, chứng tỏ có người mới tới đây không lâu — rất có thể là ngay đêm qua. Lần theo dấu chân, hai chị em phát hiện một ô cửa thông gió ở tầng hầm đã bị tháo song sắt từ lúc nào, đủ rộng để một người chui lọt.",
        "— Mình… có nên vào không chị? — Bi hơi chùn bước, nhìn vào khoảng tối hun hút bên trong.",
        "— Có đèn pin đây rồi. Nhỡ có ai bị lạc hoặc gặp nạn ngoài đảo thì sao? — Diệp bật chiếc đèn pin nhỏ, hít sâu một hơi rồi chui vào trước."
      ],
      [
        "Bên trong ngọn hải đăng mát lạnh và thoảng mùi muối biển đậm đặc. Một cầu thang sắt xoắn ốc chạy tít lên đỉnh tháp, mỗi bước chân đặt lên đều phát ra tiếng “keng” vang vọng khắp lòng tháp rỗng.",
        "Hai chị em leo chậm rãi từng bậc một, bụi mịn bay lơ lửng trong luồng sáng đèn pin. Lên đến gian phòng đèn trên cùng, Diệp khựng lại. Không hề có thấu kính lớn như cô tưởng, mà ở chính giữa sàn gỗ đặt một chiếc đèn bão cũ bằng đồng, xung quanh gắn những tấm kính màu xanh lục được cắt gọt cực kỳ khéo léo.",
        "Bên cạnh chiếc đèn là một cuốn sổ hải trình bọc da đã sờn góc và một chiếc la bàn cổ."
      ],
      [
        "Diệp thận trọng lật trang cuối cùng của cuốn sổ. Không phải chữ viết ngày xưa, mà là nét bút bi xanh còn rất mới, ghi rõ ràng từng cột ngày tháng và tọa độ:",
        "“Đêm 12/7: Chớp xanh 2 ngắn 1 dài. Tàu không trả lời.”",
        "“Đêm 13/7: Chớp xanh 2 ngắn 1 dài. Thấy ánh đèn đáp lại ở hướng Đông Nam, cách bờ 3 hải lý.”",
        "— Chị ơi, ai lại liên lạc với tàu ngoài khơi bằng đèn hải đăng bỏ hoang thế này? — Bi thì thầm, mắt dán chặt vào tấm bản đồ biển trải rộng trên mặt bàn gỗ bên cạnh."
      ],
      [
        "Trên tấm bản đồ, một vùng rạn san hô ngầm phía đông nam đảo được khoanh tròn bằng bút chì đỏ, bên cạnh ghi dòng chữ: “Tàu hàng Hải Yến — 1998”.",
        "Đúng lúc Diệp định dùng điện thoại chụp lại trang sổ, tiếng sỏi đá lạo xạo bỗng vang lên từ ngay dưới chân tháp. Tiếp đó là tiếng cánh cửa sắt nặng nề bị ai đó mở khóa kêu kèn kẹt.",
        "Hai chị em giật mình tắt phụt đèn pin, nép vội vào khoảng tối sau trụ bê tông giữa phòng đèn. Tiếng bước chân vững chãi bắt đầu vang lên trên từng bậc cầu thang sắt xoắn ốc, mỗi lúc một gần."
      ],
      [
        "Tim Diệp đập mạnh đến mức cô sợ người đang đi lên cũng nghe thấy. Bi nắm chặt lấy vạt áo chị, nín thở. Ánh nắng qua khung kính tròn hắt bóng một người đàn ông đội mũ cói rộng vành đang bước lên bậc thang cuối cùng.",
        "Ông ta không tỏ ra bất ngờ khi thấy sàn gỗ có dấu chân nhỏ xíu. Ông dừng lại giữa gian phòng, quay thẳng về phía trụ bê tông nơi hai chị em đang trốn và khẽ cất tiếng:",
        "— Hai đứa ra đây đi. Nhanh lên — tàu lạ ngoài khơi vừa đổi hướng vào bãi đá ngầm rồi, chúng ta chỉ còn mười phút để đổi tín hiệu đèn!"
      ]
    ]
  },

  "vệt mực mùa thu": {
    collection: "Tủ sách Học Đường & Nghệ Thuật",
    specs: "Khổ 14,5 × 20,5 cm · Giấy mỹ thuật ngà nhẹ",
    quote: "“Mỗi vệt màu loang ra ngoài đường viền không phải là một nét hỏng — đôi khi đó chính là nơi bức tranh bắt đầu biết thở.”",
    blurb: "Chỉ còn ba tuần nữa là tới triển lãm cuối năm của câu lạc bộ Mỹ thuật trường Chu Văn An, nhưng bức tranh chủ đề chính dài bốn mét vẫn chỉ là một tấm toan trắng toát vì cả nhóm chẳng ai tìm được tiếng nói chung.",
    chapterTitle: "Tấm toan trắng ở tầng áp mái",
    pages: [
      [
        "Mùi sơn dầu quyện với mùi dầu thông nồng nhẹ bao trùm lấy căn phòng áp mái nằm cuối dãy nhà C. Qua khung cửa sổ mái vòm, tán xà cừ ngoài sân trường đã bắt đầu ngả sang màu vàng úa, thỉnh thoảng vài chiếc lá khô xoay tròn theo gió rồi đậu hờ lên bậu cửa.",
        "Nhã ngồi xếp bằng trên nền gạch bông cũ, đầu bút lông số 4 vẫn còn ướt màu xanh lam nhưng mãi chưa chịu đặt xuống giấy. Trước mặt cô, dựng dựa vào bức tường quét vôi trắng, là tấm khung toan khổng lồ cao hai mét, rộng bốn mét — tác phẩm tập thể mà câu lạc bộ Mỹ thuật phải hoàn thành cho lễ kỷ niệm sáu mươi năm thành lập trường.",
        "— Này, nếu nhìn chằm chằm mà tấm toan tự hiện màu lên được thì tớ cũng ngồi thiền với cậu từ sáng rồi đấy! — Giọng Huy vang lên từ góc phòng, nơi cậu đang lúi húi rửa bảng pha màu."
      ],
      [
        "— Đừng chọc nữa! — Nhã thở dài, đặt cọ xuống khay sứ. — Đã bốn buổi chiều rồi mà bọn mình vẫn chưa chốt nổi bố cục. Nhóm khối 10 muốn vẽ phong cách hoạt hình rực rỡ, khối 11 đòi vẽ hiện thực cổ điển, còn mấy anh chị khối 12 thì chỉ kịp chạy qua nộp phác thảo rồi lại tất bật ôn thi đại học.",
        "Huy lau tay vào chiếc tạp dề loang lổ đủ bảy sắc cầu vồng, bước lại ngồi cạnh cô. Cậu nhặt một mẩu than vẽ, vạch nhẹ lên tờ giấy nháp một đường cong mềm mại.",
        "— Hay là mình đừng cố ép tất cả vào một phong cách nữa? Mùa thu ở trường mình vốn đâu chỉ có một màu vàng. Có góc sân nắng gắt, có góc hành lang rêu ẩm, có cả cái cầu thang gỗ tối om ở khu nhà B nữa."
      ],
      [
        "Cánh cửa gỗ phòng áp mái bật mở. Trâm — cô bạn lớp 10 mới vào câu lạc bộ năm nay, nổi tiếng ít nói nhưng vẽ màu nước đẹp đến nao lòng — rụt rè bước vào, tay ôm một xấp giấy khổ lớn.",
        "— Em… em có vẽ thử vài mảng màu cho góc bên trái. — Trâm đặt xấp giấy xuống sàn, giọng nhỏ nhẹ. — Nhưng em sợ màu nước loang quá, không hợp với sơn acrylic của anh chị.",
        "Nhã cầm những bức phác thảo của Trâm lên xem. Trong tranh, nắng thu không nằm gọn gàng trên tán cây mà chảy tràn xuống cả dãy ghế đá, nhuộm tím những vệt bóng đổ và hòa lẫn vào màu áo trắng học trò bằng những vệt loang tự do đầy cảm xúc."
      ],
      [
        "— Đẹp quá Trâm ơi! — Nhã thốt lên, mắt sáng rỡ. — Cái ánh sáng chỗ hành lang thư viện này em pha màu gì mà trong thế?",
        "— Em pha vàng đất với một chút tím nhạt, rồi để nước tự chảy khi giấy còn ướt ạ. — Trâm mỉm cười e thẹn. — Nhưng sáng nay anh Nam phó chủ nhiệm bảo vẽ kiểu này nhìn hơi… lộn xộn, sợ các thầy cô trong ban giám hiệu không duyệt.",
        "Huy khẽ nhíu mày. Nam là tay vẽ chì xuất sắc nhất trường, mọi đường nét của cậu đều chuẩn xác như dùng thước đo, nhưng chính sự cầu toàn ấy lại khiến không khí câu lạc bộ hai tuần nay lúc nào cũng căng như dây đàn."
      ],
      [
        "Vừa nhắc đến tên, Nam đã bước vào phòng với cặp ống đựng bản vẽ đeo chéo vai. Cậu không chào hỏi dài dòng mà tiến thẳng tới tấm toan trắng, dán lên góc trên một tờ bản vẽ chia tỷ lệ chi tiết bằng bút kỹ thuật.",
        "— Mình đã chia xong lưới ô vuông rồi. — Nam nói đều đều. — Từ chiều nay mỗi người nhận đúng một ô, tô theo bảng mã màu mình đã chuẩn bị sẵn. Làm thế này chắc chắn kịp tiến độ trong mười ngày và không bị lệch tông.",
        "Cả phòng lặng đi vài giây. Nhã nhìn bảng mã màu đánh số khô khan kia, bỗng thấy cổ họng nghèn nghẹn."
      ],
      [
        "— Nam này, tụi mình là câu lạc bộ Mỹ thuật chứ có phải xưởng in đâu! — Nhã đứng dậy, giọng cố giữ bình tĩnh. — Nếu ai cũng tô theo ô số thì bức tranh này còn gì là cảm xúc của tụi mình nữa?",
        "— Cảm xúc không giúp bức tranh hoàn thành đúng ngày khai mạc đâu Nhã ạ. — Nam quay lại, ánh mắt nghiêm nghị. — Cậu quên năm ngoái tụi mình bị cắt mất nửa gian trưng bày vì nộp tranh trễ à? Năm nay là năm cuối cấp của tụi mình rồi, tớ không muốn kết thúc bằng một thất bại.",
        "Lời nói của Nam như chạm đúng vào nỗi lo thầm kín của mọi người. Trâm cúi gằm mặt, lặng lẽ thu lại xấp tranh màu nước của mình."
      ],
      [
        "Nhã nhìn Nam, rồi lại nhìn tấm toan trắng mênh mông. Ngoài sân trường, tiếng trống tan học chiều ngân lên rộn rã, tiếng cười nói của học sinh ùa ra cổng trường như một dòng suối nhỏ. Cô chợt nhận ra Nam không hề ghét sự tự do — cậu chỉ đang quá sợ những điều không thể kiểm soát trước ngưỡng cửa trưởng thành.",
        "Không nói thêm lời nào, Nhã nhúng cây cọ bản lớn vào lọ mực nho pha loãng, tiến thẳng tới giữa tấm toan trắng và quẹt một đường cong dài, dứt khoát từ góc trên xuống dưới.",
        "— Này! Cậu làm cái gì thế?! — Nam trợn tròn mắt, bước vội lên định giữ tay cô lại. — Hỏng hết nền toan rồi!"
      ],
      [
        "— Chưa hỏng đâu. — Nhã mỉm cười, giơ cây cọ ra trước mặt Nam. — Nhìn đi, vệt mực này giống hình gì?",
        "Vệt mực đen pha nước loang nhẹ ở mép, uốn lượn mềm mại như thân một cây bàng già đang vươn cành trong gió thu. Huy lập tức hiểu ý, cậu vớ ngay tuýp màu vàng nghệ quẹt thêm vài nhát phóng khoáng quanh ngọn cây. Trâm cũng mạnh dạn chấm cọ màu cam đất lên khoảng trống bên dưới.",
        "Nam đứng sững lại nhìn vệt mực đang từ từ thấm vào sợi vải thô. Đôi vai lúc nào cũng gồng cứng của cậu khẽ thả lỏng."
      ],
      [
        "Đúng lúc Nam vừa cầm lấy cây cọ đầu tiên định chấm xuống bảng màu, tiếng bước chân vội vã vang lên ngoài cầu thang. Cô phụ trách đoàn trường đẩy cửa bước vào, gương mặt đầy vẻ lo âu:",
        "— Các em ơi, có chuyện rồi! Ban tổ chức vừa gửi thông báo khẩn: phòng triển lãm ở nhà đa năng bị dột nặng sau trận mưa đêm qua, triển lãm phải dời sớm lên cuối tuần này — tức là chỉ còn bốn ngày nữa thôi!",
        "Cả bốn đứa đứng chết lặng. Bốn ngày cho một bức tranh khổ bốn mét còn đang mới chỉ có một vệt mực duy nhất — và ngoài trời, những đám mây đen của cơn bão thu lại đang ùn ùn kéo tới."
      ]
    ]
  },

  "bưu điện mặt trăng": {
    collection: "Tủ sách Kỳ Ảo Thiếu Nhi",
    specs: "Khổ 13,5 × 20 cm · In hai màu xanh đêm & vàng trăng",
    quote: "“Mọi lời chưa kịp nói với người đã đi xa đều không hề biến mất — chúng hóa thành những bức thư nhẹ hơn gió, bay lên chờ ở mặt trăng.”",
    blurb: "Ở tuổi mười ba, Tí là người đưa thư tập sự duy nhất của Bưu cục Trăng Khuyết — nơi nhận gửi những lời nhắn từ trái đất lên các vì sao. Nhưng trong ca trực đầu tiên, cậu lại đánh rơi lá thư quan trọng nhất xuống một thị trấn đang ngủ say.",
    chapterTitle: "Chuyến giao thư đêm mười sáu",
    pages: [
      [
        "Ở Bưu cục Trăng Khuyết, ngày làm việc bắt đầu khi mặt trời lặn hẳn sau dãy núi mây và kết thúc ngay trước lúc gà gáy canh năm. Tí chỉnh lại chiếc mũ nồi màu xanh dương có đính huy hiệu lưỡi liềm bạc, hít một hơi thật sâu mùi bụi sao thơm như mùi bánh quy nướng vừa ra lò.",
        "Chiếc túi da đeo chéo bên hông cậu phồng căng những phong bì làm từ cánh bướm đêm và giấy bạc mỏng. Mỗi phong bì đều tỏa ra một thứ ánh sáng dìu dịu khác nhau: thư nhớ nhà ánh lên màu vàng ấm, thư xin lỗi mang sắc xanh nhạt, còn thư chứa điều ước bí mật thì lấp lánh như giọt sương trên lá cỏ.",
        "— Nhớ kỹ nguyên tắc số một chưa, cậu nhóc? — Bác Cú trưởng bưu cục đẩy gọng kính tròn xuống chóp mỏ, giọng khàn đặc nhưng hiền hậu. — Tuyệt đối không được để thư chạm đất trước khi đóng dấu sao, nghe chưa!"
      ],
      [
        "— Dạ cháu nhớ rồi ạ! — Tí đứng nghiêm chào kiểu bưu tá, rồi nhảy phắt lên chiếc xe đạp bay có hai bánh đan bằng tơ ánh sáng.",
        "Chỉ cần nhấn nhẹ bàn đạp ba vòng, chiếc xe đã lướt êm ru qua bến đậu làm bằng mây trắng, lao thẳng vào khoảng không bao la đầy gió mát. Bên dưới cậu hàng nghìn thước, Trái Đất hiện ra như một tấm thảm nhung đen thẫm điểm đầy những đốm sáng vàng ấm áp của các khu phố và con đường.",
        "Hôm nay là đêm rằm tháng tám muộn một ngày, mặt trăng tròn vành vạnh treo ngay trên đỉnh đầu như một chiếc đèn lồng khổng lồ. Tí huýt sáo một giai điệu vui tai, kiểm tra lại danh sách bảy vì sao cần ghé qua trong ca trực đầu tiên."
      ],
      [
        "Năm lá thư đầu tiên được giao trót lọt chỉ trong vòng một tiếng. Ngôi sao Chòm Gấu Nhỏ còn tặng cậu một viên kẹo làm từ sương mù ngọt lịm. Tí bắt đầu thấy nghề đưa thư sao hóa ra cũng chẳng khó như lời đồn — cho đến khi cậu bay qua vùng gió xoáy phía trên một thị trấn ven biển nhỏ.",
        "Một cơn gió lốc tinh nghịch bất ngờ ập tới từ rìa đám mây giông, hất nghiêng chiếc ghi-đông xe đạp. Tí vội nắm chặt tay lái lấy lại thăng bằng, nhưng nắp túi da bên hông cậu đã bật khuy lúc nào không hay.",
        "Một phong bì nhỏ màu trắng bạc trượt khỏi túi, chao lượn như chiếc lá khô rồi rơi vút xuống lớp sương đêm phía dưới."
      ],
      [
        "— Ôi không! — Tí hét lên, vội vã ngoặt đầu xe bổ nhào xuống theo.",
        "Đó không phải lá thư bình thường. Khi nhận túi từ tay bác Cú, Tí nhớ rõ phong bì ấy được niêm phong bằng một giọt nước mắt kết tinh, đề người nhận là “Ngôi Sao Hôm — Gửi từ cô bé hay ngồi bên cửa sổ tầng hai”. Nếu nó rơi xuống đất trước bình minh, lời nhắn bên trong sẽ mãi mãi bị quên lãng.",
        "Chiếc xe đạp bay rẽ màn mây ẩm, hạ cánh nhẹ bẫng xuống mái ngói đỏ của một ngôi nhà nhỏ có giàn hoa giấy phủ kín ban công. Tí nhảy xuống, dáo dác nhìn quanh trong bóng tối."
      ],
      [
        "Lá thư bạc nằm vắt vẻo ngay trên bậu cửa sổ gỗ tầng hai, tỏa ra một quầng sáng mờ ảo như ánh đom đóm. Tí mừng quýnh, rón rén bò theo mép mái ngói tiến lại gần. Chỉ còn cách một sải tay nữa thôi.",
        "Bỗng nhiên, cánh cửa sổ gỗ khẽ mở ra từ bên trong. Một cô bé chừng mười tuổi mặc bộ đồ ngủ in hình những đám mây nhỏ thò đầu ra ngoài, đôi mắt tròn xoe nhìn thẳng vào cậu bưu tá đang bám trên mái nhà.",
        "— Anh… anh là ai thế? Sao lại có chiếc xe đạp phát sáng kia? — Cô bé thì thầm, không hề tỏ vẻ sợ hãi mà chỉ đầy tò mò."
      ],
      [
        "Tí đứng hình mất ba giây, mặt nóng bừng dưới chiếc mũ nồi xanh. Nguyên tắc số hai của Bưu cục Trăng Khuyết là không bao giờ được để người trần nhìn thấy mình khi đang làm nhiệm vụ. Nhưng giờ thì muộn mất rồi.",
        "— Suỵt! Nói nhỏ thôi kẻo bố mẹ em thức dậy! — Tí vội đặt ngón tay lên môi. — Anh là Tí, người đưa thư của Bưu điện Mặt Trăng. Lá thư trên bậu cửa sổ kia… anh vô tình làm rơi.",
        "Cô bé cúi xuống nhìn phong bì màu trắng bạc, rồi bất ngờ reo khẽ:"
      ],
      [
        "— Ủa, đây là thư của em mà! Em mới gấp máy bay giấy thả ra ngoài cửa sổ hồi tối để gửi cho ông ngoại trên trời! Sao nó lại biến thành phong bì đẹp thế này?",
        "Tí chớp mắt ngạc nhiên. Cậu chưa từng gặp trực tiếp người viết thư bao giờ. Ở trên mặt trăng, mọi bức thư chỉ hiện lên trong hòm nhận mỗi khi có ai đó dưới trần gian gửi đi một nỗi nhớ thật lòng.",
        "— Em tên là Mây. — Cô bé cẩn thận nhấc lá thư lên, trao lại cho Tí. — Anh Tí ơi, ông ngoại em mới lên trời tuần trước, không biết ông đã tìm được đường tới Ngôi Sao Hôm chưa. Trong thư em có vẽ thêm bản đồ mấy quán phở ngon nữa, sợ trên đó ông nhớ nhà."
      ],
      [
        "Lòng Tí chợt ấm ran lên một cảm giác thật lạ. Cậu đón lấy lá thư bằng cả hai tay, cẩn thận cất vào ngăn trong cùng của chiếc túi da rồi cài khuy thật chặt.",
        "— Anh hứa sẽ giao tận tay ông em trước khi trời sáng. — Tí mỉm cười, rút từ túi áo ra một chiếc tem hình trăng khuyết lấp lánh tặng Mây. — Lần sau muốn gửi gì, em chỉ cần dán chiếc tem này lên giấy rồi đặt ra bậu cửa sổ nhé.",
        "Mây nâng niu chiếc tem nhỏ như báu vật, vẫy tay chào khi Tí quay lại chiếc xe đạp bay."
      ],
      [
        "Nhưng đúng lúc Tí vừa đạp xe nhấc bánh khỏi mái ngói, bầu trời phía đông bỗng chuyển sang màu tím xám kỳ lạ — dù mới chỉ hai giờ sáng. Những đám mây đen nặng trĩu ùn ùn kéo đến, che kín cả vầng trăng tròn lẫn Ngôi Sao Hôm.",
        "Chiếc la bàn ánh sáng gắn trên ghi-đông quay tít mù rồi tắt ngấm. Từ sâu trong lớp mây đen vang lên tiếng chuông đồng báo động dồn dập của Bưu cục Trăng Khuyết.",
        "— Nguy rồi! Cơn bão Nhật Thực Đêm đang ập tới! — Tí siết chặt tay lái, nhìn lá thư bạc trong túi đang rung lên khe khẽ. — Nếu không vượt qua bức tường mây này trong mười phút nữa, Ngôi Sao Hôm sẽ biến mất suốt cả một năm!"
      ]
    ]
  },

  "đội bóng hẻm 8": {
    collection: "Tủ sách Thể Thao Thiếu Niên",
    specs: "Khổ 14 × 20,5 cm · Bìa mềm cán vân vải",
    quote: "“Sân bóng của bọn con nít không cần cỏ xanh hay vạch vôi trắng — chỉ cần hai đôi dép làm khung thành và những người bạn không bỏ cuộc giữa chừng.”",
    blurb: "Bãi đất trống cuối hẻm 8 sắp bị rào lại làm bãi giữ xe tự phát. Để thuyết phục khu phố giữ lại khoảng sân chơi duy nhất cho trẻ con trong xóm, nhóm bảy đứa bạn quyết định lập đội bóng tham dự giải Cúp Phường mùa hè này.",
    chapterTitle: "Khung thành bằng hai đôi dép tổ ong",
    pages: [
      [
        "Bốn rưỡi chiều, nắng Sài Gòn bắt đầu dịu xuống trên mái tôn chắp vá của khu hẻm 8. Khoảng đất trống cuối hẻm — rộng chừng nửa sân bóng đá mi-ni, nền đất nện pha sỏi lạo xạo — lại rộn rã tiếng hò hét quen thuộc.",
        "Thằng Đen đặt hai đôi dép tổ ong màu trắng đã mòn gót cách nhau năm bước chân làm khung thành phía bức tường rêu, còn khung thành đối diện tận dụng luôn hai gốc cây trứng cá mọc song song. Quả bóng da số 4 đã tróc gần hết lớp sơn lục giác, lộ ra những đường chỉ khâu sờn trắng, nhưng hễ lăn trên sân là cả xóm lại sôi động hẳn lên.",
        "— Chuyền đây Tý ơi! Cánh phải trống trơn kìa! — Nam vừa chạy vừa vẫy tay rát cả họng, chiếc áo thun đồng phục thể dục thấm đẫm mồ hôi dính bết vào lưng."
      ],
      [
        "Tý — cậu nhóc nhỏ con nhất hẻm nhưng có cái chân trái lắt léo như dính keo — khẽ ngoặt bóng qua hai pha xoạc chân của thằng Mập, rồi tung cú vẩy má ngoài cực ngọt. Quả bóng lăn sệt qua đám cỏ gà, vừa tầm chân Nam băng xuống.",
        "Bốp! Cú sút căng như kẻ chỉ găm thẳng vào khoảng giữa hai gốc cây trứng cá. Bọn nhóc đội áo cởi trần nhảy cẫng lên ăn mừng, làm mấy con chim sẻ đang đậu trên dây điện giật mình bay tán loạn.",
        "— Vào rồi! Tỉ số bốn đều nhé, bàn cuối ăn chè đậu xanh! — Nam cười khoe hàm răng khểnh, đập tay bốp một cái với Tý."
      ],
      [
        "Niềm vui chưa kịp tắt thì tiếng còi xe máy inh ỏi vang lên ngay đầu bãi đất. Một chiếc xe ba gác chở đầy cọc sắt và cuộn lưới B40 từ từ lùi vào sát gốc cây trứng cá. Bước xuống từ chiếc xe tay ga đi kèm là chú Ba — chủ bãi giữ xe ngoài mặt tiền đường lớn — tay cầm cuộn thước dây màu vàng.",
        "— Mấy đứa nhỏ dẹp bóng vào trong đi cho mấy chú đo đạc! — Chú Ba xua tay, giọng oang oang. — Tuần sau khu đất này rào lại làm bãi đậu xe tải nhỏ rồi, hết đá bóng đá banh gì nữa nghe chưa!",
        "Cả sân bóng bỗng im bặt. Quả bóng da lăn chậm rãi rồi dừng lại bên chân Tý. Thằng Mập ngơ ngác nhìn hai đôi dép tổ ong của mình, giọng mếu máo:"
      ],
      [
        "— Ủa chú ơi, đất này là đất công của khu phố mà! Tụi con đá ở đây từ hồi học lớp một tới giờ…",
        "— Đất công bỏ trống thì phường cho thuê tạm đỡ phí, chứ để tụi bay chiều nào cũng đá bể chậu kiểng nhà người ta à? — Chú Ba kéo dây thước đo dài từ bức tường rêu ra tới mép mương, chẳng buồn nhìn mấy gương mặt đang xịu xuống.",
        "Đúng lúc ấy, bác Tư tổ trưởng dân phố đi xe đạp ghé qua. Thấy đám nhỏ đứng thẫn thờ quanh bãi đất, bác dừng xe, rút khăn lau mồ hôi rồi giải thích bằng giọng ôn tồn hơn:"
      ],
      [
        "— Tụi con bình tĩnh nghe bác nói. Khu đất này đúng là chưa có quyết định xây dựng chính thức. Chú Ba mới làm đơn xin thuê tạm thôi, cuối tháng họp dân phố mới bỏ phiếu thông qua.",
        "— Vậy là tụi con vẫn còn cơ hội giữ sân phải không bác Tư? — Nam bước lên, đôi mắt sáng rực hy vọng.",
        "— Khó lắm con ơi. Người lớn trong hẻm giờ ai cũng cần chỗ gửi xe, còn tụi con đá bóng tự phát, nhiều nhà cứ phàn nàn ồn ào. Trừ khi… — Bác Tư ngừng lại, gõ nhẹ tay lên ghi-đông xe đạp. — Trừ khi tụi con chứng minh được sân bóng này làm nên chuyện gì đó cho cả khu phố tự hào."
      ],
      [
        "— Làm nên chuyện gì hả bác? — Tý hỏi ngay.",
        "Bác Tư chỉ tay về phía bảng tin khu phố đầu hẻm, nơi vừa dán một tấm áp phích màu xanh đỏ nổi bật: “Giải Bóng Đá Thiếu Niên Cúp Phường Mùa Hè — Hạn chót đăng ký: Thứ Sáu tuần này.”",
        "— Bao nhiêu năm nay hẻm 8 mình chưa từng có đội nào qua nổi vòng bảng. Nếu tụi con lập đội đi đá đàng hoàng, vào được tới chung kết, bác hứa sẽ đứng ra vận động bà con giữ lại sân bóng này, thậm chí xin kinh phí tráng xi măng luôn!"
      ],
      [
        "Bảy đứa nhỏ nhìn nhau. Trong đầu mỗi đứa, hình ảnh bãi đất trống bị quây kín bởi hàng rào lưới sắt và mùi dầu nhớt xe tải hiện lên đáng sợ hơn bất cứ đối thủ nào.",
        "— Chơi luôn! — Nam giơ nắm đấm lên giữa vòng tròn. — Hẻm 8 mình có bảy đứa, vừa đủ một đội năm người với hai dự bị. Tý đá tiền vệ, Mập chụp gôn, Đen đá hậu vệ quét, còn tôi đá tiền đạo!",
        "— Nhưng mà… tụi mình làm gì có giày đinh, cũng làm gì có áo đấu đồng phục? — Bé Linh — cô bạn gái duy nhất trong nhóm, chuyên đá cánh trái cực nhanh — lo lắng hỏi."
      ],
      [
        "— Không có giày đinh thì mang giày ba-ta vải trắng, mười lăm nghìn một đôi ngoài chợ! — Tý vỗ ngực cái bốp. — Còn áo đấu hả? Về lấy áo trắng cũ rồi nhờ anh Hùng tiệm cắt tóc vẽ số sau lưng bằng bút lông dầu! Quan trọng là chân mình có chạy nhanh hơn bóng không thôi!",
        "Bác Tư bật cười sảng khoái trước khí thế hừng hực của lũ nhỏ. Bác lấy trong túi áo ra một tờ đơn đăng ký thi đấu đưa cho Nam.",
        "— Nói được làm được nghe mấy cầu thủ nhí. Sáu giờ sáng mai ra sân tập thể lực, bác mang còi ra bấm giờ cho!"
      ],
      [
        "Sáng thứ bảy, lễ bốc thăm chia bảng diễn ra tại nhà văn hóa phường. Đội bóng hẻm 8 trong bộ áo thun trắng viết số bằng bút lông hơi lem mực đứng lọt thỏm giữa những đội bóng mặc đồng phục in nhiệt bóng loáng của các trường tư thục và khu đô thị mới.",
        "Khi người dẫn chương trình mở lá thăm đầu tiên của bảng A, cả hội trường ồ lên. Đối thủ trận ra quân ngay chiều mai của đội hẻm 8 chính là đội Đương Kim Vô Địch Khu Phố 3 — đội bóng toàn các cầu thủ cao hơn bọn Nam cả một cái đầu, từng thắng trận chung kết năm ngoái với tỉ số 7-0.",
        "Đội trưởng bên kia ngoái sang nhìn đôi giày vải sờn mũi của Nam, nhếch mép cười khẩy: “Ủa, năm nay ban tổ chức cho cả đội đá dép tổ ong đi thi nữa hả?”"
      ]
    ]
  },

  "chiếc khóa đồng": {
    collection: "Tủ sách Trinh Thám Cổ Điển",
    specs: "Khổ 14,5 × 20,5 cm · Bìa ép kim ánh đồng",
    quote: "“Người ta làm ra ổ khóa để giấu kín một bí mật; nhưng nếu một chiếc khóa không có lỗ tra chìa, thì thứ cần mở lại nằm ngay bên trong nó.”",
    blurb: "Trong buổi kiểm kê kho hiện vật tầng hầm Bảo tàng Lịch sử, trợ lý phục chế Quang tìm thấy một chiếc khóa đồng thời Nguyễn nặng bất thường, hoàn toàn không có khe tra chìa — kèm theo tờ biên bản ghi chép bị xé mất nửa trang của vị giám đốc đã nghỉ hưu mười năm trước.",
    chapterTitle: "Hiện vật mang mã số 04-K",
    pages: [
      [
        "Kho lưu trữ số 3 nằm sâu dưới tầng hầm Bảo tàng Lịch sử lúc nào cũng giữ nhiệt độ chuẩn mười chín độ C và độ ẩm năm mươi phần trăm. Ánh đèn LED trắng lạnh chiếu thẳng xuống chiếc bàn thép không gỉ, nơi Quang đang đeo đôi găng tay vải cotton trắng, thận trọng nhấc từng món đồ ra khỏi thùng gỗ lót xốp.",
        "Công việc kiểm kê định kỳ vốn tẻ nhạt và đòi hỏi sự kiên nhẫn tuyệt đối: đo kích thước, chụp ảnh đối chiếu, kiểm tra vết ăn mòn rồi nhập mã vào hệ thống. Nhưng khi chạm tay vào bọc vải nhung nâu nằm tận đáy thùng gỗ số 14, Quang khựng lại.",
        "Bên trong là một chiếc khóa đồng cổ hình con rùa dài chừng một gang tay, lớp gỉ xanh bám mịn như nhung. Điều kỳ lạ không nằm ở hoa văn chạm khắc tinh xảo trên mai rùa, mà ở chỗ Quang xoay đi xoay lại cả sáu mặt vẫn không tìm thấy lỗ tra chìa khóa đâu cả."
      ],
      [
        "Quang đặt chiếc khóa lên cân điện tử. Con số nhảy lên 1,42 ki-lô-gam — nặng gần gấp đôi một chiếc khóa đồng rỗng ruột cùng kích thước. Cậu đưa chiếc khóa lại gần tai rồi lắc nhẹ. Một tiếng “cạch” trầm đục vang lên từ bên trong, như có một viên bi hoặc một ống kim loại nhỏ vừa trượt qua rãnh.",
        "— Cậu Quang chưa về à? Sắp sáu giờ tối rồi đấy! — Giọng chị Hạnh trưởng phòng kiểm kê vọng từ cửa kho. — Mấy món trong thùng 14 toàn đồ lưu kho từ năm 1995, mai làm tiếp cũng được.",
        "— Chị Hạnh ơi, chị xem hộ em món này với. — Quang giơ chiếc khóa đồng lên dưới ánh đèn kính lúp. — Trong danh mục thùng 14 chỉ ghi 12 hiện vật, nhưng đây là món thứ 13. Không có số đăng ký, chỉ có mảnh thẻ giấy cũ buộc ở quai ghi mã 04-K."
      ],
      [
        "Chị Hạnh bước tới, nheo mắt nhìn chiếc thẻ giấy ố vàng. Gương mặt vốn điềm tĩnh của chị thoáng hiện vẻ ngạc nhiên:",
        "— Mã có chữ K ở cuối là ký hiệu riêng của cụ Toàn — nguyên giám đốc bảo tàng hồi những năm chín mươi. Những hiện vật cụ đánh dấu K đều là đồ chưa xác định được nguồn gốc hoặc đang trong diện nghiên cứu mật. Lạ thật, sao nó lại nằm lẫn trong thùng đồ đồng gia dụng này?",
        "— Cụ Toàn giờ còn ở Hà Nội không chị? — Quang hỏi, tay vẫn không rời chiếc kính lúp."
      ],
      [
        "— Cụ mất cách đây ba năm rồi em ạ. Nhưng sổ ghi chép của cụ vẫn còn lưu trong tủ hồ sơ phòng tư liệu tầng hai đấy. — Chị Hạnh nhìn đồng hồ đeo tay. — Thôi cất vào tủ kính niêm phong đi, mai chị ký giấy cho em lên phòng tư liệu tra cứu.",
        "Nhưng tính tò mò của một người làm nghề phục chế cổ vật không cho phép Quang đợi đến sáng mai. Khi tiếng giày cao gót của chị Hạnh khuất hẳn sau cánh cửa thép, cậu tranh thủ soi chiếc khóa đồng dưới đèn cực tím chuyên dụng kiểm tra vết hàn.",
        "Dưới thứ ánh sáng tím lạnh lẽo, những đường vân trên mai con rùa đồng bỗng hiện lên chín ký tự chữ Hán khắc cực mảnh, mà mắt thường dưới ánh sáng trắng hoàn toàn không thể thấy."
      ],
      [
        "Quang vội lấy sổ tay chép lại từng nét. Cậu không giỏi cổ văn, nhưng vẫn nhận ra ba chữ đầu tiên: “Thất tinh chuyển” — Bảy ngôi sao xoay chuyển. Cậu thử đặt ngón tay cái lên từng ô lục giác trên mai rùa và ấn nhẹ.",
        "Ô thứ nhất không nhúc nhích. Ô thứ hai cũng cứng ngắc. Nhưng khi cậu ấn đồng thời ô thứ ba và ô thứ bảy, một tiếng “tách” giòn tan vang lên. Đầu con rùa đồng khẽ thụt vào trong hai mi-li-mét, để lộ một khe hẹp mảnh như lưỡi dao lam dọc theo viền bụng.",
        "Không phải khóa không có ổ — mà nó là một chiếc khóa cơ học mở bằng mật mã tổ hợp!"
      ],
      [
        "Sáng hôm sau, vừa đúng tám giờ, Quang đã có mặt tại phòng tư liệu tầng hai. Mùi giấy hồ sơ cũ kỹ bao phủ căn phòng yên tĩnh. Mất gần hai tiếng lục tìm trong ngăn tủ gỗ đánh dấu giai đoạn 1992–1996, cậu mới rút ra được một tập bìa cứng màu xanh đen ghi tay: “Hồ sơ hiện vật đặc biệt — Ký hiệu K”.",
        "Quang hồi hộp lật tới trang 04-K. Thế nhưng nửa dưới của trang giấy đã bị ai đó xé phăng bằng một đường thẳng sắc gọn. Phần còn lại chỉ vỏn vẹn bốn dòng chữ viết bằng bút máy mực đen đã ngả nâu:",
        "“04-K: Khóa rùa đồng, thu giữ từ vụ vận chuyển cổ vật trái phép năm 1994 tại bến phà cũ. Bên trong có chứa vật chứng liên quan đến bộ ấn đồng bị thất lạc. Đã đổi vị trí cất giấu vì phát hiện có người trong bảo tàng…”"
      ],
      [
        "Câu văn bị cắt ngang đúng ở chỗ quan trọng nhất. Quang lật sang trang sau, hy vọng nét bút còn hằn dấu lên tờ giấy kế tiếp. Cậu lấy cây bút chì 2B đặt nghiêng, tô nhẹ từng đường mịn lên mặt giấy trắng.",
        "Từ từ, những nét chữ hằn mờ hiện ra từng chút một: “Không được giao cho phòng trưng bày. Thứ tự mở nằm trên bức phù điêu gỗ ở gian số 2.”",
        "Tim Quang đập rộn lên. Gian trưng bày số 2 nằm ngay tầng một, hiện đang đóng cửa cải tạo hệ thống chiếu sáng suốt tuần này. Cậu gấp vội tập hồ sơ, bước nhanh xuống cầu thang đá."
      ],
      [
        "Gian số 2 tối mờ, các tủ kính đều phủ vải trắng chống bụi. Ánh sáng duy nhất lọt vào qua ô cửa kính cao sát trần. Quang bước tới trước bức phù điêu gỗ lim khắc hình rùa đội hạc — hiện vật tiêu biểu đặt ở chính giữa gian phòng.",
        "Đúng như lời ghi chú hằn trên giấy, bảy ngôi sao chòm Bắc Đẩu khắc trên nền mây của bức phù điêu được đánh dấu thứ tự bằng những chấm sơn son nhỏ xíu. Quang nhanh chóng ghi nhớ dãy số: 4 – 1 – 7 – 2 – 5 – 3 – 6.",
        "Đúng lúc cậu quay người định trở về kho hầm số 3 thì tiếng khóa cửa gian trưng bày bỗng vang lên lách cách. Cánh cửa gỗ nặng nề khép sập lại từ bên ngoài."
      ],
      [
        "Quang lao tới xoay nắm cửa nhưng nó đã bị khóa trái. Điện trong phòng cũng không bật được. Cậu rút điện thoại ra thì thấy cột sóng trống trơn giữa bức tường bê tông dày.",
        "Một tiếng động khẽ vang lên từ phía sau dãy tủ kính phủ vải trắng. Không phải tiếng chuột chạy — mà là tiếng bước chân rất nhẹ của một ai đó cũng đang ở ngay trong gian phòng tối này.",
        "Từ bóng tối phía góc phòng, một giọng nói quen thuộc đến rợn người vang lên trầm thấp: “Cậu Quang tìm ra thứ tự bảy ngôi sao nhanh hơn tôi tưởng đấy. Giờ thì đưa chiếc khóa 04-K đây — trước khi tôi phải tự lấy.”"
      ]
    ]
  },

  "đảo san hô đỏ": {
    collection: "Tủ sách Phiêu Lưu Hàng Hải",
    specs: "Khổ 14 × 20,5 cm · Kèm hải đồ gấp bốn",
    quote: "“Cơn bão lấy đi những đường bờ quen thuộc, nhưng cũng trả lại từ đáy biển những hòn đảo chưa từng có tên trên hải đồ.”",
    blurb: "Sau cơn bão lớn nhất trong ba mươi năm quét qua vùng biển miền Trung, Hải — anh chàng thủy thủ trẻ tập sự vẽ hải đồ — theo tàu khảo sát tiếp cận một hòn đảo mới trồi lên từ rạn san hô đỏ, nơi la bàn tàu bỗng quay ngược về phương nam.",
    chapterTitle: "Vùng biển không có trên hải đồ",
    pages: [
      [
        "Mặt biển sau bão yên ả đến kỳ lạ, phẳng lặng như một tấm lụa xanh sẫm trải dài tận chân trời. Trên boong trước con tàu khảo sát Hải Âu 02, Hải tì hai tay lên lan can sắt còn đọng muối trắng, nheo mắt nhìn màn sương mỏng đang tan dần dưới ánh nắng ban mai.",
        "Trong chiếc ống da đeo bên hông cậu là ba cuộn hải đồ mới nhất của Cục Hàng hải, đánh dấu chi tiết từng bãi cạn và rạn đá ngầm trong bán kính năm mươi hải lý. Thế nhưng, ngay trước mũi tàu lúc này, cách chừng nửa cây số, một dải đất hình trăng khuyết màu đỏ sẫm đang sừng sững nhô lên khỏi mặt nước — nơi mà trên bản đồ chỉ là một khoảng xanh trống trơn sâu mười tám mét.",
        "— Thuyền trưởng ơi, độ sâu sonar nhảy từ mười lăm mét lên còn bốn mét rưỡi rồi! — Tiếng anh Bình trực máy đo vọng ra từ buồng lái, giọng căng thẳng."
      ],
      [
        "Tiếng máy tàu lập tức giảm tốc, chuyển sang tiếng rì rầm đều đặn. Thuyền trưởng Tùng bước ra khỏi buồng lái, chiếc áo sơ mi bạc màu phất phơ trong gió biển. Ông đưa ống nhòm lên quan sát dải đá màu đỏ thẫm phía trước rồi khẽ huýt sáo.",
        "— Là rạn san hô đỏ cổ đại bị địa chấn đẩy trồi lên sau bão! Hải ơi, lấy túi dụng cụ trắc địa đi. Cậu sắp được vẽ tấm hải đồ đầu tiên trong đời rồi đấy!",
        "Hải mừng quýnh, vội vàng khoác chiếc túi vải chống nước chứa la bàn cầm tay, sổ vẽ giấy nến và máy đo khoảng cách. Hai mươi phút sau, chiếc xuồng máy nhỏ chở cậu cùng anh Bình và bác sĩ địa chất Lâm đã lướt nhẹ qua làn nước trong vắt, nơi hàng nghìn nhánh san hô đỏ rực uốn lượn ngay dưới đáy xuồng."
      ],
      [
        "Khi mũi xuồng chạm vào bãi cát pha vụn san hô hồng nhạt, Hải nhảy xuống trước kéo dây neo. Tiếng cát sỏi lạo xạo dưới đế ủng cao su nghe thật lạ tai. Không khí trên đảo nồng nàn mùi tảo biển tươi, mùi nắng sớm và một thứ hương khoáng chất hăng hắc như đá mới nứt.",
        "Hải mở sổ vẽ, định xác định hướng Bắc bằng chiếc la bàn đồng treo trước ngực để lấy mốc tọa độ đầu tiên. Nhưng cậu vừa mở nắp kính thì sững sờ: chiếc kim từ màu đỏ quay hai vòng lảo đảo rồi chỉ thẳng về phía đỉnh đồi san hô ở chính giữa đảo — ngược hoàn toàn với vị trí mặt trời mọc.",
        "— Anh Bình ơi, la bàn em bị hỏng rồi hay sao ấy! — Hải giơ chiếc la bàn lên. — Của anh có bị lệch không?"
      ],
      [
        "Bác sĩ Lâm bước lại gần, rút chiếc la bàn chuyên dụng của mình ra đối chiếu. Cả hai chiếc kim đều chỉ chụm về một điểm duy nhất trên sống lưng hòn đảo.",
        "— Không phải hỏng đâu. — Ông Lâm nheo mắt, ánh nhìn lộ vẻ phấn khích của một nhà khoa học. — Có một khối kim loại cực lớn hoặc quặng từ tính nằm ngay dưới lớp san hô kia. Đi lên cao xem thử đi!"
      ],
      [
        "Ba người men theo triền đá san hô lởm chởm tiến vào trung tâm hòn đảo. Càng lên cao, những tảng san hô càng mang hình dáng kỳ dị — có những khối kết thành vòm cổng cao quá đầu người, bám đầy hàu biển và rong rêu đã bắt đầu khô dưới nắng.",
        "Vừa bước qua một gờ đá nhọn, Hải bỗng trượt chân. Cậu vội chống tay xuống vách đá thì chạm phải thứ gì đó lạnh ngắt và trơn nhẵn, hoàn toàn không giống bề mặt xù xì của san hô.",
        "— Khoan đã… đây là gỗ! Gỗ lim ngâm nước biển! — Hải gạt lớp rong khô bám dày trên mặt gỗ, để lộ những hàng đinh đồng lớn đóng thẳng tắp."
      ],
      [
        "Cả ba người lập tức xúm lại dọn bớt đám rong biển và cát ướt. Dưới ánh nắng gần trưa, sườn một con tàu buồm cổ khổng lồ dần hiện ra, nằm kẹt sâu giữa hai vách rạn san hô đỏ như thể đã ngủ yên dưới đáy biển suốt hàng trăm năm trước khi cơn bão nâng cả hòn đảo lên mặt nước.",
        "Trên mạn tàu bằng gỗ sẫm màu vẫn còn rõ nét phù điêu hình con chim hải âu dang cánh và một dòng chữ cổ khắc chìm đã mòn gần hết.",
        "— Trời ơi… — Bác sĩ Lâm thì thầm, giọng run lên vì kinh ngạc. — Theo cấu trúc mạn tàu và đinh đồng này, đây là thương thuyền thế kỷ mười bảy! Nếu giữ nguyên vẹn thế này, nó là phát hiện khảo cổ lớn nhất vùng biển này!"
      ],
      [
        "Hải nhanh chóng rút bút chì, phác thảo từng đường nét của vịnh nhỏ, mũi đá và vị trí xác tàu vào trang giấy nến. Anh Bình rút bộ đàm định gọi báo về tàu Hải Âu 02, nhưng từ chiếc loa nhỏ chỉ phát ra tiếng rè rè chói tai.",
        "— Mất sóng hoàn toàn rồi! Khối từ tính ở đây phá nhiễu cả bộ đàm lẫn định vị GPS! — Anh Bình lắc mạnh chiếc máy, mặt thoáng vẻ lo âu.",
        "— Không sao, từ đây nhìn ra vẫn thấy tàu Hải Âu 02 neo ngoài kia mà. — Hải ngước mắt chỉ về phía biển — nhưng câu nói của cậu bỗng nghẹn lại giữa chừng."
      ],
      [
        "Mặt nước phía bãi cát nơi họ vừa neo chiếc xuồng máy đang dâng lên nhanh bất thường. Không phải thủy triều bình thường, mà những bọt khí trắng xóa đang sôi sùng sục dọc theo chân rạn san hô, kèm theo một tiếng ầm ì trầm đục rung nhẹ dưới lòng bàn chân cả ba người.",
        "— Không ổn rồi! — Bác sĩ Lâm hét lên, túm chặt vai Hải. — Lớp đá núi lửa nâng hòn đảo này lên đang bắt đầu sụt lún trở lại! Chúng ta phải ra xuồng ngay lập tức!"
      ],
      [
        "Ba người vội vã chạy trượt xuống triền đá san hô. Nhưng khi chỉ còn cách bãi cát chừng năm mươi mét, một khe nứt rộng bất ngờ tách toác ngay dưới mạn con tàu cổ, nước biển ồ ạt tràn vào kêu gầm réo.",
        "Từ trong khoang tàu tối om vừa bị xé toạc, một chiếc rương đồng khắc đầy ký hiệu hải đồ cổ trượt theo dòng nước, lăn thẳng ra chặn ngay giữa lối đi xuống bãi cát.",
        "Hải đứng khựng lại giữa hai lựa chọn chỉ tính bằng giây: phía sau cậu, đỉnh đảo đang chìm dần xuống mặt nước; còn chiếc xuồng máy ngoài bãi cát đã bắt đầu bị sóng đánh trôi ra xa khỏi bờ!"
      ]
    ]
  },

  "khu vườn trên mây": {
    collection: "Tủ sách Kỳ Ảo Nhẹ Nhàng",
    specs: "Khổ 13,5 × 20 cm · Giấy kem mịn in minh họa màu nước",
    quote: "“Hạt giống ở mặt đất cần bùn đất để bén rễ; còn hạt giống trên mây chỉ nở hoa khi người trồng biết buông tay cho chúng bay theo gió.”",
    blurb: "Lên Đà Lạt phụ bà ngoại chăm sóc vườn ươm cũ trên đỉnh đồi cao nhất thành phố, Thảo Nhi tìm thấy một gói hạt giống có cánh mỏng như cánh chuồn chuồn — thứ hạt sẽ tự bay lơ lửng khỏi chậu mỗi khi sương mù kéo về.",
    chapterTitle: "Gói hạt giống trong nhà kính bỏ hoang",
    pages: [
      [
        "Sương mù Đà Lạt vào sáng sớm tháng mười hai dày đến mức đứng ở hiên nhà gỗ không nhìn thấy hàng rào hoa dã quỳ phía cuối sân. Thảo Nhi quấn thêm vòng khăn len màu mù tạt, xách chiếc bình tưới bằng tôn cũ bước men theo lối đá lát rêu dẫn lên khu nhà kính phía sau đồi.",
        "Vườn ươm của bà ngoại rộng gần hai sào đất, chia thành ba dãy nhà kính trồng cẩm tú cầu, hoa hồng cổ và đủ thứ cây thảo mộc thơm dịu. Nhưng dãy nhà kính nhỏ nằm tận góc cao nhất, sát rừng thông già, lại luôn đóng kín cửa suốt từ ngày cô còn bé.",
        "Sáng nay gió cao nguyên thổi mạnh lạ thường, đẩy hé cánh cửa gỗ sơn xanh đã bạc màu của căn nhà kính ấy. Từ khe cửa hẹp, một luồng sáng vàng nhạt ấm áp hắt ra giữa màn sương trắng, kèm theo mùi thơm ngọt như hương hoa bưởi quyện với mùi mưa đầu mùa."
      ],
      [
        "Thảo Nhi tò mò đặt bình tưới xuống, khẽ đẩy cửa bước vào. Bên trong không hề bụi bặm hay hoang phế như cô tưởng. Những giàn gỗ cao xếp ngay ngắn hàng chục chậu đất nung nhỏ, nhưng kỳ lạ là không có chậu nào chứa đất đen — tất cả chỉ đầy ắp những cụm bông trắng xốp, ẩm mát như mây vừa hái xuống từ bầu trời.",
        "Trên chiếc bàn làm việc giữa phòng đặt một chiếc hộp thiếc sơn hình những đám mây trôi. Thảo Nhi nhẹ nhàng mở nắp. Bên trong là mười hai hạt giống tròn màu ngọc lam, mỗi hạt đều mọc hai chiếc cánh mỏng trong suốt y hệt cánh chuồn chuồn.",
        "Ngay khi ánh sáng ban mai chạm vào, một hạt giống bỗng khẽ rung lên, đập hai chiếc cánh tí hon rồi bay vút lên không trung, lượn một vòng quanh chóp mũi Thảo Nhi."
      ],
      [
        "— Á! Khoan đã, đừng bay ra ngoài! — Thảo Nhi luống cuống đưa hai tay chụp nhẹ, nhưng hạt giống lách qua kẽ ngón tay cô cực kỳ lanh lẹ, đậu tít lên thanh xà gỗ sát mái kính.",
        "— Cháu đừng đuổi theo nó, càng đuổi nó càng sợ mà bay cao hơn đấy! — Giọng bà ngoại dịu dàng vang lên từ cửa nhà kính.",
        "Thảo Nhi quay lại, thấy bà đang đứng mỉm cười, trên tay cầm một chiếc khay đồng đựng đầy nước sương mai trong vắt. Bà không hề tỏ vẻ giận dữ khi thấy cô tự ý vào căn nhà kính cấm, mà chỉ khẽ vẫy tay."
      ],
      [
        "— Hạt mây chỉ chịu xuống khi ngửi thấy mùi nước sương đọng trên lá thông thôi. Cháu thử nhúng đầu ngón tay vào khay này rồi giơ ra xem.",
        "Thảo Nhi làm theo lời bà. Quả nhiên, chỉ vài giây sau, hạt giống màu ngọc lam từ trên xà gỗ khẽ chao cánh, hạ xuống đậu nhẹ bẫng trên đầu ngón tay ướt sương của cô, tỏa ra một hơi ấm dễ chịu như chú chim non mới nở.",
        "— Đây là hạt giống gì thế ngoại? Sao cháu chưa từng thấy ở vườn hoa nào khác? — Cô thì thầm, sợ thở mạnh sẽ làm nó giật mình."
      ],
      [
        "— Người ta gọi nó là Hoa Tầng Mây. — Bà ngoại nhẹ nhàng đặt khay nước xuống bàn gỗ. — Ngày xưa, cả thung lũng này có cả một khu vườn bay lơ lửng trên sườn đồi. Mỗi khi mùa khô tới, hoa nở sẽ nhả ra sương mát nuôi sống cả rừng thông. Nhưng dần dần người ta xây nhà cao, khói bụi nhiều lên, hạt mây chẳng còn nơi đậu nữa.",
        "Thảo Nhi nhìn vào chiếc hộp thiếc chỉ còn lại mười một hạt giống đang nằm im lìm. Lòng cô chợt dâng lên một niềm thương cảm khó tả.",
        "— Vậy ngoại giữ chúng ở đây bao nhiêu năm rồi ạ? Sao ngoại không gieo chúng ra ngoài?"
      ],
      [
        "— Đôi tay ngoại giờ yếu rồi, không trèo lên nổi đỉnh đồi Gió để đón mây sớm nữa. — Bà ngoại nắm lấy bàn tay Thảo Nhi, ánh mắt ánh lên niềm tin dịu dàng. — Hạt mây kén người trồng lắm. Nãy nó chịu đậu lên tay cháu, nghĩa là nó đã chọn người làm vườn mới rồi đấy.",
        "Từ sáng hôm ấy, Thảo Nhi bắt đầu bài học đầu tiên về cách chăm sóc những hạt giống biết bay. Cô học cách hứng sương sớm trước năm giờ sáng, học cách đan những chiếc tổ rêu mềm cho mầm non bám tạm, và khó nhất là học cách trò chuyện bằng tiếng huýt sáo nhỏ để giữ lũ hạt tinh nghịch không bay lạc vào rừng thông."
      ],
      [
        "Chỉ sau năm ngày, ba hạt giống đầu tiên đã nứt vỏ, tách ra đôi lá mầm trong suốt ánh lên màu xanh ngọc. Chúng không cắm rễ xuống chậu mà lơ lửng cách mặt bàn gỗ chừng một gang tay, khẽ đung đưa mỗi khi có gió lọt qua khe kính.",
        "Thảo Nhi say sưa ghi chép từng thay đổi nhỏ vào cuốn sổ làm vườn. Nhưng niềm vui chẳng kéo dài được lâu. Chiều thứ sáu, tiếng máy cưa gầm rú vang lên từ khu đất sát chân đồi phía dưới.",
        "Cô chạy vội ra hàng rào nhìn xuống. Một đoàn xe ủi đang san phẳng vạt thông non để mở đường cho dự án khu nghỉ dưỡng mới — và những cột khói bụi màu xám đang cuồn cuộn bốc lên, bay thẳng về phía nhà kính trên đỉnh đồi."
      ],
      [
        "Quay trở lại nhà kính, Thảo Nhi hoảng hốt thấy ba chồi mầm Hoa Tầng Mây đang từ từ hạ thấp xuống sát mặt bàn, đôi lá trong suốt chuyển sang màu xám đục vì ngạt khói bụi. Những hạt giống còn lại trong hộp thiếc run rẩy va vào nhau lách cách.",
        "— Không được, nếu ở lại đây qua đêm nay chúng sẽ héo mất! — Thảo Nhi vội vã xếp tất cả chậu rêu vào chiếc giỏ mây có nắp đậy hở.",
        "Cô nhớ lời bà ngoại từng kể: phía bên kia sườn đồi Gió có một hồ nước trong vắt giấu giữa lòng thung lũng, nơi sương mù quanh năm không bao giờ tan."
      ],
      [
        "Khi mặt trời vừa khuất sau rặng thông, Thảo Nhi khoác chiếc áo ấm, ôm chặt giỏ mây chứa mười hai hạt giống chạy ngược lên con đường mòn phủ đầy lá thông khô. Gió lạnh thổi rát mặt, còn phía sau lưng ánh đèn pha của công trường vẫn sáng rực.",
        "Đúng lúc cô vừa đặt chân lên đỉnh đồi Gió thì chiếc nắp giỏ mây bỗng bật tung. Cả mười hai hạt giống và ba chồi mầm đồng loạt bay vút lên bầu trời đêm, tỏa sáng rực rỡ như một đàn đom đóm khổng lồ — nhưng chúng không bay về phía hồ nước, mà lao thẳng vào tâm một đám mây giông đen kịt đang sà xuống sát đỉnh núi!"
      ]
    ]
  },

  "bản nhạc sân ga": {
    collection: "Tủ sách Văn Học Đời Thường",
    specs: "Khổ 13 × 20,5 cm · Giấy kem định lượng 80gsm",
    quote: "“Có những người chỉ đi ngang qua đời nhau trong thời gian chờ một chuyến tàu trễ — nhưng giai điệu họ để lại thì ngân vang suốt nhiều năm sau.”",
    blurb: "Trong phòng chờ nhỏ của ga Ninh Bình vào một tối mưa bão khiến mọi chuyến tàu Bắc Nam đều hoãn lại hai tiếng, tiếng đàn piano cũ đặt ở góc sảnh bỗng vang lên, kéo năm hành khách xa lạ lại gần nhau hơn bao giờ hết.",
    chapterTitle: "Chuyến tàu chậm hai giờ đồng hồ",
    pages: [
      [
        "Bảng điện tử treo trên cao ở phòng chờ ga Ninh Bình nhấp nháy dòng chữ đỏ quen thuộc mà chẳng hành khách nào muốn thấy: “Tàu SE4 đi Hà Nội — Dự kiến chậm 120 phút do mưa lớn.” Tiếng thở dài đồng loạt vang lên khắp mấy dãy ghế inox lạnh ngắt.",
        "Ngoài mái hiên nhà ga, mưa cuối thu trút xuống rào rào, tạt trắng cả khoảng sân vắng. Mùi ẩm ướt từ những chiếc áo mưa ướt sũng hòa với mùi mì tôm nóng từ quầy tạp hóa góc sảnh tạo nên thứ không khí đặc trưng của những đêm chờ tàu.",
        "Khánh kéo khóa chiếc áo khoác gió, ôm chặt hộp đàn vĩ cầm đặt ngang đùi. Cậu vừa kết thúc buổi thi tuyển vào dàn nhạc giao hưởng ở Huế — một buổi thi mà cậu biết chắc mình đã chơi chệch nhịp ngay ở đoạn cao trào quan trọng nhất."
      ],
      [
        "Cách cậu hai hàng ghế là một chị gái mặc áo sơ mi trắng nhàu nhĩ đang vừa dỗ đứa con nhỏ quấy khóc vừa lo lắng nhìn đồng hồ; góc bên kia là một bác lớn tuổi ôm khư khư giỏ quà quê bọc báo; còn sát bức tường sơn vàng nhạt là một chiếc đàn piano cơ cũ kỹ phủ tấm khăn ren đã ngả màu — món quà mà một hội cựu học sinh tặng nhà ga từ vài năm trước.",
        "Phòng chờ nặng nề và ngột ngạt. Đứa bé bắt đầu khóc ré lên vì mệt và đói, khiến người mẹ trẻ bối rối đến đỏ cả vành mắt. Vài hành khách khó tính khẽ chau mày, kéo mũ áo che mặt.",
        "Đúng lúc ấy, một cô gái mặc chiếc áo len màu nâu hạt dẻ đứng dậy khỏi dãy ghế cuối, thong thả bước tới bên chiếc piano cũ. Cô nhẹ nhàng gấp tấm khăn ren đặt sang một bên, mở nắp phím đàn."
      ],
      [
        "Một hợp âm Đô trưởng trầm ấm bất ngờ vang lên, hơi lạc tông nhẹ ở nốt Mi cao nhưng vẫn đủ trong trẻo để cắt ngang tiếng mưa gõ lộp bộp trên mái tôn. Đứa bé đang khóc bỗng nín bặt, đôi mắt tròn xoe còn đọng nước ngước về phía phát ra âm thanh.",
        "Ngón tay cô gái lướt chậm rãi trên những phím đàn ngà ố vàng. Không phải bản nhạc cổ điển cầu kỳ nào cả, mà là giai điệu dịu dàng của một bài hát ru cũ, được cô biến tấu nhẹ nhàng như tiếng nước chảy qua ghềnh đá.",
        "Cả phòng chờ như chùng xuống. Người mẹ trẻ khẽ đung đưa con theo nhịp đàn, gương mặt căng thẳng dần giãn ra. Bác nông dân ôm giỏ quà cũng mỉm cười, gật gù khe khẽ."
      ],
      [
        "Khánh ngồi lặng nhìn bàn tay linh hoạt của cô gái. Bản nhạc cô chơi rất giản dị, thậm chí có hai chỗ cô cố tình bỏ qua nốt khó để giữ trọn cảm xúc êm ái. Bỗng nhiên, cậu thấy sự ám ảnh về nốt nhạc đánh trượt trong phòng thi chiều nay nhẹ bẫng đi một nửa.",
        "Khi giai điệu chuyển sang đoạn điệp khúc lắng sâu, đôi tay Khánh gần như tự động mở khóa hộp đàn vĩ cầm. Cậu nâng cây đàn đặt lên vai, khẽ chạm vĩ kéo một nốt dài trầm ấm hòa vào tiếng piano.",
        "Cô gái khẽ giật mình ngước lên, nhưng đôi tay không hề dừng lại. Bắt gặp ánh mắt của Khánh, cô mỉm cười rạng rỡ, lập tức đệm nhịp chậm lại một chút để nhường khoảng không cho tiếng vĩ cầm bay lên."
      ],
      [
        "Âm thanh mượt mà của vĩ cầm quyện với tiếng piano mộc mạc lấp đầy cả sảnh ga nhỏ. Tiếng mưa ngoài kia không còn nghe sốt ruột nữa, mà trở thành lớp nền rì rào như tiếng bộ gõ tự nhiên của bầu trời đêm.",
        "Vài hành khách bỏ điện thoại xuống, ngả lưng vào ghế nhắm mắt lắng nghe. Chị bán nước góc sảnh lặng lẽ bưng hai cốc trà gừng nóng đặt lên nóc đàn piano, không nói lời nào mà chỉ cười hiền hậu.",
        "Khi nốt nhạc cuối cùng tan dần vào khoảng không, một tràng pháo tay ấm áp vang lên khắp phòng chờ. Đứa bé lúc nãy đã ngủ say trên vai mẹ từ lúc nào."
      ],
      [
        "— Tiếng đàn của cậu ấm quá! — Cô gái xoay người trên chiếc ghế gỗ nhỏ, đưa một cốc trà gừng cho Khánh. — Tớ là Linh. Cậu cũng đi chuyến SE4 ra Hà Nội à?",
        "— Ừ, mình là Khánh. — Cậu đón lấy cốc trà, hơi ấm lan tỏa khắp những đầu ngón tay vốn đang lạnh cóng. — Cảm ơn cậu nhé. Nãy giờ mình cứ nghĩ sẽ không muốn chạm vào cây đàn này thêm một lần nào nữa.",
        "Linh nghiêng đầu nhìn cậu, ánh mắt sâu lắng hơn vẻ tươi tắn bên ngoài:"
      ],
      [
        "— Thi trượt hay là chia tay người yêu thế? Ở sân ga này, mười người ôm đàn buồn thì chín người rơi vào một trong hai lý do ấy.",
        "Khánh bật cười thành tiếng — lần cười đầu tiên của cậu sau hai ngày dài căng thẳng. Cậu kể cho Linh nghe về buổi thi ở Huế, về áp lực phải nối nghiệp gia đình. Linh chăm chú lắng nghe, thỉnh thoảng nhấp một ngụm trà gừng rồi khẽ nói:",
        "— Tớ thì đang trên đường đi tiễn chính mình. Sáng mai tớ lên máy bay đi tu nghiệp ba năm, từ bỏ luôn chuyện học nhạc để theo ngành quản trị. Nãy nhìn thấy cây đàn cũ này, tớ chỉ muốn chơi thêm một bản cuối cùng trước khi cất nó vào ngăn kéo ký ức."
      ],
      [
        "Khánh sững người. Câu chuyện của cô gái xa lạ lại giống hệt nỗi băn khoăn mà cậu đang mang trong lòng. Ngoài đường ray, tiếng loa phát thanh vang lên thông báo tàu SE4 chuẩn bị vào ga số 1 trong mười phút nữa.",
        "Mọi người bắt đầu lục đục thu dọn hành lý. Linh cẩn thận đậy nắp phím đàn, phủ lại tấm khăn ren cũ. Đúng lúc cô cúi xuống nhặt chiếc ba lô, một tờ bản nhạc viết tay gấp tư rơi ra khỏi ngăn phụ, trượt tới ngay dưới mũi giày Khánh.",
        "Khánh cúi xuống nhặt lên. Trên đầu trang giấy ghi tiêu đề: “Bản nhạc sân ga số 3” — tác giả là tên của Linh, với những dòng nốt nhạc viết chi chít lời chú thích đầy tâm huyết."
      ],
      [
        "— Này, cậu chưa chơi hết bản này mà! — Khánh ngẩng lên định đưa lại tờ giấy.",
        "Nhưng dòng hành khách ùa ra cửa soát vé bất ngờ chen ngang giữa hai người. Tiếng còi tàu hú dài vang dội, ánh đèn pha trắng lóa quét qua khung cửa kính ướt mưa.",
        "Khi Khánh lách được ra tới sân ga, bóng áo len nâu của Linh đã bước lên toa tàu cuối cùng, còn trên tay cậu vẫn nắm chặt tờ bản nhạc viết dở — với dòng số điện thoại ghi vội bằng bút chì ở góc cuối trang đã bị nước mưa làm nhòe mất đúng hai chữ số cuối."
      ]
    ]
  },

  "dấu chân trên cát": {
    collection: "Tủ sách Phiêu Lưu & Bí Ẩn",
    specs: "Khổ 14,5 × 20,5 cm · Giấy kem dày chống lóa",
    quote: "“Thủy triều xóa sạch mọi dấu vết của ngày hôm qua — trừ những bước chân dẫn về một bí mật không chịu ngủ yên dưới lòng biển.”",
    blurb: "Trong chuyến thực địa ven bờ biển hoang sơ ở Bình Thuận, nhóm nghiên cứu sinh trẻ tình cờ phát hiện một hàng dấu chân trần khổng lồ chạy từ mép sóng thẳng vào động đá vôi, nơi không một tàu thuyền nào có thể cập bến.",
    chapterTitle: "Bãi cát lúc bình minh",
    pages: [
      [
        "Năm giờ mười lăm phút sáng, dải cát trắng mịn ở vịnh Đá Nhảy còn lạnh ẩm hơi sương đêm. Hoàng kéo khóa áo khoác chống gió, bước ra khỏi lều bạt dã chiến để kiểm tra máy đo thủy triều đặt sát mép nước. Phía chân trời đông, một vệt hồng nhạt vừa tách mình khỏi mặt biển đen thẫm.",
        "Đêm qua thủy triều lên rất cao, đánh sát tận hàng dương liễu sau khu cắm trại. Theo lẽ thường, cả dải bãi biển dài hai cây số sáng nay phải phẳng lì không một vết xước. Thế nhưng khi luồng đèn pin đội đầu của Hoàng quét qua bãi cát ướt, cậu bất ngờ khựng lại.",
        "Chạy dọc từ mép sóng bọt trắng thẳng lên phía vách đá vôi dựng đứng là một hàng dấu chân trần in sâu xuống nền cát ướt — rõ nét như vừa mới có ai bước qua cách đây chưa đầy mười phút."
      ],
      [
        "Hoàng cúi thấp người xuống, đặt chiếc thước đo địa chất bằng nhôm bên cạnh dấu chân gần nhất. Mắt cậu mở lớn: chiều dài bàn chân lên tới ba mươi tám xăng-ti-mét, khoảng cách giữa mỗi sải bước gần hai mét, và điều kỳ lạ nhất là không hề có dấu chân quay trở lại biển.",
        "— Phong! Nga ơi! Ra đây xem cái này nhanh lên! — Hoàng gọi vọng về phía hai chiếc lều còn lại, giọng không giấu nổi vẻ kinh ngạc.",
        "Vài phút sau, Phong — chàng sinh viên chuyên ngành địa chất cao lớn — và Nga — cô bạn phụ trách ghi hình và phân tích mẫu sinh học — đã có mặt bên mép nước, tóc tai vẫn còn rối bù sau giấc ngủ chập chờn."
      ],
      [
        "— Cái gì thế này? Gấu biển hay ai bày trò dọa đoàn thực tập của mình đấy? — Phong nheo mắt, rút điện thoại chụp liên tiếp nhiều góc độ.",
        "— Quanh bán kính năm cây số này làm gì có dân cư, đường bộ cũng bị sạt lở từ tuần trước rồi. — Nga quỳ xuống sát mép cát, dùng nhíp y tế gắp một mẩu chất nhờn màu ánh bạc còn đọng lại trong vết lõm ngón chân. — Này, nhìn kỹ đi: dấu chân này có năm ngón, nhưng giữa các ngón có vết màng mờ. Và thứ cát bám quanh viền không phải cát ở bãi này!"
      ],
      [
        "Cả ba người đồng loạt ngẩng lên, lần theo hàng dấu chân dẫn thẳng tới chân vách đá vôi xám xịt phía cuối vịnh. Ở đó, bị che khuất một nửa bởi những bụi dứa dại mọc um tùm, là một khe hang hẹp tối om mà chiều hôm qua khi đi khảo sát họ đã hoàn toàn bỏ sót.",
        "— Thủy triều đang rút, còn bốn tiếng nữa nước mới lên lại. — Hoàng kiểm tra đồng hồ và pin đèn đội đầu. — Chúng ta có vào kiểm tra không? Nếu đây là một loài sinh vật biển chưa được ghi nhận, hoặc dấu tích của ai đó bị nạn trôi dạt vào…"
      ],
      [
        "— Đi chứ! Chuyến thực địa này chẳng phải để tìm những điều bất thường sao? — Phong vỗ mạnh vào chiếc ba lô dụng cụ, rút ra cuộn dây thừng leo núi và ba chiếc đèn pin dự phòng.",
        "Ba người thận trọng vạch bụi dứa dại, lách qua khe đá hẹp. Ngay khi bước vào bên trong, tiếng sóng biển ầm ầm phía ngoài lập tức dịu hẳn xuống, thay bằng tiếng nước nhỏ giọt đều đều từ trần hang thạch nhũ cao vút.",
        "Hàng dấu chân vẫn tiếp tục in rõ trên dải cát ẩm dọc theo con suối ngầm chảy sâu vào lòng núi."
      ],
      [
        "Đi sâu vào chừng hai trăm mét, khe hang bất ngờ mở rộng thành một vòm đá khổng lồ như lòng một nhà thờ cổ. Từ một lỗ hổng nhỏ trên đỉnh vòm, luồng nắng sớm đầu tiên xuyên thẳng xuống mặt hồ nước mặn trong vắt ở giữa hang, phản chiếu ánh sáng xanh ngọc lung linh khắp vách đá.",
        "Nga khẽ thốt lên một tiếng kinh ngạc. Ngay trên bờ đá phẳng sát mép hồ không phải là hang ổ của quái vật, mà là dấu tích của một khu trại cũ kỹ: một vòng đá xếp bếp lửa đã nguội từ lâu, vài mảnh lưới đánh cá mục nát và một chiếc ống nhòm bằng đồng phủ đầy muối kết tinh.",
        "— Khoan đã… — Hoàng chỉ đèn pin lên bức tường đá vôi bên trái. — Nhìn kia kìa!"
      ],
      [
        "Trên mặt đá phẳng, hàng chục hình vẽ khắc bằng đá nhọn hiện lên rõ mồn một: hình một con tàu lớn bị gãy cột buồm, hình những con sóng dữ và một sơ đồ lối đi ngoằn ngoèo xuyên qua hệ thống hang ngầm dưới biển. Bên dưới cùng là một dòng chữ tiếng Việt khắc sâu, nét chữ run rẩy nhưng kiên quyết:",
        "“Tàu Phương Đông — 1982. Còn bốn người sống sót. Đừng đi theo lối cửa biển khi trăng tròn.”",
        "— Nhưng nếu dấu tích này từ năm 1982… thì ai đã để lại hàng dấu chân mới tinh ngoài bãi cát sáng nay?! — Giọng Nga hạ xuống run rẩy."
      ],
      [
        "Không ai kịp trả lời. Mặt hồ nước mặn yên ả giữa hang bỗng gợn lên những vòng sóng tròn lớn dần, dù không hề có một cơn gió nào. Từ sâu dưới đáy hồ tối thẫm, một luồng sáng màu xanh lục nhàn nhạt từ từ dâng lên, chiếu rõ bóng một vật thể khổng lồ đang di chuyển chậm rãi về phía bờ đá nơi ba người đứng.",
        "Phong lập tức kéo Hoàng và Nga lùi sát vào vách thạch nhũ, tắt phụt đèn pin đội đầu. Cả hang động chìm vào sự im lặng đến nghẹt thở, chỉ còn tiếng nước vỗ nhẹ vào gờ đá."
      ],
      [
        "Mặt nước tách ra nhẹ nhàng. Nhưng thứ trồi lên không phải là sinh vật biển nào cả — mà là một người mặc bộ đồ lặn bằng đồng kiểu cũ đã rỉ xanh, đôi ủng chì nặng trịch in xuống nền cát ẩm đúng hình dạng dấu chân khổng lồ ngoài bãi biển.",
        "Người thợ lặn dừng lại cách họ chưa đầy năm bước chân, từ từ đưa hai tay lên tháo chiếc mũ lặn bằng đồng nặng nề. Khi mặt kính tròn vừa nhấc khỏi vai, ánh nắng từ đỉnh vòm hang rọi thẳng vào bên trong.",
        "Nga hít mạnh một hơi, suýt đánh rơi chiếc máy ảnh: bên trong bộ đồ lặn cổ xưa ấy hoàn toàn trống rỗng — chỉ có một chiếc hộp sắt nhỏ gắn đèn nhấp nháy đang phát ra đúng giọng nói của Hoàng vừa thu âm ngoài bãi cát mười lăm phút trước!"
      ]
    ]
  }
};

function normalizeTitle(title) {
  return String(title || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function getVariantLabel(selectedVariant) {
  if (!selectedVariant) return "Ấn bản bìa mềm tiêu chuẩn";
  return (
    selectedVariant.editionName ||
    selectedVariant.label ||
    selectedVariant.name ||
    selectedVariant.format ||
    "Ấn bản bìa mềm tiêu chuẩn"
  );
}

function buildSpreadsFromEntry(entry, book, selectedVariant) {
  const title = (book?.title || "Tác phẩm văn học").trim();
  const author = (book?.author || "Tác giả").trim();
  const category = (book?.category || "Tiểu thuyết").trim();
  const variantLabel = getVariantLabel(selectedVariant);
  const p = entry.pages;

  return [
    {
      pageNum: 1,
      left: {
        runningHeader: author,
        eyebrow: "BÌA LÓT",
        heading: title,
        quote: entry.quote,
        meta: [
          `Tác giả: ${author}`,
          `Thể loại: ${category}`,
          `Ấn bản: ${variantLabel}`,
          `${entry.collection} · ${entry.specs}`
        ],
        paragraphs: [entry.blurb],
        isTitlePage: true,
        dropCap: false
      },
      right: {
        runningHeader: title,
        eyebrow: "CHƯƠNG 1",
        heading: entry.chapterTitle,
        paragraphs: p[0],
        dropCap: true,
        isEnding: false
      }
    },
    {
      pageNum: 2,
      left: {
        runningHeader: title,
        eyebrow: "",
        heading: "",
        paragraphs: p[1],
        isTitlePage: false,
        dropCap: false
      },
      right: {
        runningHeader: entry.chapterTitle,
        eyebrow: "",
        heading: "",
        paragraphs: p[2],
        dropCap: false,
        isEnding: false
      }
    },
    {
      pageNum: 3,
      left: {
        runningHeader: title,
        eyebrow: "",
        heading: "",
        paragraphs: p[3],
        isTitlePage: false,
        dropCap: false
      },
      right: {
        runningHeader: entry.chapterTitle,
        eyebrow: "",
        heading: "",
        paragraphs: p[4],
        dropCap: false,
        isEnding: false
      }
    },
    {
      pageNum: 4,
      left: {
        runningHeader: title,
        eyebrow: "",
        heading: "",
        paragraphs: p[5],
        isTitlePage: false,
        dropCap: false
      },
      right: {
        runningHeader: entry.chapterTitle,
        eyebrow: "",
        heading: "",
        paragraphs: p[6],
        dropCap: false,
        isEnding: false
      }
    },
    {
      pageNum: 5,
      left: {
        runningHeader: title,
        eyebrow: "",
        heading: "",
        paragraphs: p[7],
        isTitlePage: false,
        dropCap: false
      },
      right: {
        runningHeader: entry.chapterTitle,
        eyebrow: "",
        heading: "",
        paragraphs: p[8],
        dropCap: false,
        isEnding: true
      }
    }
  ];
}

function buildFallbackEntry(book) {
  const title = (book?.title || "Tác phẩm mới").trim();
  const category = (book?.category || "Tiểu thuyết").trim();
  const description = (book?.description || "").trim();

  const blurb =
    description ||
    `Một khởi đầu bất ngờ trong "${title}" — nơi một chi tiết nhỏ bị bỏ quên giữa đời thường mở ra hành trình không thể quay đầu.`;

  return {
    collection: `Tủ sách ${category}`,
    specs: "Khổ 14 × 20,5 cm · Giấy kem chống lóa 80gsm",
    quote: `“Mọi câu chuyện đáng nhớ đều bắt đầu từ khoảnh khắc ta dừng lại giữa nhịp sống vội vã để lắng nghe một điều khác thường.”`,
    blurb,
    chapterTitle: "Khởi đầu vào buổi chiều muộn",
    pages: [
      [
        `Buổi chiều hôm ấy, ánh nắng nghiêng qua khung cửa kính cũ nhuộm vàng cả dãy bàn gỗ dài. Minh đặt chiếc túi vải xuống ghế, đưa mắt nhìn cuốn sổ bìa sờn vừa tìm thấy trong ngăn tủ cuối phòng — trên gáy sổ có khắc mờ dòng chữ "${title}".`,
        "Không gian xung quanh yên ắng đến mức nghe rõ tiếng đồng hồ treo tường tích tắc từng nhịp chậm rãi. Ngoài đường lớn, dòng người giờ tan tầm bắt đầu hối hả, nhưng bên trong căn phòng nhỏ này, thời gian dường như đã dừng lại từ rất lâu.",
        "Minh khẽ lật trang đầu tiên. Mùi giấy cũ thoang thoảng quyện với hương mưa đầu mùa ngoài hiên khiến cậu bất giác nín thở."
      ],
      [
        "Giữa trang giấy ngả màu là một bản đồ phác thảo bằng bút mực xanh, nối ba địa điểm quen thuộc trong thành phố bằng những đường nét mảnh nhưng dứt khoát. Bên lề có ghi chú thời gian đúng sáu giờ tối nay.",
        "— Cậu cũng nhìn thấy trang đó rồi à? — Giọng Lan cất lên từ phía cửa, khiến Minh giật mình ngẩng đầu. Cô bạn cầm theo hai cốc trà nóng, ánh mắt ánh lên vẻ nghiêm túc khác hẳn mọi ngày.",
        "— Cậu biết cuốn sổ này của ai sao? — Minh hỏi, đặt đầu ngón tay lên dòng chữ viết vội ở góc dưới."
      ],
      [
        "— Không hẳn. Nhưng tuần trước tớ thấy một tờ giấy có nét chữ y hệt thế này kẹp trong cuốn sách ở hiệu sách cũ góc phố. — Lan đặt cốc trà xuống bàn, kéo ghế ngồi đối diện. — Người viết dường như muốn chắc chắn rằng sẽ có ai đó tìm ra trước khi quá muộn.",
        "Minh nhìn lại đồng hồ đeo tay. Chỉ còn bốn mươi phút nữa là tới sáu giờ. Ngoài trời, những đám mây màu chì bắt đầu kéo về che khuất vệt nắng cuối ngày.",
        "— Nếu chỉ là trò đùa thì họ đã chẳng tốn công vẽ tỉ mỉ đến thế. — Minh gập cuốn sổ lại, đứng dậy khoác chiếc áo gió. — Đi kiểm tra điểm đầu tiên trên bản đồ không?"
      ],
      [
        "Con phố nhỏ dẫn tới địa điểm thứ nhất nằm khuất sau hàng bằng lăng đã rụng gần hết lá. Dưới ánh đèn đường vừa bật sáng, mọi vật đều mang một vẻ trầm mặc và xa lạ đến kỳ lạ.",
        "Hai người dừng lại trước một bức tường gạch cũ có treo chiếc hộp thư bằng sắt sơn xanh đã bong tróc. Bên trong không có thư từ thường ngày, chỉ có một phong bì trắng chưa dán keo, mặt trước vẽ biểu tượng một chiếc la bàn nhỏ.",
        "— Quả nhiên không phải ngẫu nhiên! — Lan khẽ reo lên, cẩn thận rút tờ giấy gấp đôi bên trong ra dưới ánh đèn vàng."
      ],
      [
        "Trên tờ giấy chỉ có hai câu ngắn gọn, nhưng đủ khiến cả hai sững người: “Nếu các bạn đã tới được đây, nghĩa là cánh cửa đầu tiên đã mở. Đừng để ai đi theo khi rẽ vào con hẻm phía sau nhà ga cũ.”",
        "Minh bất giác ngoái đầu nhìn lại đầu phố. Giữa dòng xe thưa thớt, một bóng người khoác áo mưa tối màu đang đứng lặng dưới tán cây, không hề cử động, ánh mắt dường như hướng thẳng về phía họ.",
        "— Đi nhanh thôi Lan, rẽ sang lối tắt bên trái! — Minh hạ giọng, kéo tay bạn bước vội vào con ngõ hẹp lát gạch nghiêng."
      ],
      [
        "Cơn mưa nhỏ bắt đầu lất phất rơi, làm mặt đường bóng loáng ánh đèn. Tiếng bước chân của hai người vang đều trên nền gạch ẩm, hòa lẫn trong tiếng rao đêm xa xa.",
        "Khi tới phía sau nhà ga cũ, cả khu vực hoàn toàn vắng lặng. Cánh cổng sắt cũ kỹ vốn luôn khóa chặt nay lại khép hờ một khoảng vừa đủ một người lách qua. Từ bên trong tỏa ra một ánh sáng ấm áp đến khó tin giữa màn mưa lạnh.",
        "— Cậu có chắc muốn bước vào không? — Lan dừng lại bên ngưỡng cửa, hơi thở phả ra làn khói mỏng."
      ],
      [
        "— Đã đi tới tận đây rồi, quay về chắc chắn đêm nay không ngủ nổi đâu. — Minh mỉm cười trấn an, dù tim cậu cũng đang đập rộn ràng trong lồng ngực.",
        "Họ đẩy nhẹ cánh cổng sắt. Không hề có tiếng rít gỉ sét nào vang lên. Bên trong là một khoảng sân rộng ngập mùi cỏ ướt, chính giữa đặt một chiếc bàn gỗ dài bày sẵn những trang bản thảo đang rung nhẹ trong gió.",
        "Và đứng bên cạnh chiếc bàn, quay lưng về phía họ, là một người đang chăm chú viết dòng chữ cuối cùng lên trang giấy trắng."
      ],
      [
        "Minh hít sâu một hơi rồi khẽ lên tiếng chào. Người kia dừng bút, từ từ quay lại dưới ánh đèn dầu vàng dịu.",
        "Khoảnh khắc ánh sáng hắt rõ lên gương mặt ấy, cả Minh lẫn Lan đều đứng chết lặng. Không phải một người xa lạ nào cả — mà chính là người từng tặng Minh cuốn sách đầu tiên cách đây năm năm trước khi biến mất không một lời từ biệt.",
        "— Hai đứa đến sớm hơn chú nghĩ đấy. — Người đó khẽ mỉm cười, đặt cây bút máy xuống bàn."
      ],
      [
        "— Chú… sao chú lại ở đây? Suốt năm năm qua mọi người đều tưởng chú đã rời khỏi thành phố rồi! — Minh thốt lên, giọng lạc đi.",
        "Tiếng còi tàu từ phía đường ray chính bất ngờ hú dài một hồi sắc lạnh, cắt ngang câu nói của cậu. Ánh đèn sân ga chớp tắt hai lần rồi bừng sáng trở lại.",
        "Người đàn ông vội vàng đẩy cuốn sổ dày trên bàn về phía Minh, ánh mắt bỗng trở nên cực kỳ khẩn trương: “Không còn nhiều thời gian đâu — cầm lấy cái này và đọc ngay trang cuối cùng trước khi chuyến tàu lúc bảy giờ rời bến!”"
      ]
    ]
  };
}

export function getBookPreviewPages(book, selectedVariant) {
  const key = normalizeTitle(book?.title);
  const entry = CATALOG_PREVIEWS[key] || buildFallbackEntry(book);
  return buildSpreadsFromEntry(entry, book, selectedVariant);
}
