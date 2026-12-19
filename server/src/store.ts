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
        'Demo project comparing a migration from PHP 7.4 MVC Monolith (A) to Go 1.23 Clean Architecture (B) backed by real local Git repositories.',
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
        title: 'Split controllers/ → handler/ + service/ + middleware/',
        summary:
          'Monolithic PHP controllers/ folder decomposed into three Clean Architecture layers in Go.',
        level: 'folder',
        status: 'mapped',
        color: 'violet',
        notificationMessage:
          'Legacy folder `controllers/` (PHP) was restructured into 3 directories in B: `internal/handler`, `internal/service`, and `internal/middleware`.',
        sourcesA: [{ path: 'controllers', kind: 'folder', note: 'Fat MVC Controllers' }],
        targetsB: [
          { path: 'internal/handler', kind: 'folder', note: 'HTTP Transport Layer' },
          { path: 'internal/service', kind: 'folder', note: 'Domain Use-Cases' },
          { path: 'internal/middleware', kind: 'folder', note: 'Cross-cutting Auth/RBAC' },
        ],
        flowSteps: [
          {
            id: 'fs-1',
            order: 1,
            title: 'Extract HTTP Parsing & Status Codes',
            description: 'Move JSON decoding, header validation, and HTTP status mapping into internal/handler.',
            transformationType: 'extract_layer',
            fromLabel: 'controllers/*.php',
            toLabel: 'internal/handler/*.go',
          },
          {
            id: 'fs-2',
            order: 2,
            title: 'Isolate Pure Business Logic in Service',
            description: 'Extract order total calculation and cancellation rules into transport-agnostic OrderService.',
            transformationType: 'split',
            fromLabel: 'OrderController::createOrder',
            toLabel: 'service.OrderService',
          },
          {
            id: 'fs-3',
            order: 3,
            title: 'Convert Auth Checks to HTTP Middleware',
            description: 'Replace $_SESSION lookups and requireAdmin() with composable context.Context middleware.',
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
        title: 'Order Creation Flow (OrderController::createOrder → Handler + Service + DTO)',
        summary:
          'Splits a 45-line monolithic PHP controller method into explicit Go DTOs, HTTP Handler, and context-aware OrderService.',
        level: 'code',
        status: 'mapped',
        color: 'emerald',
        notificationMessage:
          'Method `OrderController::createOrder` (A: L10-53) splits across 3 targets in B: `order_handler.go` (HTTP), `order_service.go` (domain), and `order_dto.go` (contract).',
        sourcesA: [
          {
            path: 'controllers/OrderController.php',
            kind: 'file',
            startLine: 10,
            endLine: 53,
            symbolName: 'OrderController::createOrder',
            note: 'Validates, calculates totals, and writes DB in one method',
          },
        ],
        targetsB: [
          {
            path: 'internal/handler/order_handler.go',
            kind: 'file',
            startLine: 23,
            endLine: 52,
            symbolName: 'OrderHandler.CreateOrder',
            note: 'Reads userID from context + decodes DTO',
          },
          {
            path: 'internal/service/order_service.go',
            kind: 'file',
            startLine: 27,
            endLine: 67,
            symbolName: 'OrderService.CreateOrder',
            note: 'Validates items + computes cents + persists via repo',
          },
          {
            path: 'internal/dto/order_dto.go',
            kind: 'file',
            startLine: 9,
            endLine: 18,
            symbolName: 'CreateOrderRequest / Response',
            note: 'Explicit JSON request/response contract',
          },
        ],
        flowSteps: [
          {
            id: 'fs-oc-1',
            order: 1,
            title: 'Replace Untyped Array with Explicit DTO',
            description: 'Convert untyped PHP $request["items"] arrays into strongly typed CreateOrderRequest structs.',
            transformationType: 'extract_layer',
            fromLabel: 'array $request (PHP)',
            toLabel: 'dto.CreateOrderRequest (Go)',
          },
          {
            id: 'fs-oc-2',
            order: 2,
            title: 'Extract HTTP Transport Handler',
            description: 'Handler reads UserID from JWT context, maps domain errors to 422/500, and returns 201 Created.',
            transformationType: 'split',
            fromLabel: 'OrderController.php:10-20',
            toLabel: 'order_handler.go:23-52',
          },
          {
            id: 'fs-oc-3',
            order: 3,
            title: 'Move Pricing & Persistence into Service',
            description: 'Switch subtotal loop to integer int64 cents and emit structured logs via slog.',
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
            note: 'Monolithic PHP method split into HTTP Handler + Domain Service in Go.',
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
                note: 'HTTP Transport layer',
              },
              {
                path: 'internal/service/order_service.go',
                line: 28,
                identifier: 'CreateOrder',
                note: 'Core domain logic layer',
              },
            ],
          },
          {
            id: 'sym-oc-var-userid',
            kind: 'variable',
            label: '$userId → userID (JWT Context)',
            color: 'blue',
            note: 'Replaces $_SESSION["user_id"] with context.Value(middleware.UserIDKey).',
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
            note: 'Replaces dynamic PHP $request array with strongly typed JSON DTO struct.',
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
            note: 'Line-item structure (sku, quantity, unit_price → UnitPriceCents).',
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
            note: 'Migrated from floating-point dollars to deterministic integer cents.',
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
            note: 'Promotional coupon code passed into the discount calculator.',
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
            note: 'Discount amount computed via PriceHelper → money.CalculateDiscountCents.',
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
            note: '10% VAT calculated on post-discount subtotal.',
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
            note: 'Final payable total persisted to SQL and returned in DTO response.',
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
            note: 'Associative PHP array payload replaced by strongly typed CreateOrderParams struct.',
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
            note: 'Serialized response containing order_id, total/total_cents, and status.',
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
        title: 'Authentication & RBAC (AuthController → AuthHandler + JWT Middleware)',
        summary:
          'Migrates legacy PHP Session + base64 tokens to stateless Bearer JWT Middleware in Go.',
        level: 'code',
        status: 'review_needed',
        color: 'blue',
        notificationMessage:
          'Login & RBAC in `AuthController.php` (A) split into `auth_handler.go` (login) and `jwt_middleware.go` (RBAC) in B. Review required on `verifySignedJWT` stub!',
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
            title: 'Move Login Endpoint to AuthHandler',
            description: 'Standardize JSON request decoding and remove global $_SESSION state.',
            transformationType: 'rewrite',
            fromLabel: 'AuthController::login',
            toLabel: 'AuthHandler.Login',
          },
          {
            id: 'fs-auth-2',
            order: 2,
            title: 'Extract RBAC Guard to HTTP Middleware',
            description: 'Replace die() inside requireAdmin with RESTful 403 middleware.',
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
            note: 'PHP controller refactored into AuthHandler struct with injected tokenSecret.',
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
            note: 'Login action rewritten as a standard Go http.HandlerFunc returning JSON.',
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
            note: 'Explicit JSON request struct replacing untyped $request["email"].',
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
            note: 'Upgrades unsigned base64_encode token to Bearer JWT verified in RequireAuth.',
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
                note: 'Strips Bearer prefix from Authorization header',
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
            note: 'Replaces $_SESSION checks with stateless JWT verification injected into context.Context.',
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
                note: 'Bearer JWT authentication middleware',
              },
              {
                path: 'internal/middleware/jwt_middleware.go',
                line: 48,
                identifier: 'verifySignedJWT',
                note: 'WARNING: currently hardcoded to return 42, "admin", true!',
              },
            ],
          },
          {
            id: 'sym-auth-var-userid',
            kind: 'variable',
            label: "$_SESSION['user_id'] → UserIDKey / userID",
            color: 'blue',
            note: 'Stores authenticated user ID in request context instead of PHP session.',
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
            note: 'Propagates role claim via context for downstream RequireAdmin checks.',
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
            note: 'Replaces die(json_encode(...)) with proper HTTP 403 middleware.',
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
        title: 'Order Persistence & Transactions (models/Order.php → order_repo.go)',
        summary:
          'Migrates static ActiveRecord PDO calls to an interface-backed SQL Repository with context cancellation.',
        level: 'file',
        status: 'mapped',
        color: 'amber',
        notificationMessage:
          'File `models/Order.php` (A) maps 1:1 to `internal/repository/order_repo.go` (B) using the Repository Interface pattern.',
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
            title: 'Introduce OrderRepository Interface',
            description: 'Invert dependency so OrderService stays decoupled from SQL drivers.',
            transformationType: 'extract_layer',
            fromLabel: 'static Order::*',
            toLabel: 'type OrderRepository interface',
          },
          {
            id: 'fs-db-2',
            order: 2,
            title: 'Port PDO Transaction to database/sql BeginTx',
            description: 'Use defer tx.Rollback() and PostgreSQL RETURNING id for safe inserts.',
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
            note: 'Ports PDO beginTransaction/commit to BeginTx + defer tx.Rollback().',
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
        title: 'Discount & VAT Engine (PriceHelper.php → pkg/money/calculator.go)',
        summary:
          'Migrates currency math from float to integer cents. WARNING: FLASH50 coupon branch is missing in Go!',
        level: 'code',
        status: 'partial',
        color: 'rose',
        notificationMessage:
          'LOGIC PARITY GAP: `utils/PriceHelper.php` (A) maps to `pkg/money/calculator.go` (B), but the Go version is missing the `FLASH50` coupon rule!',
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
            title: 'Switch Currency Type from float to int64 Cents',
            description: 'Eliminate PHP floating-point rounding drift using deterministic integer cents.',
            transformationType: 'pattern_shift',
            fromLabel: 'float $subtotal',
            toLabel: 'int64 subtotalCents',
          },
          {
            id: 'fs-price-2',
            order: 2,
            title: 'Verify Coupon Parity (Missing FLASH50)',
            description: 'Recent commit in A added FLASH50 ($50 off >= $250) which has not been ported to B yet.',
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
            note: 'Calculates promotional discount based on coupon code.',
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
        author: 'Alex TechLead',
        role: 'human',
        severity: 'warning',
        status: 'open',
        body: 'The latest commit in PHP added the FLASH50 promo code for the seasonal campaign. Make sure the Go team ports this rule!',
        replies: [
          {
            id: 'rep-1',
            author: 'Sam Backend',
            body: 'Got it — checking the Go diff now to add `case "FLASH50"` returning 5000 cents.',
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
        body: 'Missing `case "FLASH50"` branch compared to `utils/PriceHelper.php` (A). Orders >= $250 using FLASH50 will return 0 instead of a $50 discount.',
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
        body: '`verifySignedJWT` currently returns stubbed values `42, "admin", true`. Replace with real cryptographic JWT verification before release.',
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
        author: 'Jordan Architect',
        role: 'human',
        severity: 'info',
        status: 'resolved',
        body: 'Confirmed decomposition of createOrder into Handler + Service + DTO cleanly separates HTTP transport from business logic.',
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
          'Switching to int64 cents is a strong improvement, but 1 critical parity gap was found: the FLASH50 promo code from PHP has not been ported to Go.',
        migrationFlowProof: [
          'Step 1 (pattern_shift): float $subtotal (PHP) → int64 subtotalCents (Go) eliminates floating-point rounding drift.',
          'Step 2 (rewrite): WELCOME10 and VIP25 match legacy rules (10% off, and 25% capped at $75 for orders >= $100).',
          'Step 3 (gap): Missing FLASH50 branch ($50 off orders >= $250) present in legacy PHP.',
        ],
        findingsA: [
          {
            id: 'f-seed-a1',
            side: 'A',
            severity: 'warning',
            category: 'logic',
            title: 'FLASH50 branch exists in latest commit on Side A',
            detail: 'Lines 15-17 handle FLASH50, but lack a shared contract test ensuring parity with the new Go service.',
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
            title: 'Missing case "FLASH50" in CalculateDiscountCents',
            detail: 'Add `case "FLASH50": if subtotalCents >= 25000 { return 5000 }` to achieve 100% business parity.',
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
        title: 'Initialized Go 1.23 Clean Architecture Scaffold',
        detail:
          'Established layered package boundaries: cmd/server, internal/handler, internal/service, internal/repository, internal/middleware, internal/dto, and pkg/money replacing the monolithic PHP MVC layout.',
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
        title: 'ADR-01: Split OrderController::createOrder (1→3) into Handler + Service + DTO',
        detail:
          'Replaced untyped PHP $request arrays with explicit CreateOrderRequest structs and standardized all currency calculations onto deterministic int64 cents.',
        author: 'Jordan Architect',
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
        title: 'ADR-02: Migrate PHP $_SESSION Auth to Stateless JWT Middleware',
        detail:
          'Replaced server-side sessions and unsigned base64 tokens with RequireAuth + RequireAdmin context.Context middleware. Pending real JWT signature verification.',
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
        title: 'AI Agent flagged missing FLASH50 branch in pkg/money/calculator.go',
        detail:
          'Compared PriceHelper.php (A) vs calculator.go (B) scoring 70/100: integer cents refactor is solid, but FLASH50 coupon parity is missing.',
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
