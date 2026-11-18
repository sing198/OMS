package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

const integrationPaymentSecret = "dgkeys-integration-test-webhook-secret"

func integrationPaymentConfig() paymentConfig {
	return paymentConfig{
		enabled: true,
		secret:  integrationPaymentSecret,
		maxAge:  30 * time.Minute,
	}
}

func paymentTestRouter(db *gorm.DB, cfg paymentConfig, customerID int) http.Handler {
	router := gin.New()
	router.POST("/webhooks/payment", paymentWebhook(db, cfg))
	router.POST("/orders/:id/pay", func(c *gin.Context) {
		c.Set("user_id", customerID)
		c.Set("role", "customer")
	}, sandboxPayment(db, cfg))
	return router
}

func sendPaymentWebhook(router http.Handler, payload []byte, signature string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodPost, "/webhooks/payment", bytes.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Webhook-Signature", signature)
	res := httptest.NewRecorder()
	router.ServeHTTP(res, req)
	return res
}

func sendSandboxPayment(router http.Handler, orderID int) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodPost, fmt.Sprintf("/orders/%d/pay", orderID), nil)
	res := httptest.NewRecorder()
	router.ServeHTTP(res, req)
	return res
}

func webhookBody(orderID int, eventID string, amountMinor int) []byte {
	return fmt.Appendf(nil, `{"event_id":%q,"order_id":%d,"amount_minor":%d,"currency":"THB","status":"paid"}`, eventID, orderID, amountMinor)
}

func assertWebhookOutcome(t *testing.T, res *httptest.ResponseRecorder, expected string, duplicate bool) {
	t.Helper()
	if res.Code != http.StatusOK {
		t.Fatalf("webhook returned %d: %s", res.Code, res.Body)
	}
	var out struct {
		Outcome   string `json:"outcome"`
		Duplicate bool   `json:"duplicate"`
	}
	if err := json.Unmarshal(res.Body.Bytes(), &out); err != nil {
		t.Fatal(err)
	}
	if out.Outcome != expected || out.Duplicate != duplicate {
		t.Fatalf("outcome = %q, duplicate = %t, want %q and %t: %s", out.Outcome, out.Duplicate, expected, duplicate, res.Body)
	}
	if body := res.Body.String(); strings.Contains(body, "game_keys") || strings.Contains(body, "delivery_email") || strings.Contains(body, "DGK-") {
		t.Fatalf("webhook response exposed private order fields: %s", body)
	}
}

func loadPaymentOrder(t *testing.T, db *gorm.DB, orderID int) Order {
	t.Helper()
	var order Order
	if err := db.Preload("Items").First(&order, orderID).Error; err != nil {
		t.Fatal(err)
	}
	if len(order.Items) != 1 {
		t.Fatalf("order has %d items, want 1", len(order.Items))
	}
	return order
}

func TestIntegrationPaymentWebhookThreeDeliveriesIssueKeysOnce(t *testing.T) {
	db := integrationDB(t)
	product := seedProduct(t, db, "Payment retry game", 5)
	order, err := placeOrder(db, 1, orderFor([2]int{product.ID, 2}))
	if err != nil {
		t.Fatal(err)
	}
	cfg := integrationPaymentConfig()
	router := paymentTestRouter(db, cfg, order.UserID)
	body := webhookBody(order.ID, "evt_checkout_001", 20000)
	signature := signWebhook(body, cfg.secret)

	assertWebhookOutcome(t, sendPaymentWebhook(router, body, signature), "fulfilled", false)
	first := loadPaymentOrder(t, db, order.ID)
	keys := strings.Split(first.Items[0].GameKeys, ",")
	if first.Status != "paid" || len(keys) != 2 || keys[0] == keys[1] {
		t.Fatalf("status = %q with %d distinct delivered keys, want paid with two keys", first.Status, len(keys))
	}

	start := make(chan struct{})
	retries := make(chan *httptest.ResponseRecorder, 2)
	for range 2 {
		go func() {
			<-start
			retries <- sendPaymentWebhook(router, body, signature)
		}()
	}
	close(start)
	for range 2 {
		assertWebhookOutcome(t, <-retries, "fulfilled", true)
	}

	if got := loadPaymentOrder(t, db, order.ID); got.Status != "paid" || got.Items[0].GameKeys != first.Items[0].GameKeys {
		t.Fatalf("repeated webhook changed paid order status or keys")
	}
	if stock := stockOf(t, db, product.ID); stock != 3 {
		t.Fatalf("stock after 3 deliveries = %d, want 3", stock)
	}
	if events := countRows(t, db, &PaymentEvent{}); events != 1 {
		t.Fatalf("payment events after 3 deliveries = %d, want 1", events)
	}
}

