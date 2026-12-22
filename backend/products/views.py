import os
import threading

import cloudinary.uploader

from datetime import datetime
from urllib.parse import urlencode
from xml.sax.saxutils import escape
from django.http import HttpResponse
from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from .models import Category, Product, Review
from .serializers import CategorySerializer, ProductSerializer, ReviewSerializer


def _async_destroy_cloudinary(public_id):
    try:
        result = cloudinary.uploader.destroy(
            public_id,
            resource_type="image"
        )
        print(
            f"Background Cloudinary deletion result for {public_id}: {result}"
        )
    except Exception as error:
        print(
            f"Background Cloudinary deletion failed for {public_id}: {error}"
        )


def delete_cloudinary_image(image_field):
    """
    Delete an image asset from Cloudinary asynchronously in a background thread
    so the HTTP response returns immediately without stalling the worker process.
    """
    if not image_field or not image_field.name:
        return

    public_id = os.path.splitext(image_field.name)[0]
    threading.Thread(
        target=_async_destroy_cloudinary,
        args=(public_id,),
        daemon=True
    ).start()


class CategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer
    parser_classes = [
        MultiPartParser,
        FormParser,
        JSONParser,
    ]

    def get_permissions(self):
        if self.action in ["list", "retrieve"]:
            return [permissions.AllowAny()]
        return [permissions.IsAdminUser()]

    def get_queryset(self):
        user = self.request.user
        include_all = (
            self.request.query_params.get("all") == "true"
            or (user and user.is_authenticated and user.is_staff)
        )
        qs = Category.objects.annotate(annotated_product_count=Count("products"))
        if not include_all:
            qs = qs.filter(is_active=True)

        section = self.request.query_params.get("section")
        if section and section.lower() != "all":
            qs = qs.filter(section__iexact=section.lower())

        return qs.order_by("section", "name")

    def perform_destroy(self, instance):
        if instance.image:
            delete_cloudinary_image(instance.image)
        instance.delete()

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()

        old_image = instance.image
        new_image = request.data.get("image")

        serializer = self.get_serializer(
            instance,
            data=request.data,
            partial=partial
        )
        serializer.is_valid(raise_exception=True)
        updated_instance = serializer.save()

        # If a new image was uploaded and an old image existed, delete old Cloudinary image
        if new_image and old_image and old_image != updated_instance.image:
            delete_cloudinary_image(old_image)

        return Response(serializer.data, status=status.HTTP_200_OK)


class ProductViewSet(viewsets.ModelViewSet):
    serializer_class = ProductSerializer

    def get_queryset(self):
        qs = (
            Product.objects.select_related("category")
            .prefetch_related("images")
            .order_by("-created_at")
        )

        section = self.request.query_params.get("section")
        if section and section.lower() != "all":
            qs = qs.filter(section__iexact=section.lower())

        category = self.request.query_params.get("category")
        if category and category.lower() != "all":
            if category.isdigit():
                qs = qs.filter(category_id=int(category))
            else:
                qs = qs.filter(
                    Q(category__name__iexact=category)
                    | Q(category__slug__iexact=category)
                )

        search = self.request.query_params.get("search")
        if search:
            qs = qs.filter(
                Q(name__icontains=search)
                | Q(description__icontains=search)
                | Q(fabric__icontains=search)
            )

        return qs

    parser_classes = [
        MultiPartParser,
        FormParser,
        JSONParser,
    ]

    def get_permissions(self):
        if self.action in ["list", "retrieve"]:
            return [permissions.AllowAny()]

        return [permissions.IsAdminUser()]

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop(
            "partial",
            False
        )

        instance = self.get_object()

        serializer = self.get_serializer(
            instance,
            data=request.data,
            partial=partial
        )

        serializer.is_valid(
            raise_exception=True
        )

        serializer.save()

        images_to_remove = serializer.context.get(
            "images_to_remove",
            []
        )

        for product_image in images_to_remove:
            delete_cloudinary_image(
                product_image.image
            )

        updated_instance = self.get_object()

        response_serializer = self.get_serializer(
            updated_instance
        )

        return Response(
            response_serializer.data,
            status=status.HTTP_200_OK
        )

    def destroy(self, request, *args, **kwargs):
        product = self.get_object()

        product_images = list(
            product.images.all()
        )

        for product_image in product_images:
            delete_cloudinary_image(
                product_image.image
            )

        product.delete()

        return Response(
            status=status.HTTP_204_NO_CONTENT
        )


