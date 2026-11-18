package main

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"math"
	"os"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type orderError struct {
	status  int
	message string
}

func (e *orderError) Error() string { return e.message }

func createOrderHandler(c *gin.Context) {
	var req OrderRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(400, gin.H{"error": "กรุณาระบุอีเมลและรายการสินค้าที่มีจำนวนเป็นบวก (ไม่เกิน 100 รายการ)"})
		return
	}
	order, err := placeOrder(DB, c.MustGet("user_id").(int), req)
	if err != nil {
		var inputErr *orderError
		if errors.As(err, &inputErr) {
			c.JSON(inputErr.status, gin.H{"error": inputErr.message})
		} else {
			c.JSON(500, gin.H{"error": "ไม่สามารถบันทึกคำสั่งซื้อได้"})
		}
		return
	}
	c.JSON(201, gin.H{"message": "สร้างคำสั่งซื้อแล้ว รอการตรวจสอบการชำระเงิน", "order_id": order.ID, "total_price": order.TotalPrice, "status": order.Status, "expires_at": order.ExpiresAt})
}

// Stock is reserved for pending orders. Lock in ID order to avoid deadlocks
// when concurrent carts contain the same products in different orders.
func placeOrder(db *gorm.DB, userID int, req OrderRequest) (Order, error) {
	order := Order{UserID: userID, Status: "pending", DeliveryEmail: req.DeliveryEmail, CouponUsed: strings.TrimSpace(req.CouponCode)}
	quantities := make(map[int]int)
	if len(req.Items) == 0 || len(req.Items) > 100 {
		return order, &orderError{400, "รายการสินค้าไม่ถูกต้อง"}
	}
	for _, item := range req.Items {
		if item.ProductID <= 0 || item.Quantity <= 0 || item.Quantity > 10000 {
			return order, &orderError{400, "จำนวนสินค้าไม่ถูกต้อง"}
		}
		quantities[item.ProductID] += item.Quantity
		if quantities[item.ProductID] > 10000 {
			return order, &orderError{400, "จำนวนสินค้าเกินกำหนด"}
		}
	}
	ids := make([]int, 0, len(quantities))
	for id := range quantities {
		ids = append(ids, id)
	}
	sort.Ints(ids)
	err := db.Transaction(func(tx *gorm.DB) error {
		discount := 0.0
		if order.CouponUsed != "" {
			var coupon Coupon
			if err := tx.Where("code = ?", order.CouponUsed).First(&coupon).Error; err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					return &orderError{400, "โค้ดส่วนลดไม่ถูกต้อง"}
				}
				return err
			}
			if coupon.Discount < 0 || coupon.Discount > 100 || math.IsNaN(coupon.Discount) || math.IsInf(coupon.Discount, 0) {
				return &orderError{400, "ส่วนลดไม่ถูกต้อง"}
			}
			discount = coupon.Discount / 100
		}
		items := make([]OrderItem, 0, len(ids))
		for _, id := range ids {
			var product Product
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&product, id).Error; err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					return &orderError{404, "ไม่พบสินค้า"}
				}
				return err
			}
			quantity := quantities[id]
			if !product.IsActive || product.StockQuantity < quantity {
				return &orderError{400, fmt.Sprintf("สินค้า %s ปิดขายหรือสต็อกไม่เพียงพอ", product.Name)}
			}
			if product.Price < 0 || math.IsNaN(product.Price) || math.IsInf(product.Price, 0) || product.DiscountPercent < 0 || product.DiscountPercent > 100 {
				return &orderError{400, "ราคาสินค้าไม่ถูกต้อง"}
			}
			price := math.Round(product.Price*(1-float64(product.DiscountPercent)/100)*(1-discount)*100) / 100
			order.TotalPrice += price * float64(quantity)
			items = append(items, OrderItem{ProductID: id, Quantity: quantity, PriceAtTimeOfPurchase: price})
			if err := tx.Model(&product).Update("stock_quantity", product.StockQuantity-quantity).Error; err != nil {
				return err
			}
		}
		order.TotalPrice = math.Round(order.TotalPrice*100) / 100
		if _, valid := paymentAmountMinor(order.TotalPrice); !valid {
			return &orderError{400, "ยอดรวมคำสั่งซื้อไม่ถูกต้อง"}
		}
		deadline := tx.NowFunc().Add(orderMaxAge())
		order.ExpiresAt = &deadline
		if err := tx.Create(&order).Error; err != nil {
			return err
		}
		for i := range items {
			items[i].OrderID = order.ID
		}
		return tx.Create(&items).Error
	})
	return order, err
}

func generateGameKeys(count int) (string, error) {
	if count <= 0 {
		return "", nil
	}
	keys := make([]string, 0, count)
	for i := 0; i < count; i++ {
		b := make([]byte, 8)
		if _, err := rand.Read(b); err != nil {
			return "", err
		}
		h := strings.ToUpper(hex.EncodeToString(b))
		keys = append(keys, fmt.Sprintf("DGK-%s-%s-%s-%s", h[0:4], h[4:8], h[8:12], h[12:16]))
	}
	return strings.Join(keys, ","), nil
}

// orderMaxAge sets the reservation deadline for newly placed orders and for
// older rows that predate the expires_at field.
func orderMaxAge() time.Duration {
	minutes, err := strconv.ParseInt(os.Getenv("ORDER_EXPIRY_MINUTES"), 10, 64)
	if err != nil || minutes <= 0 || minutes > math.MaxInt64/int64(time.Minute) {
		return 30 * time.Minute
	}
	return time.Duration(minutes) * time.Minute
}

func orderDeadline(order Order, maxAge time.Duration) time.Time {
	if order.ExpiresAt != nil {
		return *order.ExpiresAt
	}
	return order.CreatedAt.Add(maxAge)
}