func TestIntegrationPaymentWebhookRejectsInvalidSignatureAndAmount(t *testing.T) {
	db := integrationDB(t)
	product := seedProduct(t, db, "Payment validation game", 2)
	order, err := placeOrder(db, 1, orderFor([2]int{product.ID, 1}))
	if err != nil {
		t.Fatal(err)
	}
	cfg := integrationPaymentConfig()
	router := paymentTestRouter(db, cfg, order.UserID)
	rightAmount := webhookBody(order.ID, "evt_checkout_002", 10000)
	wrongAmount := webhookBody(order.ID, "evt_checkout_002", 9999)

	res := sendPaymentWebhook(router, rightAmount, signWebhook(rightAmount, "wrong-secret"))
	if res.Code != http.StatusUnauthorized {
		t.Fatalf("invalid signature returned %d, want 401: %s", res.Code, res.Body)
	}
	res = sendPaymentWebhook(router, wrongAmount, signWebhook(wrongAmount, cfg.secret))
	if res.Code != http.StatusBadRequest {
		t.Fatalf("invalid amount returned %d, want 400: %s", res.Code, res.Body)
	}
	if got := loadPaymentOrder(t, db, order.ID); got.Status != "pending" || got.Items[0].GameKeys != "" {
		t.Fatal("invalid webhook changed the order or delivered a key")
	}
	if stock := stockOf(t, db, product.ID); stock != 1 {
		t.Fatalf("stock after invalid payments = %d, want 1", stock)
	}
	if events := countRows(t, db, &PaymentEvent{}); events != 0 {
		t.Fatalf("invalid payment events recorded = %d, want 0", events)
	}
	assertWebhookOutcome(t, sendPaymentWebhook(router, rightAmount, signWebhook(rightAmount, cfg.secret)), "fulfilled", false)
}

func TestIntegrationExpiredPaymentRacesStockRelease(t *testing.T) {
	db := integrationDB(t)
	product := seedProduct(t, db, "Expired payment game", 3)
	order, err := placeOrder(db, 1, orderFor([2]int{product.ID, 2}))
	if err != nil {
		t.Fatal(err)
	}
	cfg := integrationPaymentConfig()
	if err := db.Model(&order).Update("expires_at", time.Now().Add(-cfg.maxAge)).Error; err != nil {
		t.Fatal(err)
	}
	router := paymentTestRouter(db, cfg, order.UserID)
	body := webhookBody(order.ID, "evt_checkout_003", 20000)
	signature := signWebhook(body, cfg.secret)

	start := make(chan struct{})
	workerErr := make(chan error, 1)
	webhookRes := make(chan *httptest.ResponseRecorder, 1)
	go func() {
		<-start
		_, err := releaseExpiredPendingOrders(db, cfg.maxAge)
		workerErr <- err
	}()
	go func() {
		<-start
		webhookRes <- sendPaymentWebhook(router, body, signature)
	}()
	close(start)
	if err := <-workerErr; err != nil {
		t.Fatal(err)
	}
	assertWebhookOutcome(t, <-webhookRes, "expired", false)
	released, err := releaseExpiredPendingOrders(db, cfg.maxAge)
	if err != nil || released != 0 {
		t.Fatalf("second expiry run released %d orders, err = %v, want 0 and no error", released, err)
	}
	if got := loadPaymentOrder(t, db, order.ID); got.Status != "cancelled" || got.ExpiredAt == nil || got.Items[0].GameKeys != "" {
		t.Fatal("late payment changed the expired order or delivered a key")
	}
	if stock := stockOf(t, db, product.ID); stock != 3 {
		t.Fatalf("stock after racing payment and expiry = %d, want 3", stock)
	}
	if events := countRows(t, db, &PaymentEvent{}); events != 1 {
		t.Fatalf("acknowledged late payment events recorded = %d, want 1", events)
	}

	payRes := sendSandboxPayment(router, order.ID)
	if payRes.Code != http.StatusConflict {
		t.Fatalf("sandbox pay for expired order returned %d, want 409: %s", payRes.Code, payRes.Body)
	}
}

func TestIntegrationSandboxPaymentPersistsOwnerKeys(t *testing.T) {
	db := integrationDB(t)
	product := seedProduct(t, db, "Sandbox payment game", 1)
	order, err := placeOrder(db, 1, orderFor([2]int{product.ID, 1}))
	if err != nil {
		t.Fatal(err)
	}
	cfg := integrationPaymentConfig()
	otherCustomer := paymentTestRouter(db, cfg, order.UserID+1)
	if res := sendSandboxPayment(otherCustomer, order.ID); res.Code != http.StatusNotFound {
		t.Fatalf("non-owner sandbox pay returned %d, want 404: %s", res.Code, res.Body)
	}
	disabledCfg := cfg
	disabledCfg.enabled = false
	disabledRouter := paymentTestRouter(db, disabledCfg, order.UserID)
	if res := sendSandboxPayment(disabledRouter, order.ID); res.Code != http.StatusNotFound {
		t.Fatalf("disabled sandbox pay returned %d, want 404: %s", res.Code, res.Body)
	}
	if got := loadPaymentOrder(t, db, order.ID); got.Status != "pending" || got.Items[0].GameKeys != "" {
		t.Fatal("unavailable payment attempts changed the order")
	}
	router := paymentTestRouter(db, cfg, order.UserID)
	if res := sendSandboxPayment(router, order.ID); res.Code != http.StatusOK {
		t.Fatalf("owner sandbox pay returned %d, want 200: %s", res.Code, res.Body)
	}
	first := loadPaymentOrder(t, db, order.ID)
	if first.Status != "paid" || first.Items[0].GameKeys == "" {
		t.Fatal("successful sandbox payment did not persist the paid order and its key")
	}
	if res := sendSandboxPayment(router, order.ID); res.Code != http.StatusOK {
		t.Fatalf("repeated sandbox pay returned %d, want 200: %s", res.Code, res.Body)
	}
	if got := loadPaymentOrder(t, db, order.ID); got.Status != "paid" || got.Items[0].GameKeys != first.Items[0].GameKeys {
		t.Fatal("repeated sandbox payment changed paid order status or key")
	}
	if events := countRows(t, db, &PaymentEvent{}); events != 1 {
		t.Fatalf("payment events after 2 sandbox payment attempts = %d, want 1", events)
	}
}
