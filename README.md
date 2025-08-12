# TaskMaestro
dự án xây dụng bằng AI đầu tiên. quản lý task cẩu dự án
# Blueprint ứng dụng: TaskMaestro

Tài liệu này cung cấp một cái nhìn tổng quan về kiến trúc, chức năng và cấu trúc kỹ thuật của ứng dụng TaskMaestro.

## 1. Tổng quan về ứng dụng

**TaskMaestro** là một ứng dụng quản lý công việc và dự án được thiết kế để giúp các nhóm cộng tác hiệu quả. Nó cho phép người dùng tạo, giao, và theo dõi các công việc trong các dự án khác nhau, với các vai trò người dùng được phân quyền rõ ràng (Quản trị viên, Quản lý, Thành viên). Ứng dụng cũng tích hợp các tính năng AI để hỗ trợ công việc, như gợi ý ngày hết hạn và tóm tắt thảo luận.

### Chức năng chính

- **Quản lý người dùng:**
  - Thêm, sửa, xóa người dùng.
  - Phân quyền theo vai trò: `admin`, `manager`, `member`.
  - Quản trị viên (`admin`) có toàn quyền.
  - Quản lý (`manager`) có thể quản lý các dự án và thành viên trong các dự án được giao.
- **Quản lý dự án:**
  - Tạo, sửa, xóa dự án.
  - Thêm/xóa thành viên vào dự án.
  - Chỉ định người quản lý cho dự án.
- **Quản lý công việc:**
  - Tạo, sửa, xóa công việc trong một dự án.
  - Gán nhãn ưu tiên (Cao, Vừa, Thấp).
  - Đặt ngày hết hạn và số giờ ước tính.
  - Giao việc cho một hoặc nhiều thành viên.
  - Cập nhật trạng thái công việc (Chờ, Đang làm, Hoàn thành).
- **Tương tác và Cộng tác:**
  - Thảo luận (bình luận) trong mỗi công việc.
  - "Thích" các bình luận.
  - Thành viên được giao việc phải "Tiếp nhận" công việc.
  - Quản lý có thể "Chốt" công việc để khóa các chỉnh sửa từ thành viên.
- **Tính năng AI (Tích hợp Genkit):**
  - **Gợi ý ngày hết hạn:** AI đề xuất ngày hoàn thành dựa trên tên công việc.
  - **Tóm tắt thảo luận:** AI tạo một báo cáo tóm tắt từ toàn bộ lịch sử thảo luận của một công việc.
- **Bảng điều khiển (Dashboard):**
  - Thống kê trực quan về phân bổ công việc và giờ làm việc của các thành viên.
  - Lọc dữ liệu theo từng dự án hoặc xem tổng quan tất cả các dự án.

## 2. Công nghệ sử dụng

- **Framework:** Next.js (với App Router)
- **Ngôn ngữ:** TypeScript
- **Giao diện người dùng (UI):** React
- **Thư viện Component:** shadcn/ui
- **Styling:** Tailwind CSS
- **Quản lý trạng thái:** React Hooks (Context API)
- **Cơ sở dữ liệu:** Firebase Firestore (NoSQL)
- **Xác thực:** Firebase Authentication
- **Chức năng AI:** Google Genkit
- **Quản lý Form:** React Hook Form & Zod (để xác thực schema)

## 3. Cấu trúc thư mục

