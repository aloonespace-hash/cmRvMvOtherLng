import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  AIProviderSettings,
  ProjectWorkspaceData,
} from '@cross-lang-review/shared';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..');
const dataDir = path.join(repoRoot, 'data');
const storeFile = path.join(dataDir, 'workspace-store.json');

export interface StoreSchema {
  aiSettings: AIProviderSettings;
  workspaces: Record<string, ProjectWorkspaceData>;
}

function createDefaultDemoStore(): StoreSchema {
  const now = new Date().toISOString();
  const demoAPath = path.join(repoRoot, 'demo-workspace', 'repo-a-legacy-php');
  const demoBPath = path.join(repoRoot, 'demo-workspace', 'repo-b-modern-go');

  const demoWorkspace: ProjectWorkspaceData = {
    project: {
      id: 'demo-php-to-go',
      name: 'Shop Legacy (PHP) → Clean Service (Go)',
      description:
        'Dự án mẫu so sánh chuyển đổi từ PHP 7.4 MVC Monolith (A) sang Go 1.23 Clean Architecture (B) với Git thực tế.',
      sideALabel: 'A — Legacy PHP MVC',
      sideALanguage: 'PHP',
      sideAPath: demoAPath,
      sideBLabel: 'B — Modern Go Clean Arch',
      sideBLanguage: 'Go',
      sideBPath: demoBPath,
      createdAt: now,
      updatedAt: now,
    },
    mappings: [
      {
        id: 'map-folder-controllers',
        title: 'Tách thư mục controllers/ → handler/ + service/ + middleware/',
        summary:
          'Thư mục controllers/ nguyên khối ở PHP được phân rã theo Clean Architecture sang 3 lớp độc lập bên Go.',
        level: 'folder',
        status: 'mapped',
        color: 'violet',
        notificationMessage:
          'Thư mục cũ `controllers/` (PHP) đã được tái cấu trúc sang 3 thư mục mới bên B: `internal/handler`, `internal/service` và `internal/middleware`.',
        sourcesA: [{ path: 'controllers', kind: 'folder', note: 'Fat MVC Controllers' }],
        targetsB: [
          { path: 'internal/handler', kind: 'folder', note: 'HTTP Transport Layer' },
          { path: 'internal/service', kind: 'folder', note: 'Domain Use-cases' },
          { path: 'internal/middleware', kind: 'folder', note: 'Cross-cutting Auth/RBAC' },
        ],
        flowSteps: [
          {
            id: 'fs-1',
            order: 1,
            title: 'Tách HTTP Parsing & Status Code',
            description: 'Đưa decode JSON, kiểm tra header và trả HTTP status sang internal/handler.',
            transformationType: 'extract_layer',
            fromLabel: 'controllers/*.php',
            toLabel: 'internal/handler/*.go',
          },
          {
            id: 'fs-2',
            order: 2,
            title: 'Tách nghiệp vụ thuần vào Service',
            description: 'Tách tính toán đơn hàng, kiểm tra trạng thái hủy đơn thành OrderService không phụ thuộc HTTP.',
            transformationType: 'split',
            fromLabel: 'OrderController::createOrder',
            toLabel: 'service.OrderService',
          },
          {
            id: 'fs-3',
            order: 3,
            title: 'Đưa kiểm tra quyền thành Middleware',
            description: 'Chuyển $_SESSION & requireAdmin() sang chain middleware dùng context.Context.',
            transformationType: 'pattern_shift',
            fromLabel: 'AuthController::requireAdmin',
            toLabel: 'middleware.RequireAuth / RequireAdmin',
          },
        ],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'map-order-create',
        title: 'Luồng tạo đơn hàng (OrderController::createOrder → Handler + Service + DTO)',
        summary:
          'Tách 1 hàm 45 dòng trong PHP thành hợp đồng DTO rõ ràng, HTTP Handler và OrderService hỗ trợ context.',
        level: 'code',
        status: 'mapped',
        color: 'emerald',
        notificationMessage:
          'Hàm `OrderController::createOrder` (A: dòng 10-53) được chia sang 3 điểm bên B: `order_handler.go` (HTTP), `order_service.go` (nghiệp vụ) và `order_dto.go` (schema).',
        sourcesA: [
          {
            path: 'controllers/OrderController.php',
            kind: 'file',
            startLine: 10,
            endLine: 53,
            symbolName: 'OrderController::createOrder',
            note: 'Validate + tính tiền + lưu DB trong 1 method',
          },
        ],
        targetsB: [
          {
            path: 'internal/handler/order_handler.go',
            kind: 'file',
            startLine: 23,
            endLine: 52,
            symbolName: 'OrderHandler.CreateOrder',
            note: 'Đọc userID từ context + decode DTO',
          },
          {
            path: 'internal/service/order_service.go',
            kind: 'file',
            startLine: 27,
            endLine: 67,
            symbolName: 'OrderService.CreateOrder',
            note: 'Validate items + tính cents + gọi repository',
          },
          {
            path: 'internal/dto/order_dto.go',
            kind: 'file',
            startLine: 9,
            endLine: 18,
            symbolName: 'CreateOrderRequest / Response',
            note: 'Định nghĩa contract JSON tường minh',
          },
        ],
        flowSteps: [
          {
            id: 'fs-oc-1',
            order: 1,
            title: 'Định nghĩa DTO thay cho array động',
            description: 'Thay mảng PHP $request["items"] không định kiểu bằng struct CreateOrderRequest.',
            transformationType: 'extract_layer',
            fromLabel: 'array $request (PHP)',
            toLabel: 'dto.CreateOrderRequest (Go)',
          },
          {
            id: 'fs-oc-2',
            order: 2,
            title: 'Tách tầng HTTP Handler',
            description: 'Handler đọc UserID từ JWT context, map domain errors sang 422/500 và trả 201 Created.',
            transformationType: 'split',
            fromLabel: 'OrderController.php:10-20',
            toLabel: 'order_handler.go:23-52',
          },
          {
            id: 'fs-oc-3',
            order: 3,
            title: 'Đưa logic tính tổng & tạo đơn vào Service',
            description: 'Chuyển vòng lặp tính subtotal sang int64 cents và ghi structured log bằng slog.',
            transformationType: 'rewrite',
            fromLabel: 'OrderController.php:22-48',
            toLabel: 'order_service.go:27-67',
          },
        ],
        symbolLinks: [
          {
            id: 'sym-oc-fn-create',
            kind: 'method',
            label: 'createOrder() → OrderHandler.CreateOrder & OrderService.CreateOrder',
            color: 'violet',
            note: 'Phương thức nguyên khối PHP được tách thành HTTP Handler + Domain Service bên Go.',
            sourceA: {
              path: 'controllers/OrderController.php',
              line: 10,
              identifier: 'createOrder',
            },
            targetsB: [
              {
                path: 'internal/handler/order_handler.go',
                line: 23,
                identifier: 'CreateOrder',
                note: 'Tầng HTTP Transport',
              },
              {
                path: 'internal/service/order_service.go',
                line: 28,
                identifier: 'CreateOrder',
                note: 'Tầng nghiệp vụ chính',
              },
            ],
          },
          {
            id: 'sym-oc-var-userid',
            kind: 'variable',
            label: '$userId → userID (JWT Context)',
            color: 'blue',
            note: 'Thay $_SESSION["user_id"] bằng context.Value(middleware.UserIDKey).',
            sourceA: {
              path: 'controllers/OrderController.php',
              line: 11,
              identifier: '$userId',
            },
            targetsB: [
              {
                path: 'internal/handler/order_handler.go',
                line: 24,
                identifier: 'userID',
              },
              {
                path: 'internal/service/order_service.go',
                line: 28,
                identifier: 'userID',
              },
            ],
          },
          {
            id: 'sym-oc-obj-req',
            kind: 'object',
            label: '$request → dto.CreateOrderRequest',
            color: 'cyan',
            note: 'Chuyển mảng động PHP $request sang struct hợp đồng JSON tường minh.',
            sourceA: {
              path: 'controllers/OrderController.php',
              line: 10,
              identifier: '$request',
            },
            targetsB: [
              {
                path: 'internal/dto/order_dto.go',
                line: 9,
                endLine: 12,
                identifier: 'CreateOrderRequest',
              },
              {
                path: 'internal/handler/order_handler.go',
                line: 30,
                identifier: 'CreateOrderRequest',
              },
              {
                path: 'internal/service/order_service.go',
                line: 28,
                identifier: 'CreateOrderRequest',
              },
            ],
          },
          {
            id: 'sym-oc-obj-item',
            kind: 'object',
            label: '$items / $item → dto.OrderItemInput',
            color: 'cyan',
            note: 'Cấu trúc từng dòng sản phẩm (sku, quantity, unit_price → UnitPriceCents).',
            sourceA: {
              path: 'controllers/OrderController.php',
              line: 17,
              identifier: '$items',
            },
            targetsB: [
              {
                path: 'internal/dto/order_dto.go',
                line: 3,
                endLine: 7,
                identifier: 'OrderItemInput',
              },
              {
                path: 'internal/service/order_service.go',
                line: 34,
                identifier: 'req.Items',
              },
            ],
          },
          {
            id: 'sym-oc-var-subtotal',
            kind: 'variable',
            label: '$subtotal (float) → subtotalCents (int64)',
            color: 'emerald',
            note: 'Đổi từ số thực float sang đơn vị cents int64 chống sai số làm tròn.',
            sourceA: {
              path: 'controllers/OrderController.php',
              line: 23,
              identifier: '$subtotal',
            },
            targetsB: [
              {
                path: 'internal/service/order_service.go',
                line: 33,
                identifier: 'subtotalCents',
              },
            ],
          },
          {
            id: 'sym-oc-var-coupon',
            kind: 'variable',
            label: '$couponCode → req.CouponCode',
            color: 'amber',
            note: 'Mã khuyến mãi truyền vào hàm tính chiết khấu.',
            sourceA: {
              path: 'controllers/OrderController.php',
              line: 34,
              identifier: '$couponCode',
            },
            targetsB: [
              {
                path: 'internal/dto/order_dto.go',
                line: 11,
                identifier: 'CouponCode',
              },
              {
                path: 'internal/service/order_service.go',
                line: 41,
                identifier: 'req.CouponCode',
              },
            ],
          },
          {
            id: 'sym-oc-var-discount',
            kind: 'variable',
            label: '$discount → discountCents',
            color: 'rose',
            note: 'Kết quả chiết khấu từ PriceHelper → money.CalculateDiscountCents.',
            sourceA: {
              path: 'controllers/OrderController.php',
              line: 35,
              identifier: '$discount',
            },
            targetsB: [
              {
                path: 'internal/service/order_service.go',
                line: 41,
                identifier: 'discountCents',
              },
            ],
          },
          {
            id: 'sym-oc-var-tax',
            kind: 'variable',
            label: '$tax → taxCents',
            color: 'orange',
            note: 'Thuế VAT 10% sau chiết khấu.',
            sourceA: {
              path: 'controllers/OrderController.php',
              line: 36,
              identifier: '$tax',
            },
            targetsB: [
              {
                path: 'internal/service/order_service.go',
                line: 42,
                identifier: 'taxCents',
              },
            ],
          },
          {
            id: 'sym-oc-var-total',
            kind: 'variable',
            label: '$grandTotal → grandTotalCents / TotalCents',
            color: 'emerald',
            note: 'Tổng thanh toán cuối cùng lưu DB và trả về DTO response.',
            sourceA: {
              path: 'controllers/OrderController.php',
              line: 37,
              identifier: '$grandTotal',
            },
            targetsB: [
              {
                path: 'internal/service/order_service.go',
                line: 43,
                identifier: 'grandTotalCents',
              },
              {
                path: 'internal/dto/order_dto.go',
                line: 16,
                identifier: 'TotalCents',
              },
            ],
          },
          {
            id: 'sym-oc-obj-insert',
            kind: 'object',
            label: 'Order::insert([...]) → repository.CreateOrderParams',
            color: 'amber',
            note: 'Payload lưu DB dạng mảng kết hợp PHP chuyển sang struct CreateOrderParams.',
            sourceA: {
              path: 'controllers/OrderController.php',
              line: 39,
              endLine: 46,
              identifier: 'Order::insert',
            },
            targetsB: [
              {
                path: 'internal/service/order_service.go',
                line: 45,
                endLine: 53,
                identifier: 'CreateOrderParams',
              },
            ],
          },
          {
            id: 'sym-oc-obj-resp',
            kind: 'object',
            label: 'Response array → dto.CreateOrderResponse',
            color: 'cyan',
            note: 'Kết quả trả về gồm order_id, total/total_cents và status.',
            sourceA: {
              path: 'controllers/OrderController.php',
              line: 48,
              endLine: 52,
              identifier: 'order_id',
            },
            targetsB: [
              {
                path: 'internal/dto/order_dto.go',
                line: 14,
                endLine: 18,
                identifier: 'CreateOrderResponse',
              },
              {
                path: 'internal/service/order_service.go',
                line: 60,
                endLine: 64,
                identifier: 'CreateOrderResponse',
              },
              {
                path: 'internal/handler/order_handler.go',
                line: 47,
                identifier: 'resp',
              },
            ],
          },
        ],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'map-auth-jwt',
        title: 'Xác thực & Phân quyền (AuthController → AuthHandler + JWT Middleware)',
        summary:
          'Chuyển từ PHP Session + base64 token sang kiến trúc Stateless JWT Middleware bên Go.',
        level: 'code',
        status: 'review_needed',
        color: 'blue',
        notificationMessage:
          'Cơ chế đăng nhập & phân quyền tại `AuthController.php` (A) được tách thành `auth_handler.go` (login) và `jwt_middleware.go` (RBAC) bên B. Cần review lỗ hổng verifySignedJWT!',
        sourcesA: [
          {
            path: 'controllers/AuthController.php',
            kind: 'file',
            startLine: 5,
            endLine: 41,
            symbolName: 'AuthController::login & requireAdmin',
          },
        ],
        targetsB: [
          {
            path: 'internal/handler/auth_handler.go',
            kind: 'file',
            startLine: 22,
            endLine: 41,
            symbolName: 'AuthHandler.Login',
          },
          {
            path: 'internal/middleware/jwt_middleware.go',
            kind: 'file',
            startLine: 17,
            endLine: 50,
            symbolName: 'RequireAuth & RequireAdmin',
          },
        ],
        flowSteps: [
          {
            id: 'fs-auth-1',
            order: 1,
            title: 'Chuyển endpoint Login sang AuthHandler',
            description: 'Chuẩn hóa payload JSON và bỏ phụ thuộc global $_SESSION.',
            transformationType: 'rewrite',
            fromLabel: 'AuthController::login',
            toLabel: 'AuthHandler.Login',
          },
          {
            id: 'fs-auth-2',
            order: 2,
            title: 'Tách kiểm tra quyền sang HTTP Middleware',
            description: 'Thay lời gọi die() trong requireAdmin bằng middleware trả 403 chuẩn REST.',
            transformationType: 'pattern_shift',
            fromLabel: 'AuthController::requireAdmin',
            toLabel: 'middleware.RequireAuth + RequireAdmin',
          },
        ],
        symbolLinks: [
          {
            id: 'sym-auth-obj-ctrl',
            kind: 'object',
            label: 'class AuthController → struct AuthHandler',
            color: 'cyan',
            note: 'Tách controller PHP sang struct AuthHandler nhận tokenSecret qua dependency injection.',
            sourceA: {
              path: 'controllers/AuthController.php',
              line: 4,
              identifier: 'AuthController',
            },
            targetsB: [
              {
                path: 'internal/handler/auth_handler.go',
                line: 14,
                endLine: 16,
                identifier: 'AuthHandler',
              },
            ],
          },
          {
            id: 'sym-auth-fn-login',
            kind: 'method',
            label: 'login() → AuthHandler.Login()',
            color: 'violet',
            note: 'Endpoint đăng nhập chuyển từ trả mảng PHP sang http.HandlerFunc trả JSON.',
            sourceA: {
              path: 'controllers/AuthController.php',
              line: 5,
              identifier: 'login',
            },
            targetsB: [
              {
                path: 'internal/handler/auth_handler.go',
                line: 22,
                identifier: 'Login',
              },
            ],
          },
          {
            id: 'sym-auth-obj-req',
            kind: 'object',
            label: '$request (email/password) → struct LoginRequest',
            color: 'cyan',
            note: 'Định kiểu rõ ràng payload đăng nhập thay vì đọc $request["email"].',
            sourceA: {
              path: 'controllers/AuthController.php',
              line: 5,
              identifier: '$request',
            },
            targetsB: [
              {
                path: 'internal/handler/auth_handler.go',
                line: 9,
                endLine: 12,
                identifier: 'LoginRequest',
              },
            ],
          },
          {
            id: 'sym-auth-var-email',
            kind: 'variable',
            label: '$email → req.Email',
            color: 'emerald',
            sourceA: {
              path: 'controllers/AuthController.php',
              line: 6,
              identifier: '$email',
            },
            targetsB: [
              {
                path: 'internal/handler/auth_handler.go',
                line: 28,
                identifier: 'req.Email',
              },
            ],
          },
          {
            id: 'sym-auth-var-token',
            kind: 'variable',
            label: '$token (base64) → token (Bearer JWT)',
            color: 'amber',
            note: 'Chuyển từ base64_encode không chữ ký sang Bearer JWT kiểm chứng trong RequireAuth.',
            sourceA: {
              path: 'controllers/AuthController.php',
              line: 23,
              identifier: '$token',
            },
            targetsB: [
              {
                path: 'internal/middleware/jwt_middleware.go',
                line: 24,
                identifier: 'token',
                note: 'Tách chuỗi sau tiền tố Bearer',
              },
              {
                path: 'internal/handler/auth_handler.go',
                line: 37,
                identifier: 'access_token',
              },
            ],
          },
          {
            id: 'sym-auth-fn-requireauth',
            kind: 'method',
            label: 'Session Auth → middleware.RequireAuth() & verifySignedJWT()',
            color: 'violet',
            note: 'Thay kiểm tra $_SESSION bằng middleware xác thực Bearer JWT gắn vào context.Context.',
            sourceA: {
              path: 'controllers/AuthController.php',
              line: 21,
              endLine: 23,
              identifier: '$_SESSION',
            },
            targetsB: [
              {
                path: 'internal/middleware/jwt_middleware.go',
                line: 17,
                identifier: 'RequireAuth',
                note: 'Middleware xác thực Bearer JWT',
              },
              {
                path: 'internal/middleware/jwt_middleware.go',
                line: 48,
                identifier: 'verifySignedJWT',
                note: 'CẢNH BÁO: đang hardcode return 42, "admin", true!',
              },
            ],
          },
          {
            id: 'sym-auth-var-userid',
            kind: 'variable',
            label: "$_SESSION['user_id'] → UserIDKey / userID",
            color: 'blue',
            note: 'Lưu danh tính người dùng vào request context thay vì PHP global session.',
            sourceA: {
              path: 'controllers/AuthController.php',
              line: 21,
              identifier: "$_SESSION['user_id']",
            },
            targetsB: [
              {
                path: 'internal/middleware/jwt_middleware.go',
                line: 25,
                identifier: 'userID',
              },
              {
                path: 'internal/middleware/jwt_middleware.go',
                line: 30,
                identifier: 'UserIDKey',
              },
            ],
          },
          {
            id: 'sym-auth-var-role',
            kind: 'variable',
            label: "$_SESSION['role'] → RoleKey / role",
            color: 'emerald',
            note: 'Đưa quyền role vào context để RequireAdmin kiểm tra ở bước sau.',
            sourceA: {
              path: 'controllers/AuthController.php',
              line: 22,
              identifier: "$_SESSION['role']",
            },
            targetsB: [
              {
                path: 'internal/middleware/jwt_middleware.go',
                line: 31,
                identifier: 'RoleKey',
              },
              {
                path: 'internal/middleware/jwt_middleware.go',
                line: 39,
                identifier: 'role',
              },
            ],
          },
          {
            id: 'sym-auth-fn-admin',
            kind: 'method',
            label: 'requireAdmin() → middleware.RequireAdmin()',
            color: 'rose',
            note: 'Thay lời gọi die(json_encode(...)) bằng middleware trả HTTP 403 chuẩn REST.',
            sourceA: {
              path: 'controllers/AuthController.php',
              line: 35,
              endLine: 40,
              identifier: 'requireAdmin',
            },
            targetsB: [
              {
                path: 'internal/middleware/jwt_middleware.go',
                line: 37,
                endLine: 46,
                identifier: 'RequireAdmin',
              },
            ],
          },
        ],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'map-order-persistence',
        title: 'Lưu trữ đơn hàng & Transaction (models/Order.php → internal/repository/order_repo.go)',
        summary:
          'Chuyển ActiveRecord static PDO sang Repository Pattern có interface và context cancellation.',
        level: 'file',
        status: 'mapped',
        color: 'amber',
        notificationMessage:
          'File `models/Order.php` (A) ánh xạ trực tiếp 1-1 sang `internal/repository/order_repo.go` (B) theo mẫu Repository Interface.',
        sourcesA: [
          {
            path: 'models/Order.php',
            kind: 'file',
            startLine: 4,
            endLine: 48,
            symbolName: 'Order::insert / findById / updateStatus',
          },
        ],
        targetsB: [
          {
            path: 'internal/repository/order_repo.go',
            kind: 'file',
            startLine: 27,
            endLine: 80,
            symbolName: 'OrderRepository / SQLOrderRepository',
          },
        ],
        flowSteps: [
          {
            id: 'fs-db-1',
            order: 1,
            title: 'Định nghĩa OrderRepository Interface',
            description: 'Đảo ngược sự phụ thuộc để Service không biết chi tiết SQL/DB driver.',
            transformationType: 'extract_layer',
            fromLabel: 'static Order::*',
            toLabel: 'type OrderRepository interface',
          },
          {
            id: 'fs-db-2',
            order: 2,
            title: 'Chuyển PDO Transaction sang database/sql BeginTx',
            description: 'Sử dụng defer tx.Rollback() và PostgreSQL RETURNING id.',
            transformationType: 'rewrite',
            fromLabel: '$db->beginTransaction()',
            toLabel: 'r.db.BeginTx(ctx, nil)',
          },
        ],
        symbolLinks: [
          {
            id: 'sym-db-obj-repo',
            kind: 'object',
            label: 'class Order → OrderRepository & SQLOrderRepository',
            color: 'cyan',
            sourceA: {
              path: 'models/Order.php',
              line: 4,
              identifier: 'Order',
            },
            targetsB: [
              {
                path: 'internal/repository/order_repo.go',
                line: 27,
                identifier: 'OrderRepository',
              },
              {
                path: 'internal/repository/order_repo.go',
                line: 33,
                identifier: 'SQLOrderRepository',
              },
            ],
          },
          {
            id: 'sym-db-fn-insert',
            kind: 'method',
            label: 'Order::insert() → CreateWithItems()',
            color: 'violet',
            note: 'Chuyển PDO beginTransaction/commit sang BeginTx + defer tx.Rollback().',
            sourceA: {
              path: 'models/Order.php',
              line: 5,
              identifier: 'insert',
            },
            targetsB: [
              {
                path: 'internal/repository/order_repo.go',
                line: 37,
                identifier: 'CreateWithItems',
              },
            ],
          },
          {
            id: 'sym-db-var-orderid',
            kind: 'variable',
            label: '$orderId → orderID',
            color: 'emerald',
            sourceA: {
              path: 'models/Order.php',
              line: 21,
              identifier: '$orderId',
            },
            targetsB: [
              {
                path: 'internal/repository/order_repo.go',
                line: 44,
                identifier: 'orderID',
              },
            ],
          },
          {
            id: 'sym-db-fn-find',
            kind: 'method',
            label: 'findById() → FindByID()',
            color: 'violet',
            sourceA: {
              path: 'models/Order.php',
              line: 38,
              identifier: 'findById',
            },
            targetsB: [
              {
                path: 'internal/repository/order_repo.go',
                line: 69,
                identifier: 'FindByID',
              },
            ],
          },
          {
            id: 'sym-db-fn-status',
            kind: 'method',
            label: 'updateStatus() → UpdateStatus()',
            color: 'violet',
            sourceA: {
              path: 'models/Order.php',
              line: 45,
              identifier: 'updateStatus',
            },
            targetsB: [
              {
                path: 'internal/repository/order_repo.go',
                line: 76,
                identifier: 'UpdateStatus',
              },
            ],
          },
        ],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'map-pricing-engine',
        title: 'Tính chiết khấu & VAT (PriceHelper.php → pkg/money/calculator.go)',
        summary:
          'Chuyển toán học tiền tệ từ float sang integer cents. CẢNH BÁO: đang thiếu mã khuyến mãi FLASH50!',
        level: 'code',
        status: 'partial',
        color: 'rose',
        notificationMessage:
          'CẢNH BÁO LỆCH LOGIC: `utils/PriceHelper.php` (A) ánh xạ sang `pkg/money/calculator.go` (B), nhưng bản Go chưa migrate nhánh mã giảm giá `FLASH50`!',
        sourcesA: [
          {
            path: 'utils/PriceHelper.php',
            kind: 'file',
            startLine: 4,
            endLine: 26,
            symbolName: 'PriceHelper::calculateDiscount & calculateVat',
          },
        ],
        targetsB: [
          {
            path: 'pkg/money/calculator.go',
            kind: 'file',
            startLine: 9,
            endLine: 34,
            symbolName: 'CalculateDiscountCents & CalculateVATCents',
          },
        ],
        flowSteps: [
          {
            id: 'fs-price-1',
            order: 1,
            title: 'Đổi kiểu tiền tệ float → int64 cents',
            description: 'Loại bỏ sai số dấu phẩy động của PHP float bằng đơn vị cents.',
            transformationType: 'pattern_shift',
            fromLabel: 'float $subtotal',
            toLabel: 'int64 subtotalCents',
          },
          {
            id: 'fs-price-2',
            order: 2,
            title: 'Đối chiếu danh sách mã giảm giá (Đang thiếu FLASH50)',
            description: 'Commit gần nhất ở A đã thêm FLASH50 nhưng chưa được đồng bộ sang B.',
            transformationType: 'rewrite',
            fromLabel: 'PriceHelper.php:15-17',
            toLabel: 'calculator.go:10-24 (Missing!)',
          },
        ],
        symbolLinks: [
          {
            id: 'sym-pr-fn-disc',
            kind: 'method',
            label: 'calculateDiscount() → CalculateDiscountCents()',
            color: 'violet',
            note: 'Hàm tính chiết khấu theo mã khuyến mãi.',
            sourceA: {
              path: 'utils/PriceHelper.php',
              line: 4,
              identifier: 'calculateDiscount',
            },
            targetsB: [
              {
                path: 'pkg/money/calculator.go',
                line: 10,
                identifier: 'CalculateDiscountCents',
              },
            ],
          },
          {
            id: 'sym-pr-var-sub',
            kind: 'variable',
            label: '$subtotal → subtotalCents',
            color: 'emerald',
            sourceA: {
              path: 'utils/PriceHelper.php',
              line: 4,
              identifier: '$subtotal',
            },
            targetsB: [
              {
                path: 'pkg/money/calculator.go',
                line: 10,
                identifier: 'subtotalCents',
              },
            ],
          },
          {
            id: 'sym-pr-var-code',
            kind: 'variable',
            label: '$code / $couponCode → code / couponCode',
            color: 'amber',
            sourceA: {
              path: 'utils/PriceHelper.php',
              line: 8,
              identifier: '$code',
            },
            targetsB: [
              {
                path: 'pkg/money/calculator.go',
                line: 11,
                identifier: 'code',
              },
            ],
          },
          {
            id: 'sym-pr-fn-vat',
            kind: 'method',
            label: 'calculateVat() → CalculateVATCents()',
            color: 'cyan',
            sourceA: {
              path: 'utils/PriceHelper.php',
              line: 21,
              identifier: 'calculateVat',
            },
            targetsB: [
              {
                path: 'pkg/money/calculator.go',
                line: 27,
                identifier: 'CalculateVATCents',
              },
            ],
          },
        ],
        createdAt: now,
        updatedAt: now,
      },
    ],
    comments: [
      {
        id: 'cmt-1',
        side: 'A',
        targetPath: 'utils/PriceHelper.php',
        targetKind: 'file',
        startLine: 15,
        endLine: 17,
        mappingId: 'map-pricing-engine',
        author: 'Minh TechLead',
        role: 'human',
        severity: 'warning',
        status: 'open',
        body: 'Commit mới bên PHP vừa bổ sung mã FLASH50 cho chiến dịch cuối năm. Nhớ báo team Go cập nhật gấp!',
        replies: [
          {
            id: 'rep-1',
            author: 'Lan Backend',
            body: 'Đã nhận, mình đang xem diff bên Go để bổ sung case FLASH50 = 5000 cents.',
            createdAt: now,
          },
        ],
        createdAt: now,
      },
      {
        id: 'cmt-2',
        side: 'B',
        targetPath: 'pkg/money/calculator.go',
        targetKind: 'file',
        startLine: 10,
        endLine: 24,
        mappingId: 'map-pricing-engine',
        author: 'Migration Review Agent',
        role: 'agent',
        severity: 'critical',
        status: 'open',
        body: 'Phát hiện thiếu nhánh `case "FLASH50"` so với `utils/PriceHelper.php` (A). Đơn hàng >= $250 nhập FLASH50 sẽ trả về 0 thay vì giảm $50.',
        replies: [],
        createdAt: now,
      },
      {
        id: 'cmt-3',
        side: 'B',
        targetPath: 'internal/middleware/jwt_middleware.go',
        targetKind: 'file',
        startLine: 44,
        endLine: 49,
        mappingId: 'map-auth-jwt',
        author: 'Security Review Agent',
        role: 'agent',
        severity: 'critical',
        status: 'open',
        body: '`verifySignedJWT` hiện đang trả về giá trị stub `42, "admin", true`. Cần thay bằng kiểm chứng chữ ký JWT thật trước khi merge.',
        replies: [],
        createdAt: now,
      },
      {
        id: 'cmt-4',
        side: 'A',
        targetPath: 'controllers/OrderController.php',
        targetKind: 'file',
        startLine: 10,
        endLine: 53,
        mappingId: 'map-order-create',
        author: 'An Architect',
        role: 'human',
        severity: 'info',
        status: 'resolved',
        body: 'Đã xác nhận tách luồng createOrder thành Handler + Service + DTO giúp tách biệt hoàn toàn transport và business logic.',
        replies: [],
        createdAt: now,
      },
    ],
    agentReviews: [
      {
        id: 'rev-seed-1',
        mappingId: 'map-pricing-engine',
        fileA: 'utils/PriceHelper.php',
        fileB: 'pkg/money/calculator.go',
        provider: 'mock',
        model: 'cross-lang-heuristic-v1',
        focus: 'full',
        equivalenceScore: 70,
        verdict: 'minor_gaps',
        executiveSummary:
          'Chuyển đổi sang int64 cents là bước cải tiến tốt, nhưng phát hiện 1 điểm lệch nghiệp vụ nghiêm trọng: mã khuyến mãi FLASH50 bên PHP chưa được port sang Go.',
        migrationFlowProof: [
          'Bước 1 (pattern_shift): float $subtotal (PHP) → int64 subtotalCents (Go) loại bỏ sai số làm tròn.',
          'Bước 2 (rewrite): WELCOME10 và VIP25 khớp công thức (10% và 25% tối đa $75 cho đơn >= $100).',
          'Bước 3 (gap): Thiếu hoàn toàn nhánh FLASH50 (đơn >= $250 giảm $50) so với bản PHP.',
        ],
        findingsA: [
          {
            id: 'f-seed-a1',
            side: 'A',
            severity: 'warning',
            category: 'logic',
            title: 'Có nhánh FLASH50 ở commit mới nhất bên A',
            detail: 'Dòng 15-17 xử lý mã FLASH50 nhưng chưa có unit test ràng buộc contract với service mới.',
            path: 'utils/PriceHelper.php',
            lineRange: [15, 17],
          },
        ],
        findingsB: [
          {
            id: 'f-seed-b1',
            side: 'B',
            severity: 'critical',
            category: 'logic',
            title: 'Thiếu case "FLASH50" trong CalculateDiscountCents',
            detail: 'Cần bổ sung: `case "FLASH50": if subtotalCents >= 25000 { return 5000 }` để đạt 100% tương đương nghiệp vụ.',
            path: 'pkg/money/calculator.go',
            lineRange: [10, 24],
          },
        ],
        createdAt: now,
      },
    ],
    traceHistory: [
      {
        id: 'trc-seed-1',
        type: 'milestone',
        side: 'B',
        title: 'Khởi tạo khung Go 1.23 Clean Architecture (Kiến trúc Mới)',
        detail:
          'Thiết lập tách lớp chuẩn: cmd/server, internal/handler, internal/service, internal/repository, internal/middleware, internal/dto và pkg/money thay thế mô hình PHP MVC nguyên khối.',
        author: 'Migration Architect',
        actorRole: 'human',
        color: 'violet',
        sourcePathA: 'controllers',
        targetPathB: 'internal/handler',
        mappingId: 'map-folder-controllers',
        gitBranchB: 'main',
        createdAt: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
      },
      {
        id: 'trc-seed-2',
        type: 'decision',
        side: 'BOTH',
        title: 'ADR-01: Tách OrderController::createOrder (1→3) sang Handler + Service + DTO',
        detail:
          'Quyết định loại bỏ mảng động $request của PHP, định nghĩa struct CreateOrderRequest rõ ràng và chuyển toàn bộ phép tính tiền tệ sang đơn vị int64 cents.',
        author: 'An Architect',
        actorRole: 'human',
        color: 'emerald',
        sourcePathA: 'controllers/OrderController.php',
        targetPathB: 'internal/service/order_service.go',
        mappingId: 'map-order-create',
        gitBranchB: 'main',
        createdAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
      },
      {
        id: 'trc-seed-3',
        type: 'decision',
        side: 'B',
        title: 'ADR-02: Chuyển xác thực từ PHP $_SESSION sang Stateless JWT Middleware',
        detail:
          'Thay cơ chế session server-side và base64 token bằng middleware RequireAuth + RequireAdmin gắn context.Context. Đang chờ hoàn thiện kiểm chứng chữ ký JWT thật.',
        author: 'Security Review Agent',
        actorRole: 'agent',
        color: 'blue',
        sourcePathA: 'controllers/AuthController.php',
        targetPathB: 'internal/middleware/jwt_middleware.go',
        mappingId: 'map-auth-jwt',
        gitBranchB: 'main',
        createdAt: new Date(Date.now() - 1000 * 60 * 65).toISOString(),
      },
      {
        id: 'trc-seed-4',
        type: 'agent_reviewed',
        side: 'BOTH',
        title: 'AI Agent phát hiện thiếu nhánh FLASH50 ở pkg/money/calculator.go',
        detail:
          'Đối chiếu PriceHelper.php (A) và calculator.go (B) đạt 70/100: bản Go đã chuyển int64 cents tốt nhưng chưa port mã khuyến mãi FLASH50 từ commit mới bên A.',
        author: 'AI Agent (cross-lang-heuristic-v1)',
        actorRole: 'agent',
        color: 'rose',
        sourcePathA: 'utils/PriceHelper.php',
        targetPathB: 'pkg/money/calculator.go',
        mappingId: 'map-pricing-engine',
        gitBranchB: 'main',
        score: 70,
        createdAt: new Date(Date.now() - 1000 * 60 * 20).toISOString(),
      },
    ],
  };

  return {
    aiSettings: {
      provider: 'mock',
      geminiModel: 'gemini-2.5-flash',
      openaiModel: 'gpt-4o-mini',
    },
    workspaces: {
      [demoWorkspace.project.id]: demoWorkspace,
    },
  };
}

