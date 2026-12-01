import hashlib
import hmac
import os
from django.db import transaction
from rest_framework import serializers
from .models import Order, OrderItem
from products.models import Product


def resolve_product_unit_price(product, size_name=""):
    """
    Compute the authoritative selling unit price for a product & optional size
    from database records, mirroring frontend CartContext discount handling.
    """
    if not product:
        return 0.0

    size_key = (size_name or "").strip()
    raw_price = float(product.price or 0)

    if size_key and product.size_prices and size_key in product.size_prices:
        try:
            sz_pr = float(product.size_prices[size_key])
            if sz_pr > 0:
                raw_price = sz_pr
        except (ValueError, TypeError):
            pass

    disc = float(getattr(product, "discount_percent", 0) or 0)
    orig_val = getattr(product, "original_price", None)
    orig = float(orig_val) if orig_val is not None else None

    if disc > 0 and orig and raw_price >= orig:
        raw_price = round(orig * (1.0 - disc / 100.0))

    return max(0.0, float(raw_price))


class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = [
            "id",
            "product",
            "product_name",
            "color",
            "size",
            "price",
            "quantity",
            "image_url",
        ]


class OrderSerializer(serializers.ModelSerializer):
    items = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "customer",
            "customer_name",
            "customer_phone",
            "customer_email",
            "shipping_address",
            "city",
            "state",
            "pincode",
            "country",
            "order_notes",
            "total_amount",
            "shipping_fee",
            "shipping_carrier",
            "total_weight",
            "payment_method",
            "transaction_id",
            "payment_status",
            "order_status",
            "tracking_number",
            "tracking_url",
            "shipped_at",
            "delivered_at",
            "delivery_notes",
            "items",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "order_number",
            "customer",
            "created_at",
            "updated_at",
        ]

    def get_items(self, obj):
        return OrderItemSerializer(obj.items.all(), many=True).data

    def create(self, validated_data):
        items_data = self.initial_data.get("items", [])
        validated_data.pop("items", None)

        request = self.context.get("request")
        if request and request.user and request.user.is_authenticated:
            validated_data["customer"] = request.user

        with transaction.atomic():
            # Step 1: Concurrency protection — acquire row-level locks and validate stock
            validated_order_items = []
            for item_data in items_data:
                raw_product_id = item_data.get("product_id") or item_data.get("product")
                try:
                    quantity = int(item_data.get("quantity", 1))
                except (ValueError, TypeError):
                    raise serializers.ValidationError("Invalid item quantity.")

                if quantity < 1:
                    raise serializers.ValidationError("Item quantity must be at least 1.")

                size_name = item_data.get("size")

                # If size not directly in item_data, check if included in name e.g. "Gopi Dress (M)"
                if not size_name and item_data.get("name") and "(" in item_data.get("name") and ")" in item_data.get("name"):
                    try:
                        size_name = item_data.get("name").split("(")[-1].split(")")[0].strip()
                    except Exception:
                        size_name = None

                color_val = (item_data.get("color") or "").strip()
                # If color not provided, check if in name e.g. "Gopi Dress · Color: Red · Size: S"
                if not color_val and item_data.get("name") and "Color:" in item_data.get("name"):
                    try:
                        color_val = item_data.get("name").split("Color:")[-1].split("·")[0].split("(")[0].strip()
                    except Exception:
                        color_val = ""

                product_instance = None
                if raw_product_id:
                    # select_for_update() locks the database row until the transaction commits
                    product_instance = Product.objects.select_for_update().filter(id=raw_product_id).first()
                    if product_instance:
                        if product_instance.stock_status == "Out of Stock":
                            raise serializers.ValidationError(
                                f"Sorry, '{product_instance.name}' is currently out of stock."
                            )

                        if color_val and getattr(product_instance, "color_inventory", None):
                            for c_key, c_status in product_instance.color_inventory.items():
                                if (
                                    c_key.strip().lower() == color_val.lower()
                                    and str(c_status).strip().lower() == "out of stock"
                                ):
                                    raise serializers.ValidationError(
                                        f"Sorry, '{product_instance.name}' ({color_val}) is currently out of stock."
                                    )

                        if size_name and product_instance.size_inventory:
                            current_size_stock = int(product_instance.size_inventory.get(size_name, 0))
                            if current_size_stock < quantity:
                                raise serializers.ValidationError(
                                    f"Insufficient stock for '{product_instance.name}' ({size_name}). "
                                    f"Only {current_size_stock} available, but {quantity} requested."
                                )

                # Server-authoritative item price lookup from Product database model
                if product_instance:
                    item_price = resolve_product_unit_price(product_instance, size_name)
                else:
                    try:
                        item_price = max(0.0, float(item_data.get("price", 0)))
                    except (ValueError, TypeError):
                        item_price = 0.0

                validated_order_items.append({
                    "product": product_instance,
                    "product_name": item_data.get("name") or (product_instance.name if product_instance else "Devotional Attire"),
                    "color": color_val,
                    "size_name": size_name or "",
                    "price": item_price,
                    "quantity": quantity,
                    "image_url": item_data.get("image") or item_data.get("image_url") or "",
                })

            # Recalculate total_amount server-side from true database prices + non-negative shipping_fee
            server_subtotal = sum(item["price"] * item["quantity"] for item in validated_order_items)
            try:
                server_shipping = max(0.0, float(validated_data.get("shipping_fee") or 0))
            except (ValueError, TypeError):
                server_shipping = 0.0

            validated_data["shipping_fee"] = round(server_shipping, 2)
            if server_subtotal > 0:
                validated_data["total_amount"] = round(server_subtotal + server_shipping, 2)

            # Payment status integrity: prevent non-staff clients from forging "Paid" orders
            is_staff_user = bool(request and request.user and request.user.is_authenticated and request.user.is_staff)
            if not is_staff_user and validated_data.get("payment_status") == "Paid":
                tx_id = (validated_data.get("transaction_id") or "").strip()
                rzp_order_id = (self.initial_data.get("razorpay_order_id") or "").strip()
                rzp_signature = (self.initial_data.get("razorpay_signature") or "").strip()
                key_secret = os.getenv("RAZORPAY_KEY_SECRET", "").strip()

                verified_paid = False
                if rzp_order_id and rzp_signature and tx_id and key_secret:
                    msg = f"{rzp_order_id}|{tx_id}".encode("utf-8")
                    expected_sig = hmac.new(key_secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()
                    if not hmac.compare_digest(expected_sig, rzp_signature):
                        raise serializers.ValidationError("Razorpay payment signature verification failed.")
                    verified_paid = True
                elif tx_id.startswith("pay_"):
                    try:
                        from .views import get_razorpay_client
                        client, _, _ = get_razorpay_client()
                        if client:
                            rzp_payment = client.payment.fetch(tx_id)
                            if rzp_payment.get("status") in ("captured", "authorized"):
                                verified_paid = True
                    except Exception:
                        verified_paid = False

                if not verified_paid:
                    validated_data["payment_status"] = "Pending Verification"
                    validated_data["order_status"] = "Pending"

            # Step 2: Create order record
            order = Order.objects.create(**validated_data)

            # Step 3: Create order items and safely deduct stock
            for item in validated_order_items:
                OrderItem.objects.create(
                    order=order,
                    product=item["product"],
                    product_name=item["product_name"],
                    color=item["color"],
                    size=item["size_name"],
                    price=item["price"],
                    quantity=item["quantity"],
                    image_url=item["image_url"],
                )

                if item["product"] and item["size_name"]:
                    item["product"].deduct_size_stock(item["size_name"], quantity=item["quantity"])

            # Step 4: Automatically save or update customer's delivery address
            if request and request.user and request.user.is_authenticated:
                try:
                    from accounts.models import CustomerAddress
                    addr_obj, _ = CustomerAddress.objects.get_or_create(user=request.user)
                    addr_obj.name = validated_data.get("customer_name") or addr_obj.name
                    addr_obj.phone = validated_data.get("customer_phone") or addr_obj.phone
                    addr_obj.address = validated_data.get("shipping_address") or addr_obj.address
                    addr_obj.city = validated_data.get("city") or addr_obj.city
                    addr_obj.state = validated_data.get("state") or addr_obj.state
                    addr_obj.pincode = validated_data.get("pincode") or addr_obj.pincode
                    addr_obj.country = validated_data.get("country") or addr_obj.country
                    addr_obj.save()
                except Exception:
                    pass

            return order