class ReviewViewSet(viewsets.ModelViewSet):
    queryset = Review.objects.all()
    serializer_class = ReviewSerializer

    def get_permissions(self):
        # Public can view reviews and submit feedback
        if self.action in ["list", "retrieve", "create"]:
            return [permissions.AllowAny()]
        # Only staff/admins can edit, feature, or delete reviews
        return [permissions.IsAdminUser()]

    def get_queryset(self):
        qs = Review.objects.all()
        product_id = self.request.query_params.get("product")
        if product_id:
            qs = qs.filter(product_id=product_id)

        featured = self.request.query_params.get("featured")
        if featured in ["true", "1"]:
            qs = qs.filter(is_featured=True)

        return qs.order_by("-created_at")

    def perform_create(self, serializer):
        user = self.request.user if self.request.user and self.request.user.is_authenticated else None
        product = serializer.validated_data.get("product")
        reviewer_name = serializer.validated_data.get("name") or ""

        # Check if reviewer has purchased this item in an existing paid order
        is_verified_purchase = False
        try:
            from orders.models import Order
            if user and product:
                is_verified_purchase = Order.objects.filter(
                    customer=user,
                    items__product=product,
                    payment_status="Paid"
                ).exists()
            elif reviewer_name and product:
                is_verified_purchase = Order.objects.filter(
                    customer_name__iexact=reviewer_name,
                    items__product=product,
                    payment_status="Paid"
                ).exists()
        except Exception:
            is_verified_purchase = False

        # Only staff can mark a review as featured or set an owner reply on creation
        is_staff = bool(user and user.is_staff)
        is_featured_allowed = (
            bool(serializer.validated_data.get("is_featured", False))
            if is_staff
            else False
        )
        raw_reply = (serializer.validated_data.get("owner_reply") or "").strip()
        owner_reply = raw_reply if is_staff else ""
        owner_replied_at = timezone.now() if owner_reply else None

        serializer.save(
            is_verified=is_verified_purchase,
            is_featured=is_featured_allowed,
            owner_reply=owner_reply,
            owner_replied_at=owner_replied_at,
        )

    def perform_update(self, serializer):
        if "owner_reply" in serializer.validated_data:
            new_reply = (serializer.validated_data.get("owner_reply") or "").strip()
            existing_reply = (serializer.instance.owner_reply or "").strip()
            if not new_reply:
                serializer.save(owner_reply="", owner_replied_at=None)
                return
            replied_at = (
                serializer.instance.owner_replied_at
                if new_reply == existing_reply and serializer.instance.owner_replied_at
                else timezone.now()
            )
            serializer.save(owner_reply=new_reply, owner_replied_at=replied_at)
            return

        serializer.save()


def dynamic_sitemap_xml(request):
    """
    Dynamically generate XML sitemap for search engines covering all active products,
    active categories, section pages, and core store pages.
    """
    base_url = "https://yamunastore.com"
    today = datetime.now().strftime("%Y-%m-%d")

    static_routes = [
        {"loc": f"{base_url}/", "priority": "1.0", "changefreq": "daily"},
        {"loc": f"{base_url}/collections", "priority": "0.95", "changefreq": "daily"},
        {"loc": f"{base_url}/collections?section=women", "priority": "0.9", "changefreq": "daily"},
        {"loc": f"{base_url}/collections?section=men", "priority": "0.9", "changefreq": "daily"},
        {"loc": f"{base_url}/collections?section=kids", "priority": "0.85", "changefreq": "daily"},
        {"loc": f"{base_url}/collections?section=accessories", "priority": "0.85", "changefreq": "daily"},
        {"loc": f"{base_url}/about", "priority": "0.7", "changefreq": "monthly"},
        {"loc": f"{base_url}/help", "priority": "0.6", "changefreq": "monthly"},
        {"loc": f"{base_url}/shipping-policy", "priority": "0.5", "changefreq": "monthly"},
        {"loc": f"{base_url}/refund-policy", "priority": "0.5", "changefreq": "monthly"},
        {"loc": f"{base_url}/terms-and-conditions", "priority": "0.5", "changefreq": "monthly"},
        {"loc": f"{base_url}/privacy-policy", "priority": "0.5", "changefreq": "monthly"},
        {"loc": f"{base_url}/connect", "priority": "0.6", "changefreq": "monthly"},
    ]

    xml_lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ]
    seen_locs = set()

    def append_url(loc, lastmod, changefreq, priority):
        if loc in seen_locs:
            return
        seen_locs.add(loc)
        xml_lines.extend([
            "  <url>",
            f"    <loc>{escape(loc)}</loc>",
            f"    <lastmod>{lastmod}</lastmod>",
            f"    <changefreq>{changefreq}</changefreq>",
            f"    <priority>{priority}</priority>",
            "  </url>",
        ])

    for route in static_routes:
        append_url(route["loc"], today, route["changefreq"], route["priority"])

    for cat in Category.objects.filter(is_active=True):
        query = urlencode({"section": cat.section or "women", "category": cat.name})
        cat_lastmod = cat.updated_at.strftime("%Y-%m-%d") if cat.updated_at else today
        append_url(f"{base_url}/collections?{query}", cat_lastmod, "weekly", "0.85")

    for prod in Product.objects.all().order_by("-updated_at", "-id"):
        mod_date = prod.updated_at.strftime("%Y-%m-%d") if prod.updated_at else today
        append_url(f"{base_url}/product/{prod.id}", mod_date, "daily", "0.9")

    xml_lines.append("</urlset>")

    return HttpResponse("\n".join(xml_lines), content_type="application/xml; charset=utf-8")


