# CrossLang Diff — Hệ thống So sánh & Review Code Chuyển đổi Ngôn ngữ

Hệ thống Local Web App Full-stack **TypeScript (Node.js + Fastify + React + Monaco Editor + React Flow)** giúp so sánh, đối chiếu kiến trúc và review code khi chuyển đổi dự án giữa 2 ngôn ngữ / kiến trúc khác nhau (**A: Cũ** → **B: Mới**).

## Tính năng đáp ứng đủ 6 yêu cầu

1. **Hai cây thư mục độc lập (A: Cũ | B: Mới)** — Đọc trực tiếp từ 2 thư mục local bất kỳ trên máy (đi kèm sẵn dự án mẫu **PHP 7.4 MVC → Go 1.23 Clean Architecture** đã khởi tạo Git thực tế trong `demo-workspace/`).
2. **Chọn bên A → Dẫn hướng & thông báo sang bên B** — Khi click thư mục, file hoặc khối code bên A, hệ thống hiển thị thanh thông báo liên kết cùng màu, tự động mở rộng cây thư mục B, nháy sáng mục liên quan và cuộn trình soạn thảo B tới đúng vùng dòng code tương ứng (hỗ trợ cả `1-1` và `1-N`).
3. **Sơ đồ Flow dẫn chứng (A → B)** — Canvas tương tác bằng **React Flow** minh họa từng bước chuyển đổi (`split`, `extract_layer`, `pattern_shift`, `rewrite`) từ A sang B.
4. **Highlight bôi màu đồng bộ ở cả 3 cấp độ** — Bôi màu nhất quán theo nhóm mapping lên **Thư mục**, **File** và **Khối dòng Code** trong Monaco Editor.
5. **Tích hợp Git cho cả 2 repo A & B** — Xem nhánh (branch) + checkout, lịch sử commit, working-tree diff có tô màu và cảnh báo tự động khi một file nằm trong bảng mapping bị chỉnh sửa.
6. **Bình luận 2 bên & AI Review Agent** — Gắn bình luận theo bên A hoặc B (có thread trả lời, mức độ, trạng thái `Resolved`), kèm **AI Review Agent** hỗ trợ **Mock Smart Agent (offline)**, **Google Gemini API** và **OpenAI API**.

## Chạy hệ thống

```powershell
# 1. Cài đặt dependencies
npm.cmd install

# 2. (Tùy chọn) Tạo lại 2 Git repo mẫu A & B
npm.cmd run seed:demo

# 3. Khởi chạy đồng thời Backend (http://127.0.0.1:4000) và Frontend (http://localhost:5173)
npm.cmd run dev
```

Mở trình duyệt tại: `http://localhost:5173`
