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
            "owner_reply": "Spoofed reply",
        }, format="json")
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertFalse(res.data["is_verified"])
        self.assertFalse(res.data["is_featured"])
        self.assertEqual(res.data["owner_reply"], "")
        self.assertIsNone(res.data["owner_replied_at"])

    def test_anonymous_cannot_edit_or_reply_review(self):
        res = self.client.patch(
            f"/api/reviews/{self.review.id}/",
            {"comment": "Tampered", "owner_reply": "Fake reply"},
            format="json",
        )
        self.assertIn(res.status_code, (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN))

    def test_admin_can_edit_reply_and_clear_reply_on_review(self):
        self.client.force_authenticate(user=self.admin)
        res = self.client.patch(
            f"/api/reviews/{self.review.id}/",
            {
                "comment": "Updated review text",
                "rating": 4,
                "owner_reply": "Radhe Radhe! Thank you for your blessings.",
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["comment"], "Updated review text")
        self.assertEqual(res.data["rating"], 4)
        self.assertEqual(res.data["owner_reply"], "Radhe Radhe! Thank you for your blessings.")
        self.assertIsNotNone(res.data["owner_replied_at"])

        clear_res = self.client.patch(
            f"/api/reviews/{self.review.id}/",
            {"owner_reply": ""},
            format="json",
        )
        self.assertEqual(clear_res.status_code, status.HTTP_200_OK)
        self.assertEqual(clear_res.data["owner_reply"], "")
        self.assertIsNone(clear_res.data["owner_replied_at"])

    def test_anonymous_cannot_delete_review(self):
        res = self.client.delete(f"/api/reviews/{self.review.id}/")
        self.assertIn(res.status_code, (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN))
        self.assertTrue(Review.objects.filter(id=self.review.id).exists())

    def test_admin_can_delete_review(self):
        self.client.force_authenticate(user=self.admin)
        res = self.client.delete(f"/api/reviews/{self.review.id}/")
        self.assertEqual(res.status_code, status.HTTP_204_NO_CONTENT)


class AccessoriesSectionTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(
            username="admin_acc",
            email="admin_acc@yamunastore.com",
            password="adminpassword123",
        )

    def test_accessories_category_and_product_filter(self):
        self.client.force_authenticate(user=self.admin)
        cat_res = self.client.post("/api/categories/", {
            "name": "Mala Jholis",
            "section": "accessories",
            "is_active": True,
        }, format="json")
        self.assertEqual(cat_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(cat_res.data["section"], "accessories")

        prod_res = self.client.post("/api/products/", {
            "name": "Cotton Mala Jholi",
            "section": "accessories",
            "category": "Mala Jholis",
            "description": "Handcrafted cotton japa mala jholi.",
            "price": 180,
            "stock_status": "In Stock",
        }, format="json")
        self.assertEqual(prod_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(prod_res.data["section"], "accessories")

        list_res = self.client.get("/api/products/?section=accessories")
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_res.data), 1)
        self.assertEqual(list_res.data[0]["name"], "Cotton Mala Jholi")

    def test_multipart_image_colors_json_array_unwraps_per_image(self):
        import io
        import json
        from PIL import Image
        from django.core.files.uploadedfile import SimpleUploadedFile

        def make_img(name):
            buf = io.BytesIO()
            Image.new("RGB", (10, 10), color="red").save(buf, format="PNG")
            return SimpleUploadedFile(name, buf.getvalue(), content_type="image/png")

        self.client.force_authenticate(user=self.admin)
        res = self.client.post(
            "/api/products/",
            {
                "name": "Multi-Color Patka",
                "section": "accessories",
                "category": "Patkas",
                "description": "Sacred cotton patka.",
                "price": "250",
                "colors": json.dumps(["Pink", "Black"]),
                "image_colors": json.dumps(["Pink", "Black"]),
                "image_files": [make_img("p1.png"), make_img("p2.png")],
            },
            format="multipart",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        imgs = res.data["images"]
        self.assertEqual(len(imgs), 2)
        self.assertEqual(imgs[0]["color"], "Pink")
        self.assertEqual(imgs[1]["color"], "Black")


class SitemapTests(APITestCase):
    def setUp(self):
        self.category = Category.objects.create(name="Gopi Dresses", section="women", is_active=True)
        self.product = Product.objects.create(
            name="Vrindavan Cotton Kurta",
            section="men",
            category=self.category,
            price=950,
        )

    def test_dynamic_sitemap_returns_valid_xml_with_live_routes_and_products(self):
        import xml.etree.ElementTree as ET

        for endpoint in ("/sitemap.xml", "/api/sitemap.xml"):
            res = self.client.get(endpoint)
            self.assertEqual(res.status_code, status.HTTP_200_OK)
            self.assertIn("application/xml", res["Content-Type"])

            root = ET.fromstring(res.content)
            ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
            locs = [el.text for el in root.findall("sm:url/sm:loc", ns)]

            self.assertIn("https://yamunastore.com/", locs)
            self.assertIn("https://yamunastore.com/collections?section=accessories", locs)
            self.assertIn("https://yamunastore.com/collections?section=women&category=Gopi+Dresses", locs)
            self.assertIn(f"https://yamunastore.com/product/{self.product.id}", locs)
            self.assertNotIn("https://yamunastore.com/our-story", locs)


class MerchantFeedTests(APITestCase):
    def setUp(self):
        import io
        from PIL import Image
        from django.core.files.uploadedfile import SimpleUploadedFile
        from .models import ProductImage

        self.category = Category.objects.create(name="Kurta", section="men", is_active=True)
        self.product = Product.objects.create(
            name="Long Kurta",
            section="men",
            category=self.category,
            fabric="Cotton Linen",
            description="-Lightweight breathable weave.",
            price=960,
            original_price=1200,
            discount_percent=20,
            colors=["White"],
            sizes=["M", "L"],
            weight="350 g",
            stock_status="In Stock",
        )
        buf = io.BytesIO()
        Image.new("RGB", (10, 10), color="white").save(buf, format="PNG")
        ProductImage.objects.create(
            product=self.product,
            image=SimpleUploadedFile("kurta.png", buf.getvalue(), content_type="image/png"),
            color="White",
        )

    def test_merchant_feed_returns_valid_google_rss_xml(self):
        import xml.etree.ElementTree as ET

        for endpoint in ("/merchant-feed.xml", "/api/merchant-feed.xml"):
            res = self.client.get(endpoint)
            self.assertEqual(res.status_code, status.HTTP_200_OK)
            self.assertIn("application/xml", res["Content-Type"])

            root = ET.fromstring(res.content)
            ns = {"g": "http://base.google.com/ns/1.0"}
            items = root.findall("channel/item")
            self.assertEqual(len(items), 1)
            item = items[0]

            self.assertEqual(item.find("g:id", ns).text, f"YS-{self.product.id}")
            self.assertEqual(item.find("g:price", ns).text, "1200.00 INR")
            self.assertEqual(item.find("g:sale_price", ns).text, "960.00 INR")
            self.assertEqual(item.find("g:availability", ns).text, "in_stock")
            self.assertEqual(item.find("g:identifier_exists", ns).text, "false")
            self.assertEqual(item.find("g:gender", ns).text, "male")
            self.assertEqual(item.find("g:shipping_weight", ns).text, "350 g")