def google_merchant_feed_xml(request):
    """
    Generate a Google Merchant Center RSS 2.0 XML product feed covering all active
    catalog items with images and prices in INR.
    """
    base_url = "https://yamunastore.com"
    items_xml = []

    for prod in Product.objects.select_related("category").prefetch_related("images").order_by("-updated_at", "-id"):
        price_val = float(prod.price or 0)
        if price_val <= 0:
            continue

        images = [img.image.url for img in prod.images.all() if img.image]
        if not images:
            continue

        category_name = prod.category.name if prod.category else "Devotional Clothing"
        section = (prod.section or "women").lower()
        section_label = {"women": "Women's", "men": "Men's", "kids": "Kids'"}.get(section, "Unisex")

        title_parts = []
        lower_name = (prod.name or "").lower()
        if not any(tag in lower_name for tag in ("women", "men", "kid", "unisex")):
            title_parts.append(section_label)
        if prod.fabric and prod.fabric.lower() not in lower_name:
            title_parts.append(prod.fabric.strip())
        title_parts.append(prod.name.strip())
        title = " ".join(title_parts)[:150]

        raw_desc = " ".join((prod.description or "").replace("\r\n", " ").split())
        description = (
            f"{raw_desc} Handcrafted {category_name} from Yamuna Store Vrindavan."
        ).strip()[:4800]

        orig_val = float(prod.original_price or price_val)
        has_sale = (prod.discount_percent or 0) > 0 and orig_val > price_val
        availability = "out_of_stock" if str(prod.stock_status).lower() == "out of stock" else "in_stock"
        gender = "female" if section == "women" else ("male" if section == "men" else "unisex")
        age_group = "kids" if section == "kids" else "adult"

        item_lines = [
            "    <item>",
            f"      <g:id>YS-{escape(str(prod.id))}</g:id>",
            f"      <g:title>{escape(title)}</g:title>",
            f"      <g:description>{escape(description)}</g:description>",
            f"      <g:link>{escape(f'{base_url}/product/{prod.id}')}</g:link>",
            f"      <g:image_link>{escape(images[0])}</g:image_link>",
        ]
        for extra_img in images[1:10]:
            item_lines.append(f"      <g:additional_image_link>{escape(extra_img)}</g:additional_image_link>")

        item_lines.extend([
            f"      <g:availability>{availability}</g:availability>",
            f"      <g:price>{(orig_val if has_sale else price_val):.2f} INR</g:price>",
        ])
        if has_sale:
            item_lines.append(f"      <g:sale_price>{price_val:.2f} INR</g:sale_price>")

        colors = [str(c).strip() for c in (prod.colors or []) if str(c).strip()]
        sizes = [str(s).strip() for s in (prod.sizes or []) if str(s).strip()]

        item_lines.extend([
            "      <g:brand>Yamuna Store</g:brand>",
            "      <g:condition>new</g:condition>",
            "      <g:identifier_exists>false</g:identifier_exists>",
            "      <g:google_product_category>Apparel &amp; Accessories &gt; Clothing</g:google_product_category>",
            f"      <g:product_type>{escape(f'{section} > {category_name}')}</g:product_type>",
            f"      <g:gender>{gender}</g:gender>",
            f"      <g:age_group>{age_group}</g:age_group>",
            f"      <g:color>{escape('/'.join(colors[:3]) if colors else 'Multicolor')}</g:color>",
            f"      <g:size>{escape(sizes[0] if sizes else 'Free Size')}</g:size>",
        ])
        if prod.weight:
            item_lines.append(f"      <g:shipping_weight>{escape(str(prod.weight))}</g:shipping_weight>")
        if prod.fabric:
            item_lines.append(f"      <g:material>{escape(str(prod.fabric)[:200])}</g:material>")
        item_lines.append("    </item>")
        items_xml.append("\n".join(item_lines))

    xml_output = "\n".join([
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
        "  <channel>",
        "    <title>Yamuna Store Vrindavan - Product Catalog</title>",
        f"    <link>{base_url}</link>",
        "    <description>Authentic devotional clothing and temple attire handcrafted in Sri Vrindavan Dham.</description>",
        *items_xml,
        "  </channel>",
        "</rss>",
    ])

    return HttpResponse(xml_output, content_type="application/xml; charset=utf-8")