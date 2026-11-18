package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const maxPaymentPayloadBytes = 16 << 10

type paymentConfig struct {
	enabled bool
	secret  string
	maxAge  time.Duration
}

func loadPaymentConfig() (paymentConfig, error) {
	cfg := paymentConfig{
		enabled: strings.EqualFold(strings.TrimSpace(os.Getenv("PAYMENT_SANDBOX")), "true"),
		maxAge:  orderMaxAge(),
	}
	if cfg.enabled {
		cfg.secret = os.Getenv("WEBHOOK_SECRET")
		if len(cfg.secret) < 32 || cfg.secret == os.Getenv("JWT_SECRET") {
			return paymentConfig{}, errors.New("PAYMENT_SANDBOX requires a separate WEBHOOK_SECRET of at least 32 bytes")
		}
	}
	return cfg, nil
}

type PaymentEvent struct {
	EventID     string `gorm:"primaryKey;type:varchar(128)"`
	OrderID     int    `gorm:"not null;index"`
	PayloadHash string `gorm:"not null"`
	Outcome     string `gorm:"not null"`
	CreatedAt   time.Time
}

type paymentPayload struct {
	EventID     string `json:"event_id"`
	OrderID     int    `json:"order_id"`
	AmountMinor *int64 `json:"amount_minor"`
	Currency    string `json:"currency"`
	Status      string `json:"status"`
}

type paymentResult struct {
	Outcome   string `json:"outcome"`
	Duplicate bool   `json:"duplicate"`
}

func paymentWebhook(db *gorm.DB, cfg paymentConfig) gin.HandlerFunc {
	return func(c *gin.Context) {
		if !cfg.enabled {
			c.JSON(http.StatusNotFound, gin.H{"error": "Payment sandbox is disabled"})
			return
		}
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxPaymentPayloadBytes)
		body, err := io.ReadAll(c.Request.Body)
		if err != nil {
			var tooLarge *http.MaxBytesError
			if errors.As(err, &tooLarge) {
				c.JSON(http.StatusRequestEntityTooLarge, gin.H{"error": "Webhook payload exceeds the size limit"})
				return
			}
			c.JSON(http.StatusBadRequest, gin.H{"error": "Could not read webhook payload"})
			return
		}
		result, err := processSignedPayment(db.WithContext(c.Request.Context()), cfg, body, c.GetHeader("X-Webhook-Signature"))
		if err != nil {
			writePaymentError(c, err)
			return
		}
		c.JSON(http.StatusOK, result)
	}
}

func sandboxPayment(db *gorm.DB, cfg paymentConfig) gin.HandlerFunc {
	return func(c *gin.Context) {
		if !cfg.enabled {
			c.JSON(http.StatusNotFound, gin.H{"error": "Payment sandbox is disabled"})
			return
		}
		orderID, err := strconv.Atoi(c.Param("id"))
		if err != nil || orderID <= 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid order ID"})
			return
		}

		requestDB := db.WithContext(c.Request.Context())
		var order Order
		err = requestDB.Where("user_id = ?", c.MustGet("user_id").(int)).First(&order, orderID).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Order not found"})
			return
		}
		if err != nil {
			writePaymentError(c, err)
			return
		}
		amount, valid := paymentAmountMinor(order.TotalPrice)
		if !valid {
			writePaymentError(c, errors.New("invalid stored order amount"))
			return
		}
		body, err := json.Marshal(paymentPayload{
			EventID:     fmt.Sprintf("dgkeys-sandbox-order-%d", order.ID),
			OrderID:     order.ID,
			AmountMinor: &amount,
			Currency:    "THB",
			Status:      "paid",
		})
		if err != nil {
			writePaymentError(c, err)
			return
		}

		result, err := processSignedPayment(requestDB, cfg, body, signWebhook(body, cfg.secret))
		if err != nil {
			writePaymentError(c, err)
			return
		}
		if result.Outcome == "expired" || result.Outcome == "cancelled" {
			c.JSON(http.StatusConflict, gin.H{"outcome": result.Outcome, "duplicate": result.Duplicate, "error": "This order is no longer payable"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"outcome": result.Outcome, "duplicate": result.Duplicate, "status": "paid", "message": "Test payment confirmed"})
	}
}

