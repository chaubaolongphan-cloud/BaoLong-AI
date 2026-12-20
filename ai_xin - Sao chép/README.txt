LUNA · AI Studio
================

Phiên bản hiện tại: Alpha 0.3.0. Đây vẫn là bản thử nghiệm kỹ thuật, chưa nên xem là beta công khai.

Mở index.html trực tiếp để dùng các công cụ cục bộ hiện có; không cần cài thư viện hay API key. Muốn bật model AI cục bộ, cài Node.js 18+ và Ollama, tải `qwen3.8:27b` bằng `setup-local-model.ps1` (hoặc `ollama pull qwen3.8:27b`), rồi chạy `start-luna.ps1` và mở http://127.0.0.1:8765/. Model khoảng 18 GB; LUNA giới hạn ngữ cảnh ở 4K để giảm tải bộ nhớ. Model chỉ hoạt động khi chạy qua máy chủ loopback, không chạy từ file://.

Tính năng
---------
- Đọc TXT, MD, CSV, JSON; tệp được lưu trong localStorage của trình duyệt.
- Lập chỉ mục tài liệu một lần, tìm đoạn bằng BM25 và hiển thị trích dẫn; thư viện giới hạn 12 tệp, 1 MB/tệp và 1.5 MB tổng.
- Tóm tắt trích xuất bằng TF–IDF, phân tích cảm xúc, lập kế hoạch theo mục tiêu và tính toán cơ bản.
- Suy luận theo ý định, ràng buộc và câu hỏi nối tiếp trong hội thoại.
- Tùy chọn dùng Qwen3.8 27B qua Ollama cục bộ; không gọi model cloud khi lỗi.
- Giới hạn câu hỏi, lịch sử lưu, thời gian gọi model và dung lượng phản hồi để tránh làm treo trình duyệt hoặc máy chủ cục bộ.
- Tìm Wikipedia tiếng Việt/Anh khi chọn Web, có trích đoạn và liên kết bài gốc.
- Nhận diện câu hỏi thời tiết/nhiệt độ trước tra cứu bách khoa. Nếu có thành phố, lấy nhiệt độ hiện tại bằng °C; hiểu cả dự báo ngày mai. Nếu thiếu địa điểm, hỏi tên thành phố thay vì giải thích khái niệm.

Thời tiết và riêng tư
---------------------
Dữ liệu thời tiết lấy từ Open-Meteo. Tên địa điểm được gửi tới dịch vụ định vị của Open-Meteo để tra tọa độ, rồi ứng dụng gửi tọa độ tới API dự báo. Ứng dụng không dùng vị trí thiết bị và không gửi các tệp trong Thư viện tri thức. Dữ liệu được cấp phép CC BY 4.0; câu trả lời gắn nguồn Open-Meteo. Gói API miễn phí dành cho mục đích phi thương mại; xem điều khoản chính thức nếu dùng cho sản phẩm thương mại.

Chọn **Web** hoặc nói rõ “tìm trên internet” để tìm Wikipedia. Chế độ này hiện giới hạn ở Wikipedia, chưa phải công cụ tìm kiếm toàn bộ web. Câu hỏi/từ khóa cần tra cứu được gửi trực tiếp tới nguồn tương ứng; lịch sử và tệp riêng không được gửi.

Minh bạch về “AI”
-----------------
Mặc định LUNA dùng bộ máy suy luận cục bộ có truy xuất tài liệu và quy tắc xử lý ngôn ngữ; nếu đã cài Ollama và model Qwen3.8 27B, chế độ Tự động có thể dùng LLM chạy trên máy để tạo câu trả lời. LUNA không tự huấn luyện/sửa mã. Khi hỏi thời tiết, nó lấy ước tính mô hình cho hiện tại; khi tra cứu, nó lấy bài Wikipedia theo yêu cầu rồi tóm lược và dẫn nguồn. Dự báo có thể khác điều kiện thực tế; khi thiếu thành phố hoặc không có kết nối, ứng dụng sẽ hỏi thêm/báo lỗi thay vì đoán.

Tài liệu, lịch sử và kế hoạch lưu trong localStorage của trình duyệt hiện tại dưới dạng không mã hóa. Người dùng chung hồ sơ trình duyệt có thể xem chúng; dùng nút xóa toàn bộ trong Thư viện tri thức hoặc xóa dữ liệu trang để xóa. Tài liệu lớn có thể chạm giới hạn bộ nhớ trình duyệt.

Bảo vệ trong Alpha 0.3
---------------------
- Máy chủ Node chỉ bind vào loopback; kiểm tra Host, Origin và Fetch Metadata, không bật CORS.
- Content Security Policy giới hạn script cùng nguồn và kết nối tới máy chủ LUNA, Wikipedia, Open-Meteo.
- Cầu nối chỉ nhận đúng model Qwen3 đã cấu hình; giới hạn JSON 128 KB, 12 tin nhắn, 24.000 ký tự, một lượt chạy đồng thời, tối đa 8 lượt/phút và 120 giây mỗi lần gọi.
- Câu hỏi tối đa 4.000 ký tự; thư viện giới hạn 12 tệp, mỗi tệp 1 MB và tổng 1.5 MB.
- Những biện pháp này giảm một số rủi ro, không bảo đảm chống mọi kiểu tấn công, mã độc trên máy hoặc lỗ hổng trình duyệt/model.


Trạng thái phát hành
--------------------
Bản hiện tại là Alpha 0.3.0, chưa nên quảng bá là trợ lý AI tổng quát hay beta công khai. Bộ máy mặc định dùng suy luận theo quy tắc, truy xuất BM25 và TF–IDF; model tạo sinh là tùy chọn chạy qua Ollama cục bộ. Tìm kiếm chỉ dùng Wikipedia và thời tiết chỉ là dự báo mô hình. Trước phát hành rộng cần cài và đo model trên máy thật, chạy kiểm tra bảo mật/ca thủ công, hoàn thiện thông báo quyền riêng tư, rà giấy phép nguồn Wikipedia, xác nhận quyền Open-Meteo theo mô hình kinh doanh và công bố kênh hỗ trợ.

Tham khảo điều khoản nguồn:
Open-Meteo: https://open-meteo.com/en/terms
Wikimedia về tái sử dụng nội dung: https://foundation.wikimedia.org/wiki/Legal:Wikimedia_Developer_App_Guidelines


Model cục bộ và chạy beta
--------------------------
Cần Node.js 18+ và Ollama for Windows. Model được tải riêng về máy; LUNA gọi http://127.0.0.1:8765/api/ollama, máy chủ Node chỉ bind vào loopback và chuyển đúng hai API đã giới hạn tới 127.0.0.1:11434. Model hiện cấu hình là qwen3.8:27b, dung lượng tải khoảng 18 GB. LUNA giữ model nóng tối đa 2 phút; giới hạn ngữ cảnh là 4K. Model 27B có thể cần nhiều RAM/VRAM hơn máy 16 GB RAM và RTX 4050 6 GB có thể cấp; tốc độ/khả năng nạp cần đo thực tế.
Xem BETA_CHECKLIST.md để chạy ca thử; feedback.html tạo báo cáo tải xuống nhưng chưa tự gửi; privacy.html là bản dự thảo và cần điền kênh liên hệ trước khi công khai.
