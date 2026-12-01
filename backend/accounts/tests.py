from django.contrib.auth.models import User
from rest_framework import status
from rest_framework.test import APITestCase

from .models import CustomerAddress


class AccountSecurityTests(APITestCase):
    def setUp(self):
        self.customer = User.objects.create_user(
            username="devotee@example.com",
            email="devotee@example.com",
            password="oldpassword123",
            first_name="Radha",
            is_staff=False,
        )
        CustomerAddress.objects.create(
            user=self.customer,
            name="Radha",
            phone="+91 9876543210",
            address="Vrindavan",
            city="Mathura",
            state="UP",
            pincode="281121",
        )
        self.user_no_phone = User.objects.create_user(
            username="newuser@example.com",
            email="newuser@example.com",
            password="password123",
            first_name="Krishna",
            is_staff=False,
        )
        self.admin = User.objects.create_superuser(
            username="adminuser",
            email="admin@yamunastore.com",
            password="adminpassword123",
        )

    def test_auth_status_requires_admin(self):
        res = self.client.get("/api/auth/status/")
        self.assertIn(res.status_code, (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN))

        self.client.force_authenticate(user=self.customer)
        res_cust = self.client.get("/api/auth/status/")
        self.assertEqual(res_cust.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.admin)
        res_admin = self.client.get("/api/auth/status/")
        self.assertEqual(res_admin.status_code, status.HTTP_200_OK)
        self.assertNotIn("users", res_admin.data)

    def test_reset_password_blocks_staff(self):
        res = self.client.post("/api/auth/reset-password/", {
            "email": "admin@yamunastore.com",
            "phone": "9876543210",
            "new_password": "hackedpassword",
        })
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_reset_password_blocks_unverified_account_without_phone(self):
        res = self.client.post("/api/auth/reset-password/", {
            "email": "newuser@example.com",
            "new_password": "hackedpassword",
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_reset_password_requires_matching_phone(self):
        res_wrong = self.client.post("/api/auth/reset-password/", {
            "email": "devotee@example.com",
            "phone": "1111111111",
            "new_password": "newpassword123",
        })
        self.assertEqual(res_wrong.status_code, status.HTTP_400_BAD_REQUEST)

        res_ok = self.client.post("/api/auth/reset-password/", {
            "email": "devotee@example.com",
            "phone": "9876543210",
            "new_password": "newpassword123",
        })
        self.assertEqual(res_ok.status_code, status.HTTP_200_OK)
        self.customer.refresh_from_db()
        self.assertTrue(self.customer.check_password("newpassword123"))

    def test_register_requires_min_password_length(self):
        res = self.client.post("/api/auth/register/", {
            "email": "short@example.com",
            "password": "123",
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
