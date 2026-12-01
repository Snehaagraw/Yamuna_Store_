import hashlib
import hmac
import os
from unittest.mock import patch

from django.contrib.auth.models import User
from rest_framework import status
from rest_framework.test import APITestCase

from products.models import Category, Product


class OrderSecurityTests(APITestCase):
    def setUp(self):
        self.customer = User.objects.create_user(
            username="buyer@example.com",
            email="buyer@example.com",
            password="password123",
        )
        self.category = Category.objects.create(name="Kurta", section="men")
        self.product = Product.objects.create(
            name="Half Sleeve Kurta",
            section="men",
            category=self.category,
            price=300,
            size_prices={"S": 300, "XL": 350},
            size_inventory={"S": 10, "XL": 10},
        )

    def test_order_recalculates_authoritative_price_and_clamps_shipping(self):
        self.client.force_authenticate(user=self.customer)
        res = self.client.post("/api/orders/", {
            "customer_name": "Devotee Buyer",
            "customer_phone": "+91 9999999999",
            "customer_email": "buyer@example.com",
            "shipping_address": "Nidhivan Road",
            "city": "Vrindavan",
            "state": "UP",
            "pincode": "281121",
            "total_amount": 1.00,  # Attempted price tampering
            "shipping_fee": -200,  # Attempted negative shipping attack
            "payment_method": "International Bank Wire",
            "payment_status": "Pending (Wire Verification)",
            "items": [
                {"product_id": self.product.id, "size": "XL", "price": 1.00, "quantity": 2}
            ],
        }, format="json")
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        # True price for XL is 350 * 2 = 700 + clamped 0 shipping = 700.00
        self.assertEqual(float(res.data["total_amount"]), 700.00)
        self.assertEqual(float(res.data["shipping_fee"]), 0.00)

    def test_forged_paid_status_downgraded_without_signature(self):
        self.client.force_authenticate(user=self.customer)
        res = self.client.post("/api/orders/", {
            "customer_name": "Fraud Tester",
            "customer_phone": "+91 9999999999",
            "customer_email": "buyer@example.com",
            "shipping_address": "Street 1",
            "city": "Vrindavan",
            "state": "UP",
            "pincode": "281121",
            "total_amount": 300,
            "shipping_fee": 0,
            "payment_method": "Razorpay (UPI)",
            "payment_status": "Paid",
            "transaction_id": "fake_tx_123",
            "items": [
                {"product_id": self.product.id, "size": "S", "price": 300, "quantity": 1}
            ],
        }, format="json")
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["payment_status"], "Pending Verification")
        self.assertEqual(res.data["order_status"], "Pending")

    def test_valid_razorpay_signature_marks_paid(self):
        self.client.force_authenticate(user=self.customer)
        secret = "test_razorpay_secret_key"
        rzp_order_id = "order_Test123"
        rzp_payment_id = "pay_Test456"
        sig = hmac.new(
            secret.encode("utf-8"),
            f"{rzp_order_id}|{rzp_payment_id}".encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()

        with patch.dict(os.environ, {"RAZORPAY_KEY_SECRET": secret}):
            res = self.client.post("/api/orders/", {
                "customer_name": "Honest Devotee",
                "customer_phone": "+91 9999999999",
                "customer_email": "buyer@example.com",
                "shipping_address": "Street 1",
                "city": "Vrindavan",
                "state": "UP",
                "pincode": "281121",
                "total_amount": 350,
                "shipping_fee": 50,
                "payment_method": "Razorpay (UPI)",
                "payment_status": "Paid",
                "order_status": "Confirmed",
                "transaction_id": rzp_payment_id,
                "razorpay_order_id": rzp_order_id,
                "razorpay_signature": sig,
                "items": [
                    {"product_id": self.product.id, "size": "S", "price": 300, "quantity": 1}
                ],
            }, format="json")
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["payment_status"], "Paid")
        self.assertEqual(res.data["order_status"], "Confirmed")
        self.assertEqual(float(res.data["total_amount"]), 350.00)
