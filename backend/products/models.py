from django.db import models
from django.utils.text import slugify


SECTION_CHOICES = [
    ("women", "Women"),
    ("men", "Men"),
    ("kids", "Kids"),
    ("accessories", "Accessories"),
]


class Category(models.Model):
    name = models.CharField(
        max_length=100
    )

    section = models.CharField(
        max_length=20,
        choices=SECTION_CHOICES,
        default="women",
        db_index=True
    )

    slug = models.SlugField(
        max_length=120,
        unique=True,
        blank=True
    )

    image = models.ImageField(
        upload_to="categories/",
        blank=True,
        null=True
    )

    is_active = models.BooleanField(
        default=True,
        db_index=True
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    updated_at = models.DateTimeField(
        auto_now=True
    )

    class Meta:
        verbose_name = "Category"
        verbose_name_plural = "Categories"
        ordering = ["section", "name"]
        unique_together = [("name", "section")]

    def save(self, *args, **kwargs):
        if not self.slug:
            base_slug = slugify(f"{self.section}-{self.name}" if self.section else self.name)
            slug = base_slug or "category"
            counter = 1
            while Category.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug = f"{base_slug}-{counter}"
                counter += 1
            self.slug = slug
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.get_section_display()} · {self.name}"


class Product(models.Model):
    STOCK_CHOICES = [
        ("In Stock", "In Stock"),
        ("Out of Stock", "Out of Stock"),
    ]

    name = models.CharField(max_length=255)

    section = models.CharField(
        max_length=20,
        choices=SECTION_CHOICES,
        default="women",
        db_index=True
    )

    category = models.ForeignKey(
        Category,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="products"
    )

    description = models.TextField()

    price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        help_text="Final selling price after discount"
    )

    original_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Actual retail price (MRP) before discount"
    )

    discount_percent = models.PositiveIntegerField(
        default=0,
        blank=True,
        help_text="Discount percentage (e.g. 20 for 20% OFF)"
    )

    discount_label = models.CharField(
        max_length=255,
        blank=True,
        default="",
        help_text="Optional seasonal sale or offer tag (e.g. 'Special Winter Offer till December')"
    )

    fabric = models.CharField(
        max_length=100,
        blank=True
    )

    weight = models.CharField(
        max_length=50,
        blank=True,
        default=""
    )

    colors = models.JSONField(
        default=list,
        blank=True
    )

    color_inventory = models.JSONField(
        default=dict,
        blank=True,
        help_text="Stock status or inventory count per color/print variant, e.g. {'Red Print': 'In Stock', 'Blue Print': 'Out of Stock'}"
    )

    sizes = models.JSONField(
        default=list,
        blank=True
    )


    size_inventory = models.JSONField(
        default=dict,
        blank=True
    )

    size_prices = models.JSONField(
        default=dict,
        blank=True
    )

    size_weights = models.JSONField(
        default=dict,
        blank=True,
        help_text="Custom weight per size variant, e.g. {'S': '350g', 'XL': '550g'}"
    )

    stock_status = models.CharField(
        max_length=20,
        choices=STOCK_CHOICES,
        default="In Stock",
        db_index=True
    )

    is_best_seller = models.BooleanField(
        default=False,
        db_index=True
    )

    is_new_collection = models.BooleanField(
        default=False,
        db_index=True
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
        db_index=True
    )

    updated_at = models.DateTimeField(
        auto_now=True
    )

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["-created_at"]),
            models.Index(fields=["section", "stock_status"]),
            models.Index(fields=["section", "category"]),
            models.Index(fields=["category", "stock_status"]),
            models.Index(fields=["is_best_seller"]),
            models.Index(fields=["is_new_collection"]),
        ]

    def save(self, *args, **kwargs):
        if self.category and hasattr(self.category, "section") and not self.section:
            self.section = self.category.section

        from decimal import Decimal, InvalidOperation

        # Safely parse and convert original_price and price to Decimal to avoid type/string comparison errors
        parsed_orig = None
        if self.original_price is not None:
            try:
                parsed_orig = Decimal(str(self.original_price))
            except (InvalidOperation, TypeError, ValueError):
                parsed_orig = None

        parsed_price = None
        if self.price is not None:
            try:
                parsed_price = Decimal(str(self.price))
            except (InvalidOperation, TypeError, ValueError):
                parsed_price = None

        parsed_disc = 0
        if self.discount_percent is not None:
            try:
                parsed_disc = int(self.discount_percent)
            except (TypeError, ValueError):
                parsed_disc = 0

        # Auto-compute price or discount_percent when original_price or discount_percent is provided
        if parsed_orig is not None and parsed_orig > 0:
            if parsed_disc > 0:
                # If a discount percentage is specified, compute the discounted selling price
                discount_multiplier = Decimal(str(parsed_disc)) / Decimal("100")
                discount_amount = parsed_orig * discount_multiplier
                self.price = (parsed_orig - discount_amount).quantize(Decimal("0.01"))
                self.original_price = parsed_orig.quantize(Decimal("0.01"))
                self.discount_percent = parsed_disc
            elif parsed_price is not None and parsed_orig > parsed_price:
                # If both are provided and MRP > Selling price, compute the discount percentage
                diff = parsed_orig - parsed_price
                calculated_pct = (diff / parsed_orig) * Decimal("100")
                self.discount_percent = int(round(float(calculated_pct)))
                self.original_price = parsed_orig.quantize(Decimal("0.01"))
                self.price = parsed_price.quantize(Decimal("0.01"))
            elif parsed_price is not None:
                self.original_price = parsed_orig.quantize(Decimal("0.01"))
                self.price = parsed_price.quantize(Decimal("0.01"))
                self.discount_percent = 0
        elif parsed_price is not None and parsed_price > 0:
            if parsed_disc > 0:
                # If selling price and discount % are provided without MRP, compute MRP
                disc_mult = Decimal("1") - (Decimal(str(parsed_disc)) / Decimal("100"))
                if disc_mult > 0:
                    self.original_price = (parsed_price / disc_mult).quantize(Decimal("0.01"))
                else:
                    self.original_price = parsed_price.quantize(Decimal("0.01"))
                self.price = parsed_price.quantize(Decimal("0.01"))
                self.discount_percent = parsed_disc
            else:
                self.original_price = parsed_price.quantize(Decimal("0.01"))
                self.price = parsed_price.quantize(Decimal("0.01"))
                self.discount_percent = 0

        super().save(*args, **kwargs)

    def deduct_size_stock(self, size_name, quantity=1):
        """
        Deduct stock for a specific size. If all sizes reach 0, update stock_status to 'Out of Stock'.
        """
        if not self.size_inventory or not size_name:
            return

        current_stock = int(self.size_inventory.get(size_name, 0))
        new_stock = max(0, current_stock - quantity)
        self.size_inventory[size_name] = new_stock

        if self.sizes and all(int(self.size_inventory.get(s, 0)) <= 0 for s in self.sizes):
            self.stock_status = "Out of Stock"

        if self.pk:
            self.save(update_fields=["size_inventory", "stock_status"])
        else:
            self.save()

    def deduct_color_stock(self, color_name, quantity=1):
        """
        Deduct stock for a specific color/print. If all colors reach 'Out of Stock' or 0, update stock_status to 'Out of Stock'.
        """
        if not self.color_inventory or not color_name:
            return

        matched_key = None
        for k in self.color_inventory.keys():
            if k.strip().lower() == color_name.strip().lower():
                matched_key = k
                break

        if not matched_key:
            return

        current_val = self.color_inventory[matched_key]
        if isinstance(current_val, int):
            new_stock = max(0, current_val - quantity)
            self.color_inventory[matched_key] = new_stock if new_stock > 0 else "Out of Stock"
        elif str(current_val).strip().lower() in ("in stock", "available"):
            # If tracking boolean/status and quantity was 1, can remain In Stock unless manually set
            pass

        # If every color/print in colors is marked Out of Stock, set product stock_status to Out of Stock
        if self.colors:
            all_out = True
            for c in self.colors:
                c_clean = c.strip()
                val = self.color_inventory.get(c_clean, "In Stock")
                if isinstance(val, int) and val > 0:
                    all_out = False
                    break
                elif str(val).strip().lower() not in ("out of stock", "sold out", "0"):
                    all_out = False
                    break
            if all_out:
                self.stock_status = "Out of Stock"

        if self.pk:
            self.save(update_fields=["color_inventory", "stock_status"])
        else:
            self.save()

    def __str__(self):

        return self.name


