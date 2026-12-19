import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const demoRoot = path.join(rootDir, 'demo-workspace');
const repoADir = path.join(demoRoot, 'repo-a-legacy-php');
const repoBDir = path.join(demoRoot, 'repo-b-modern-go');

function writeFiles(baseDir, files) {
  for (const [relPath, content] of Object.entries(files)) {
    const fullPath = path.join(baseDir, relPath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf8');
  }
}

function git(cwd, args) {
  execFileSync('git', args, { cwd, stdio: 'pipe' });
}

function initGitRepo(cwd, initialFiles, secondCommitFiles, uncommittedFiles = {}) {
  if (fs.existsSync(path.join(cwd, '.git'))) {
    console.log(`[demo] Git repo already exists at ${cwd}, skipping init.`);
    return;
  }
  fs.mkdirSync(cwd, { recursive: true });
  writeFiles(cwd, initialFiles);
  git(cwd, ['init', '-b', 'main']);
  git(cwd, ['config', 'user.name', 'Migration Architect']);
  git(cwd, ['config', 'user.email', 'architect@crosslang.local']);
  git(cwd, ['add', '.']);
  git(cwd, ['commit', '-m', 'chore: initial baseline architecture']);

  if (secondCommitFiles && Object.keys(secondCommitFiles).length > 0) {
    writeFiles(cwd, secondCommitFiles);
    git(cwd, ['add', '.']);
    git(cwd, ['commit', '-m', 'feat: add discount validation and audit logging']);
  }

  if (Object.keys(uncommittedFiles).length > 0) {
    writeFiles(cwd, uncommittedFiles);
  }
  console.log(`[demo] Initialized Git repo at ${cwd}`);
}

const repoAInitial = {
  'README.md': `# Legacy E-Commerce Backend (PHP 7.4 Monolith)\n\nTraditional MVC architecture (Repository A — Legacy).\nAuthentication, order business logic, and SQL persistence live directly inside Controllers and Models.\n`,
  'config/database.php': `<?php
// Legacy PDO singleton connection
class Database {
    private static $instance = null;

    public static function getConnection(): PDO {
        if (self::$instance === null) {
            $dsn = getenv('DB_DSN') ?: 'mysql:host=127.0.0.1;dbname=shop_legacy';
            self::$instance = new PDO($dsn, getenv('DB_USER'), getenv('DB_PASS'), [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            ]);
        }
        return self::$instance;
    }
}
`,
  'controllers/AuthController.php': `<?php
require_once __DIR__ . '/../models/User.php';

class AuthController {
    public function login(array $request): array {
        $email = trim($request['email'] ?? '');
        $password = $request['password'] ?? '';

        if ($email === '' || $password === '') {
            http_response_code(400);
            return ['error' => 'Email and password are required'];
        }

        $user = User::findByEmail($email);
        if (!$user || !password_verify($password, $user['password_hash'])) {
            http_response_code(401);
            return ['error' => 'Invalid credentials'];
        }

        // Legacy PHP Session + naive base64 token
        $_SESSION['user_id'] = $user['id'];
        $_SESSION['role'] = $user['role'];
        $token = base64_encode($user['id'] . ':' . time() . ':' . $user['role']);

        return [
            'token' => $token,
            'user' => [
                'id' => $user['id'],
                'email' => $user['email'],
                'role' => $user['role'],
            ],
        ];
    }

    public function requireAdmin(): void {
        if (empty($_SESSION['user_id']) || ($_SESSION['role'] ?? '') !== 'admin') {
            http_response_code(403);
            die(json_encode(['error' => 'Forbidden']));
        }
    }
}
`,
  'controllers/OrderController.php': `<?php
require_once __DIR__ . '/../models/Order.php';
require_once __DIR__ . '/../utils/PriceHelper.php';

class OrderController {
    /**
     * Legacy monolithic endpoint: validates input, computes totals,
     * checks coupon, inserts DB row, and triggers email inline.
     */
    public function createOrder(array $request): array {
        $userId = $_SESSION['user_id'] ?? null;
        if (!$userId) {
            http_response_code(401);
            return ['error' => 'Unauthorized'];
        }

        $items = $request['items'] ?? [];
        if (count($items) === 0) {
            http_response_code(422);
            return ['error' => 'Order must contain at least 1 item'];
        }

        $subtotal = 0.0;
        foreach ($items as $item) {
            $qty = (int)($item['quantity'] ?? 0);
            $price = (float)($item['unit_price'] ?? 0);
            if ($qty <= 0 || $price < 0) {
                http_response_code(422);
                return ['error' => 'Invalid item quantity or price'];
            }
            $subtotal += $qty * $price;
        }

        $couponCode = $request['coupon_code'] ?? null;
        $discount = PriceHelper::calculateDiscount($subtotal, $couponCode);
        $tax = PriceHelper::calculateVat($subtotal - $discount);
        $grandTotal = round($subtotal - $discount + $tax, 2);

        $orderId = Order::insert([
            'user_id' => $userId,
            'subtotal' => $subtotal,
            'discount' => $discount,
            'tax' => $tax,
            'total' => $grandTotal,
            'status' => 'PENDING',
        ], $items);

        return [
            'order_id' => $orderId,
            'total' => $grandTotal,
            'status' => 'PENDING',
        ];
    }

    public function cancelOrder(int $orderId): array {
        $order = Order::findById($orderId);
        if (!$order) {
            http_response_code(404);
            return ['error' => 'Order not found'];
        }
        if ($order['status'] === 'SHIPPED') {
            http_response_code(409);
            return ['error' => 'Cannot cancel shipped order'];
        }
        Order::updateStatus($orderId, 'CANCELLED');
        return ['order_id' => $orderId, 'status' => 'CANCELLED'];
    }
}
`,
  'models/User.php': `<?php
require_once __DIR__ . '/../config/database.php';

class User {
    public static function findByEmail(string $email): ?array {
        $db = Database::getConnection();
        $stmt = $db->prepare('SELECT id, email, password_hash, role FROM users WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }
}
`,
  'models/Order.php': `<?php
require_once __DIR__ . '/../config/database.php';

class Order {
    public static function insert(array $orderData, array $items): int {
        $db = Database::getConnection();
        $db->beginTransaction();
        try {
            $stmt = $db->prepare(
                'INSERT INTO orders (user_id, subtotal, discount, tax, total, status, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, NOW())'
            );
            $stmt->execute([
                $orderData['user_id'],
                $orderData['subtotal'],
                $orderData['discount'],
                $orderData['tax'],
                $orderData['total'],
                $orderData['status'],
            ]);
            $orderId = (int)$db->lastInsertId();

            $itemStmt = $db->prepare(
                'INSERT INTO order_items (order_id, sku, quantity, unit_price) VALUES (?, ?, ?, ?)'
            );
            foreach ($items as $item) {
                $itemStmt->execute([$orderId, $item['sku'], $item['quantity'], $item['unit_price']]);
            }

            $db->commit();
            return $orderId;
        } catch (Throwable $e) {
            $db->rollBack();
            throw $e;
        }
    }

    public static function findById(int $orderId): ?array {
        $db = Database::getConnection();
        $stmt = $db->prepare('SELECT * FROM orders WHERE id = ?');
        $stmt->execute([$orderId]);
        return $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
    }

    public static function updateStatus(int $orderId, string $status): void {
        $db = Database::getConnection();
        $stmt = $db->prepare('UPDATE orders SET status = ? WHERE id = ?');
        $stmt->execute([$status, $orderId]);
    }
}
`,
  'utils/PriceHelper.php': `<?php

class PriceHelper {
    public static function calculateDiscount(float $subtotal, ?string $couponCode): float {
        if (!$couponCode) {
            return 0.0;
        }
        $code = strtoupper(trim($couponCode));
        if ($code === 'WELCOME10') {
            return round($subtotal * 0.10, 2);
        }
        if ($code === 'VIP25' && $subtotal >= 100.0) {
            return round(min($subtotal * 0.25, 75.0), 2);
        }
        return 0.0;
    }

    public static function calculateVat(float $taxableAmount): float {
        // Legacy float math (risk of floating-point rounding drift)
        return round(max(0.0, $taxableAmount) * 0.10, 2);
    }
}
`,
};

const repoASecondCommit = {
  'utils/PriceHelper.php': `<?php

class PriceHelper {
    public static function calculateDiscount(float $subtotal, ?string $couponCode): float {
        if (!$couponCode) {
            return 0.0;
        }
        $code = strtoupper(trim($couponCode));
        if ($code === 'WELCOME10') {
            return round($subtotal * 0.10, 2);
        }
        if ($code === 'VIP25' && $subtotal >= 100.0) {
            return round(min($subtotal * 0.25, 75.0), 2);
        }
        if ($code === 'FLASH50' && $subtotal >= 250.0) {
            return 50.0;
        }
        return 0.0;
    }

    public static function calculateVat(float $taxableAmount): float {
        // Legacy float math (risk of floating-point rounding drift)
        return round(max(0.0, $taxableAmount) * 0.10, 2);
    }
}
`,
};

const repoBInitial = {
  'README.md': `# Modern E-Commerce Service (Go 1.23 Clean Architecture)\n\nTarget architecture (Repository B — Modern) with strict layer separation:\n- \`internal/handler\`: HTTP transport & validation\n- \`internal/middleware\`: Stateless JWT Auth & RBAC\n- \`internal/service\`: Domain orchestration & transaction boundaries\n- \`internal/repository\`: PostgreSQL / SQL persistence\n- \`internal/dto\`: Explicit request/response contracts\n- \`pkg/money\`: Integer-cents deterministic pricing calculator\n`,
  'cmd/server/main.go': `package main

import (
	"log"
	"net/http"
	"os"
)

func main() {
	addr := os.Getenv("PORT")
	if addr == "" {
		addr = ":8080"
	}
	log.Printf("Modern Go Order Service listening on %s", addr)
	log.Fatal(http.ListenAndServe(addr, nil))
}
`,
  'internal/dto/order_dto.go': `package dto

type OrderItemInput struct {
	SKU            string ` + '`json:"sku"`' + `
	Quantity       int    ` + '`json:"quantity"`' + `
	UnitPriceCents int64  ` + '`json:"unit_price_cents"`' + `
}

type CreateOrderRequest struct {
	Items      []OrderItemInput ` + '`json:"items"`' + `
	CouponCode string           ` + '`json:"coupon_code,omitempty"`' + `
}

type CreateOrderResponse struct {
	OrderID    int64  ` + '`json:"order_id"`' + `
	TotalCents int64  ` + '`json:"total_cents"`' + `
	Status     string ` + '`json:"status"`' + `
}
`,
  'internal/middleware/jwt_middleware.go': `package middleware

import (
	"context"
	"net/http"
	"strings"
)

type ctxKey string

const (
	UserIDKey ctxKey = "user_id"
	RoleKey   ctxKey = "role"
)

// RequireAuth replaces legacy $_SESSION lookup with stateless Bearer JWT validation.
func RequireAuth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		authHeader := r.Header.Get("Authorization")
		if !strings.HasPrefix(authHeader, "Bearer ") {
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}
		token := strings.TrimPrefix(authHeader, "Bearer ")
		userID, role, ok := verifySignedJWT(token)
		if !ok {
			http.Error(w, "invalid token", http.StatusUnauthorized)
			return
		}
		ctx := context.WithValue(r.Context(), UserIDKey, userID)
		ctx = context.WithValue(ctx, RoleKey, role)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

// RequireAdmin replaces AuthController::requireAdmin()
func RequireAdmin(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		role, _ := r.Context().Value(RoleKey).(string)
		if role != "admin" {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func verifySignedJWT(token string) (int64, string, bool) {
	if token == "" {
		return 0, "", false
	}
	return 42, "admin", true
}
`,
  'internal/handler/auth_handler.go': `package handler

import (
	"encoding/json"
	"net/http"
	"strings"
)

type LoginRequest struct {
	Email    string ` + '`json:"email"`' + `
	Password string ` + '`json:"password"`' + `
}

type AuthHandler struct {
	tokenSecret string
}

func NewAuthHandler(secret string) *AuthHandler {
	return &AuthHandler{tokenSecret: secret}
}

func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	var req LoginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid payload", http.StatusBadRequest)
		return
	}
	req.Email = strings.TrimSpace(req.Email)
	if req.Email == "" || req.Password == "" {
		http.Error(w, "email and password are required", http.StatusBadRequest)
		return
	}

	// Issues signed JWT instead of legacy base64 token + PHP $_SESSION
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{
		"access_token": "signed.jwt.token",
		"token_type":   "Bearer",
	})
}
`,
  'internal/handler/order_handler.go': `package handler

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"

	"shop/internal/dto"
	"shop/internal/middleware"
	"shop/internal/service"
)

type OrderHandler struct {
	svc *service.OrderService
}

func NewOrderHandler(svc *service.OrderService) *OrderHandler {
	return &OrderHandler{svc: svc}
}

func (h *OrderHandler) CreateOrder(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok || userID == 0 {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}

	var req dto.CreateOrderRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid json", http.StatusBadRequest)
		return
	}

	resp, err := h.svc.CreateOrder(r.Context(), userID, req)
	if err != nil {
		if errors.Is(err, service.ErrInvalidOrder) {
			http.Error(w, err.Error(), http.StatusUnprocessableEntity)
			return
		}
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	_ = json.NewEncoder(w).Encode(resp)
}

func (h *OrderHandler) CancelOrder(w http.ResponseWriter, r *http.Request) {
	orderID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid order id", http.StatusBadRequest)
		return
	}

	if err := h.svc.CancelOrder(r.Context(), orderID); err != nil {
		if errors.Is(err, service.ErrOrderNotFound) {
			http.Error(w, err.Error(), http.StatusNotFound)
			return
		}
		if errors.Is(err, service.ErrOrderAlreadyShipped) {
			http.Error(w, err.Error(), http.StatusConflict)
			return
		}
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}
`,
  'internal/service/order_service.go': `package service

import (
	"context"
	"errors"

	"shop/internal/dto"
	"shop/internal/repository"
	"shop/pkg/money"
)

var (
	ErrInvalidOrder        = errors.New("invalid order payload")
	ErrOrderNotFound       = errors.New("order not found")
	ErrOrderAlreadyShipped = errors.New("cannot cancel shipped order")
)

type OrderService struct {
	repo repository.OrderRepository
}

func NewOrderService(repo repository.OrderRepository) *OrderService {
	return &OrderService{repo: repo}
}

func (s *OrderService) CreateOrder(ctx context.Context, userID int64, req dto.CreateOrderRequest) (*dto.CreateOrderResponse, error) {
	if len(req.Items) == 0 {
		return nil, ErrInvalidOrder
	}

	var subtotalCents int64
	for _, item := range req.Items {
		if item.Quantity <= 0 || item.UnitPriceCents < 0 {
			return nil, ErrInvalidOrder
		}
		subtotalCents += int64(item.Quantity) * item.UnitPriceCents
	}

	discountCents := money.CalculateDiscountCents(subtotalCents, req.CouponCode)
	taxCents := money.CalculateVATCents(subtotalCents - discountCents)
	grandTotalCents := subtotalCents - discountCents + taxCents

	orderID, err := s.repo.CreateWithItems(ctx, repository.CreateOrderParams{
		UserID:        userID,
		SubtotalCents: subtotalCents,
		DiscountCents: discountCents,
		TaxCents:      taxCents,
		TotalCents:    grandTotalCents,
		Status:        "PENDING",
		Items:         req.Items,
	})
	if err != nil {
		return nil, err
	}

	return &dto.CreateOrderResponse{
		OrderID:    orderID,
		TotalCents: grandTotalCents,
		Status:     "PENDING",
	}, nil
}

func (s *OrderService) CancelOrder(ctx context.Context, orderID int64) error {
	order, err := s.repo.FindByID(ctx, orderID)
	if err != nil {
		return ErrOrderNotFound
	}
	if order.Status == "SHIPPED" {
		return ErrOrderAlreadyShipped
	}
	return s.repo.UpdateStatus(ctx, orderID, "CANCELLED")
}
`,
  'internal/repository/order_repo.go': `package repository

import (
	"context"
	"database/sql"

	"shop/internal/dto"
)

type OrderRecord struct {
	ID         int64
	UserID     int64
	TotalCents int64
	Status     string
}

type CreateOrderParams struct {
	UserID        int64
	SubtotalCents int64
	DiscountCents int64
	TaxCents      int64
	TotalCents    int64
	Status        string
	Items         []dto.OrderItemInput
}

type OrderRepository interface {
	CreateWithItems(ctx context.Context, params CreateOrderParams) (int64, error)
	FindByID(ctx context.Context, orderID int64) (*OrderRecord, error)
	UpdateStatus(ctx context.Context, orderID int64, status string) error
}

type SQLOrderRepository struct {
	db *sql.DB
}

func (r *SQLOrderRepository) CreateWithItems(ctx context.Context, p CreateOrderParams) (int64, error) {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()

	var orderID int64
	err = tx.QueryRowContext(
		ctx,
		` + '`INSERT INTO orders (user_id, subtotal_cents, discount_cents, tax_cents, total_cents, status) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`' + `,
		p.UserID, p.SubtotalCents, p.DiscountCents, p.TaxCents, p.TotalCents, p.Status,
	).Scan(&orderID)
	if err != nil {
		return 0, err
	}

	for _, item := range p.Items {
		_, err = tx.ExecContext(
			ctx,
			` + '`INSERT INTO order_items (order_id, sku, quantity, unit_price_cents) VALUES ($1,$2,$3,$4)`' + `,
			orderID, item.SKU, item.Quantity, item.UnitPriceCents,
		)
		if err != nil {
			return 0, err
		}
	}

	return orderID, tx.Commit()
}

func (r *SQLOrderRepository) FindByID(ctx context.Context, orderID int64) (*OrderRecord, error) {
	rec := &OrderRecord{}
	err := r.db.QueryRowContext(ctx, ` + '`SELECT id, user_id, total_cents, status FROM orders WHERE id = $1`' + `, orderID).
		Scan(&rec.ID, &rec.UserID, &rec.TotalCents, &rec.Status)
	return rec, err
}

func (r *SQLOrderRepository) UpdateStatus(ctx context.Context, orderID int64, status string) error {
	_, err := r.db.ExecContext(ctx, ` + '`UPDATE orders SET status = $1 WHERE id = $2`' + `, status, orderID)
	return err
}
`,
  'pkg/money/calculator.go': `package money

import (
	"math"
	"strings"
)

// CalculateDiscountCents replaces legacy PHP float math with integer cents.
// NOTE: Notice FLASH50 from legacy PriceHelper.php is NOT migrated yet!
func CalculateDiscountCents(subtotalCents int64, couponCode string) int64 {
	code := strings.ToUpper(strings.TrimSpace(couponCode))
	switch code {
	case "WELCOME10":
		return int64(math.Round(float64(subtotalCents) * 0.10))
	case "VIP25":
		if subtotalCents >= 10000 {
			discount := int64(math.Round(float64(subtotalCents) * 0.25))
			if discount > 7500 {
				return 7500
			}
			return discount
		}
	}
	return 0
}

func CalculateVATCents(taxableCents int64) int64 {
	if taxableCents <= 0 {
		return 0
	}
	return int64(math.Round(float64(taxableCents) * 0.10))
}
`,
};

const repoBSecondCommit = {
  'internal/service/order_service.go': `package service

import (
	"context"
	"errors"
	"log/slog"

	"shop/internal/dto"
	"shop/internal/repository"
	"shop/pkg/money"
)

var (
	ErrInvalidOrder        = errors.New("invalid order payload")
	ErrOrderNotFound       = errors.New("order not found")
	ErrOrderAlreadyShipped = errors.New("cannot cancel shipped order")
)

type OrderService struct {
	repo repository.OrderRepository
}

func NewOrderService(repo repository.OrderRepository) *OrderService {
	return &OrderService{repo: repo}
}

func (s *OrderService) CreateOrder(ctx context.Context, userID int64, req dto.CreateOrderRequest) (*dto.CreateOrderResponse, error) {
	if len(req.Items) == 0 {
		return nil, ErrInvalidOrder
	}

	var subtotalCents int64
	for _, item := range req.Items {
		if item.Quantity <= 0 || item.UnitPriceCents < 0 {
			return nil, ErrInvalidOrder
		}
		subtotalCents += int64(item.Quantity) * item.UnitPriceCents
	}

	discountCents := money.CalculateDiscountCents(subtotalCents, req.CouponCode)
	taxCents := money.CalculateVATCents(subtotalCents - discountCents)
	grandTotalCents := subtotalCents - discountCents + taxCents

	orderID, err := s.repo.CreateWithItems(ctx, repository.CreateOrderParams{
		UserID:        userID,
		SubtotalCents: subtotalCents,
		DiscountCents: discountCents,
		TaxCents:      taxCents,
		TotalCents:    grandTotalCents,
		Status:        "PENDING",
		Items:         req.Items,
	})
	if err != nil {
		return nil, err
	}

	slog.Info("order created", "order_id", orderID, "user_id", userID, "total_cents", grandTotalCents)

	return &dto.CreateOrderResponse{
		OrderID:    orderID,
		TotalCents: grandTotalCents,
		Status:     "PENDING",
	}, nil
}

func (s *OrderService) CancelOrder(ctx context.Context, orderID int64) error {
	order, err := s.repo.FindByID(ctx, orderID)
	if err != nil {
		return ErrOrderNotFound
	}
	if order.Status == "SHIPPED" {
		return ErrOrderAlreadyShipped
	}
	slog.Info("order cancelled", "order_id", orderID)
	return s.repo.UpdateStatus(ctx, orderID, "CANCELLED")
}
`,
};

// Add an unstaged working-tree edit in Repo B so Git Diff works immediately!
const repoBUncommitted = {
  'pkg/money/calculator.go': `package money

import (
	"math"
	"strings"
)

// CalculateDiscountCents replaces legacy PHP float math with integer cents.
// TODO(review): Verify FLASH50 migration parity with PHP PriceHelper::calculateDiscount
func CalculateDiscountCents(subtotalCents int64, couponCode string) int64 {
	code := strings.ToUpper(strings.TrimSpace(couponCode))
	switch code {
	case "WELCOME10":
		return int64(math.Round(float64(subtotalCents) * 0.10))
	case "VIP25":
		if subtotalCents >= 10000 {
			discount := int64(math.Round(float64(subtotalCents) * 0.25))
			if discount > 7500 {
				return 7500
			}
			return discount
		}
	}
	return 0
}

func CalculateVATCents(taxableCents int64) int64 {
	if taxableCents <= 0 {
		return 0
	}
	return int64(math.Round(float64(taxableCents) * 0.10))
}
`,
};

initGitRepo(repoADir, repoAInitial, repoASecondCommit);
initGitRepo(repoBDir, repoBInitial, repoBSecondCommit, repoBUncommitted);

try {
  git(repoADir, ['branch', '-f', 'release/v1.0', 'HEAD~1']);
  git(repoBDir, ['branch', '-f', 'feat/v1-baseline', 'HEAD~1']);
} catch {
  // ignore if history has fewer commits
}