```
/
├── public/                 # Các tài sản tĩnh
├── src/
│   ├── app/                # Các trang và route của ứng dụng
│   │   ├── admin/          # Trang quản lý cho admin/manager
│   │   ├── dashboard/      # Trang bảng điều khiển thống kê
│   │   ├── actions.ts      # Tất cả các Server Actions (giao tiếp với DB và AI)
│   │   ├── globals.css     # CSS toàn cục và biến màu của shadcn
│   │   ├── layout.tsx      # Layout chính của ứng dụng
│   │   ├── login/page.tsx  # Trang đăng nhập
│   │   └── page.tsx        # Trang chủ (danh sách công việc)
│   │
│   ├── components/         # Các thành phần React tái sử dụng
│   │   ├── ui/             # Các component cơ bản từ shadcn/ui
│   │   ├── project-form.tsx # Form tạo/sửa dự án
│   │   ├── task-*.tsx      # Các component liên quan đến công việc (list, item, form, v.v.)
│   │   └── user-*.tsx      # Các component liên quan đến người dùng (form, bảng thống kê)
│   │
│   ├── hooks/              # Các custom React Hooks
│   │   ├── use-auth.tsx    # Hook quản lý trạng thái xác thực
│   │   ├── use-data.tsx    # Hook quản lý và cung cấp dữ liệu từ Firestore
│   │   └── use-toast.ts    # Hook hiển thị thông báo (toast)
│   │
│   ├── lib/                # Các tiện ích, cấu hình, và định nghĩa
│   │   ├── firebase.ts     # Cấu hình và khởi tạo Firebase phía client
│   │   ├── types.ts        # Định nghĩa các kiểu dữ liệu (Task, User, Project, v.v.)
│   │   └── utils.ts        # Hàm tiện ích (vd: cn để nối class)
│   │
│   └── ai/                 # Cấu hình và các luồng xử lý của Genkit
│       ├── flows/          # Định nghĩa các luồng AI
│       │   ├── generate-task-report.ts
│       │   └── suggest-due-date.ts
│       ├── dev.ts          # Tệp chạy Genkit ở môi trường dev
│       └── genkit.ts       # Cấu hình Genkit trung tâm
│
├── next.config.ts          # Tệp cấu hình Next.js
├── tailwind.config.ts      # Tệp cấu hình Tailwind CSS
└── tsconfig.json           # Tệp cấu hình TypeScript
```

## 4. Luồng dữ liệu và Quản lý trạng thái

- **`useAuth` Hook:** Quản lý trạng thái đăng nhập của người dùng thông qua `onAuthStateChanged` của Firebase. Nó cung cấp thông tin về `firebaseUser` và `authLoading`.
- **`useData` Hook:** Là trái tim của việc quản lý dữ liệu.
  - Lắng nghe các thay đổi thời gian thực từ các collection `users`, `projects`, và `tasks` trên Firestore bằng `onSnapshot`.
  - Cung cấp dữ liệu (người dùng, dự án, công việc) cho toàn bộ ứng dụng.
  - Bao bọc các Server Actions trong `src/app/actions.ts` để cung cấp các hàm (vd: `addTask`, `editUser`) cho các component sử dụng.
- **Server Actions (`src/app/actions.ts`):**
  - Là nơi duy nhất chứa logic giao tiếp với cơ sở dữ liệu (Firestore) và các dịch vụ phía máy chủ (Genkit).
  - Khởi tạo Firebase Admin SDK một cách an toàn để thực hiện các thao tác yêu cầu quyền quản trị (vd: tạo người dùng, xóa dự án).
  - Được gọi trực tiếp từ các component phía client, giúp loại bỏ nhu cầu tạo các API endpoint thủ công.

## 5. Styling và Giao diện

- **Shadcn/ui & Tailwind CSS:** Ứng dụng sử dụng một bộ sưu tập các component được xây dựng sẵn từ `shadcn/ui`, có thể tùy chỉnh dễ dàng bằng Tailwind CSS.
- **Theme:** Màu sắc chính, phụ, nền, v.v., được định nghĩa bằng các biến CSS trong `src/app/globals.css`. Điều này cho phép thay đổi giao diện toàn bộ ứng dụng một cách nhất quán, bao gồm cả chế độ Sáng/Tối.
- **Layout:** Giao diện được thiết kế theo phong cách thẻ (Card-based), tập trung vào sự rõ ràng và dễ sử dụng.