class ProductImage(models.Model):
    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="images"
    )

    image = models.ImageField(
        upload_to="products/"
    )

    alt_text = models.CharField(
        max_length=255,
        blank=True
    )

    color = models.CharField(
        max_length=100,
        blank=True,
        default="",
        help_text="Color variant represented by this image"
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    def __str__(self):
        return f"{self.product.name} - Image"


class Review(models.Model):
    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="reviews",
        null=True,
        blank=True
    )
    name = models.CharField(
        max_length=150
    )
    location = models.CharField(
        max_length=150,
        blank=True,
        default="India"
    )
    rating = models.PositiveSmallIntegerField(
        default=5
    )
    title = models.CharField(
        max_length=200,
        blank=True
    )
    comment = models.TextField()
    is_verified = models.BooleanField(
        default=True
    )
    is_featured = models.BooleanField(
        default=False
    )
    owner_reply = models.TextField(
        blank=True,
        default=""
    )
    owner_replied_at = models.DateTimeField(
        null=True,
        blank=True
    )
    created_at = models.DateTimeField(
        auto_now_add=True
    )
    updated_at = models.DateTimeField(
        auto_now=True
    )

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Customer Review"
        verbose_name_plural = "Customer Reviews"

    def __str__(self):
        prod_title = self.product.name if self.product else "Storewide"
        return f"{self.rating}★ by {self.name} on {prod_title}"