func lockOrder(tx *gorm.DB, orderID int) (Order, error) {
	var order Order
	err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&order, orderID).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return Order{}, &orderError{404, "ไม่พบคำสั่งซื้อ"}
	}
	return order, err
}

func paidOrder(status string) bool {
	return status == "paid" || status == "shipped" || status == "delivered"
}

func updateOrderStatus(db *gorm.DB, orderID int, newStatus string) (Order, error) {
	newStatus = strings.ToLower(strings.TrimSpace(newStatus))
	if newStatus != "pending" && newStatus != "cancelled" && !paidOrder(newStatus) {
		return Order{}, &orderError{400, "สถานะคำสั่งซื้อไม่ถูกต้อง"}
	}
	var order Order
	err := db.Transaction(func(tx *gorm.DB) error {
		var err error
		order, err = lockOrder(tx, orderID)
		if err != nil {
			return err
		}
		if order.Status == newStatus {
			return nil
		}

		switch order.Status {
		case "pending":
			if paidOrder(newStatus) && !order.CreatedAt.IsZero() && !time.Now().Before(orderDeadline(order, orderMaxAge())) {
				return &orderError{409, "หมดเวลาจองสินค้าแล้ว"}
			}
		case "paid":
			if newStatus != "shipped" && newStatus != "delivered" {
				return &orderError{409, "ไม่สามารถเปลี่ยนคำสั่งซื้อที่ชำระแล้วกลับไปรอชำระหรือยกเลิกได้"}
			}
		case "shipped":
			if newStatus != "delivered" {
				return &orderError{409, "ไม่สามารถเปลี่ยนคำสั่งซื้อเป็นสถานะก่อนหน้าได้"}
			}
		default:
			return &orderError{409, "ไม่สามารถเปลี่ยนสถานะคำสั่งซื้อที่ปิดแล้วได้"}
		}

		return transitionLockedOrder(tx, &order, newStatus, nil)
	})
	return order, err
}

func cancelPendingOrder(db *gorm.DB, orderID, userID int, isAdmin bool) (Order, error) {
	var order Order
	err := db.Transaction(func(tx *gorm.DB) error {
		var err error
		order, err = lockOrder(tx, orderID)
		if err != nil {
			return err
		}
		if order.UserID != userID && !isAdmin {
			return &orderError{403, "ไม่มีสิทธิ์ยกเลิกคำสั่งซื้อนี้"}
		}
		if order.Status == "cancelled" {
			return nil
		}
		if order.Status != "pending" {
			return &orderError{409, "สามารถยกเลิกได้เฉพาะคำสั่งซื้อที่รอชำระเงินเท่านั้น"}
		}

		return transitionLockedOrder(tx, &order, "cancelled", nil)
	})
	return order, err
}

// transitionLockedOrder applies a validated transition while holding the order
// row lock. Key issuance and stock updates commit with the status transition.
func transitionLockedOrder(tx *gorm.DB, order *Order, status string, expiredAt *time.Time) error {
	var items []OrderItem
	if err := tx.Where("order_id = ?", order.ID).Order("id asc").Find(&items).Error; err != nil {
		return err
	}

	if status == "cancelled" {
		if err := restoreReservedStock(tx, items); err != nil {
			return err
		}
	} else if paidOrder(status) {
		for i := range items {
			if strings.TrimSpace(items[i].GameKeys) != "" {
				continue
			}
			keys, err := generateGameKeys(items[i].Quantity)
			if err != nil {
				return err
			}
			if err := tx.Model(&items[i]).Update("game_keys", keys).Error; err != nil {
				return err
			}
		}
	}

	updates := map[string]any{"status": status}
	if expiredAt != nil {
		updates["expired_at"] = expiredAt
	}
	if err := tx.Model(order).Updates(updates).Error; err != nil {
		return err
	}
	order.Items = items
	return nil
}

func restoreReservedStock(tx *gorm.DB, items []OrderItem) error {
	quantities := make(map[int]int)
	for _, item := range items {
		quantities[item.ProductID] += item.Quantity
	}
	productIDs := make([]int, 0, len(quantities))
	for id := range quantities {
		productIDs = append(productIDs, id)
	}
	sort.Ints(productIDs)

	for _, id := range productIDs {
		var product Product
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&product, id).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				continue
			}
			return err
		}
		if err := tx.Model(&product).Update("stock_quantity", product.StockQuantity+quantities[id]).Error; err != nil {
			return err
		}
	}
	return nil
}

func releaseExpiredPendingOrders(db *gorm.DB, maxAge time.Duration) (int, error) {
	now := time.Now()
	var orderIDs []int
	if err := db.Model(&Order{}).
		Where("status = ? AND (expires_at <= ? OR (expires_at IS NULL AND created_at <= ?))", "pending", now, now.Add(-maxAge)).
		Order("id asc").
		Pluck("id", &orderIDs).Error; err != nil {
		return 0, err
	}

	released := 0
	var releaseErr error
	for _, id := range orderIDs {
		didRelease := false
		err := db.Transaction(func(tx *gorm.DB) error {
			order, err := lockOrder(tx, id)
			if err != nil {
				return err
			}
			// Another worker, a cancellation, or payment may have won the lock.
			if order.Status != "pending" || now.Before(orderDeadline(order, maxAge)) {
				return nil
			}
			didRelease = true
			return transitionLockedOrder(tx, &order, "cancelled", &now)
		})
		if err != nil {
			releaseErr = errors.Join(releaseErr, fmt.Errorf("expire order %d: %w", id, err))
		} else if didRelease {
			released++
		}
	}
	return released, releaseErr
}