let cachedStore: StoreSchema | null = null;

export function loadStore(): StoreSchema {
  if (cachedStore) return cachedStore;
  fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(storeFile)) {
    cachedStore = createDefaultDemoStore();
    saveStore(cachedStore);
    return cachedStore;
  }
  const raw = fs.readFileSync(storeFile, 'utf8');
  cachedStore = JSON.parse(raw) as StoreSchema;
  // Backfill traceHistory and symbolLinks for existing persisted workspaces
  let migrated = false;
  const fallbackDemo = createDefaultDemoStore();
  for (const [id, ws] of Object.entries(cachedStore.workspaces)) {
    if (!Array.isArray(ws.traceHistory)) {
      ws.traceHistory =
        id === 'demo-php-to-go'
          ? fallbackDemo.workspaces['demo-php-to-go'].traceHistory
          : [];
      migrated = true;
    }
    if (id === 'demo-php-to-go') {
      const seedMaps = fallbackDemo.workspaces['demo-php-to-go'].mappings;
      for (const m of ws.mappings) {
        if (!m.symbolLinks || m.symbolLinks.length === 0) {
          const seed = seedMaps.find((s) => s.id === m.id);
          if (seed?.symbolLinks?.length) {
            m.symbolLinks = seed.symbolLinks;
            migrated = true;
          }
        }
      }
    }
  }
  if (migrated) saveStore(cachedStore);
  return cachedStore;
}

export function saveStore(store: StoreSchema): void {
  cachedStore = store;
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(storeFile, JSON.stringify(store, null, 2), 'utf8');
}
