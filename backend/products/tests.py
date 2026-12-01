from django.contrib.auth.models import User
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Category, Product, Review


class ReviewSecurityTests(APITestCase):
    def setUp(self):
        self.category = Category.objects.create(name="Dresses", section="women")
        self.product = Product.objects.create(
            name="Gopi Dress",
            section="women",
            category=self.category,
            price=1200,
        )
        self.review = Review.objects.create(
            product=self.product,
            name="Meera",
            rating=5,
            comment="Beautiful fabric",
            is_verified=False,
        )
        self.admin = User.objects.create_superuser(
            username="admin_rev",
            email="admin_rev@yamunastore.com",
            password="adminpassword123",
        )

    def test_create_review_succeeds_and_cannot_forge_verified_or_featured(self):
        res = self.client.post("/api/reviews/", {
            "product": self.product.id,
            "name": "Random Visitor",
            "rating": 5,
            "comment": "Great quality!",
            "is_featured": True,
        }, format="json")
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertFalse(res.data["is_verified"])
        self.assertFalse(res.data["is_featured"])

    def test_anonymous_cannot_delete_review(self):
        res = self.client.delete(f"/api/reviews/{self.review.id}/")
        self.assertIn(res.status_code, (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN))
        self.assertTrue(Review.objects.filter(id=self.review.id).exists())

    def test_admin_can_delete_review(self):
        self.client.force_authenticate(user=self.admin)
        res = self.client.delete(f"/api/reviews/{self.review.id}/")
        self.assertEqual(res.status_code, status.HTTP_204_NO_CONTENT)