func writePaymentError(c *gin.Context, err error) {
	var inputErr *orderError
	if errors.As(err, &inputErr) {
		c.JSON(inputErr.status, gin.H{"error": inputErr.message})
		return
	}
	c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not process payment"})
}

func processSignedPayment(db *gorm.DB, cfg paymentConfig, body []byte, signature string) (paymentResult, error) {
	if !verifyWebhookSignature(body, signature, cfg.secret) {
		return paymentResult{}, &orderError{http.StatusUnauthorized, "Invalid webhook signature"}
	}
	var payload paymentPayload
	if err := json.Unmarshal(body, &payload); err != nil ||
		strings.TrimSpace(payload.EventID) == "" || len(payload.EventID) > 128 ||
		payload.OrderID <= 0 || payload.AmountMinor == nil || *payload.AmountMinor < 0 ||
		payload.Currency != "THB" || payload.Status != "paid" {
		return paymentResult{}, &orderError{http.StatusBadRequest, "Invalid webhook payload"}
	}

	hash := sha256.Sum256(body)
	event := PaymentEvent{EventID: payload.EventID, OrderID: payload.OrderID, PayloadHash: hex.EncodeToString(hash[:])}
	var result paymentResult
	err := db.Transaction(func(tx *gorm.DB) error {
		order, err := lockOrder(tx, payload.OrderID)
		if err != nil {
			return err
		}

		insert := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&event)
		if insert.Error != nil {
			return insert.Error
		}
		if insert.RowsAffected == 0 {
			var previous PaymentEvent
			if err := tx.First(&previous, "event_id = ?", payload.EventID).Error; err != nil {
				return err
			}
			if previous.PayloadHash != event.PayloadHash {
				return &orderError{http.StatusConflict, "Event ID already used with a different payload"}
			}
			result = paymentResult{Outcome: previous.Outcome, Duplicate: true}
			return nil
		}

		amount, valid := paymentAmountMinor(order.TotalPrice)
		if !valid || amount != *payload.AmountMinor {
			return &orderError{http.StatusBadRequest, "Payment amount does not match the order"}
		}

		outcome, err := applyPayment(tx, &order, cfg.maxAge, time.Now())
		if err != nil {
			return err
		}
		if err := tx.Model(&event).Update("outcome", outcome).Error; err != nil {
			return err
		}
		result = paymentResult{Outcome: outcome}
		return nil
	})
	return result, err
}

func applyPayment(tx *gorm.DB, order *Order, maxAge time.Duration, now time.Time) (string, error) {
	switch {
	case order.Status == "pending":
		if !now.Before(orderDeadline(*order, maxAge)) {
			return "expired", transitionLockedOrder(tx, order, "cancelled", &now)
		}
		return "fulfilled", transitionLockedOrder(tx, order, "paid", nil)
	case paidOrder(order.Status):
		return "already_paid", nil
	case order.Status == "cancelled":
		if order.ExpiredAt != nil {
			return "expired", nil
		}
		return "cancelled", nil
	default:
		return "", fmt.Errorf("order %d has unsupported status %q", order.ID, order.Status)
	}
}

func paymentAmountMinor(total float64) (int64, bool) {
	minor := math.Round(total * 100)
	if math.IsNaN(minor) || minor < 0 || minor >= float64(math.MaxInt64) {
		return 0, false
	}
	return int64(minor), true
}

func webhookMAC(body []byte, secret string) []byte {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write(body)
	return mac.Sum(nil)
}

func signWebhook(body []byte, secret string) string {
	return "sha256=" + hex.EncodeToString(webhookMAC(body, secret))
}

func verifyWebhookSignature(body []byte, signatureHeader string, secret string) bool {
	if secret == "" {
		return false
	}
	raw, err := hex.DecodeString(strings.TrimPrefix(strings.TrimSpace(signatureHeader), "sha256="))
	return err == nil && hmac.Equal(raw, webhookMAC(body, secret))
}
