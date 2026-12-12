import os
from django.contrib.auth.models import User
from django.db.models import Sum, Q
from rest_framework import permissions, status
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.throttling import AnonRateThrottle
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView


from .models import CustomerAddress


class AuthRateThrottle(AnonRateThrottle):
    scope = "auth"


def get_user_saved_address(user):
    """
    Returns the user's saved delivery address dictionary.
    If no CustomerAddress record exists yet, checks for past orders
    and initializes CustomerAddress from the most recent order.
    """
    if not user or not user.is_authenticated:
        return None

    address_obj = getattr(user, "address", None)
    if address_obj:
        return address_obj.to_dict()

    try:
        from orders.models import Order
        latest_order = Order.objects.filter(customer=user).order_by("-created_at").first()
        if not latest_order and user.email:
            latest_order = Order.objects.filter(customer_email__iexact=user.email).order_by("-created_at").first()

        if latest_order:
            country_val = getattr(latest_order, "country", "India") or "India"
            address_obj = CustomerAddress.objects.create(
                user=user,
                name=latest_order.customer_name,
                phone=latest_order.customer_phone,
                country=country_val,
                address=latest_order.shipping_address,
                city=latest_order.city,
                state=latest_order.state,
                pincode=latest_order.pincode,
            )
            return address_obj.to_dict()
    except Exception:
        pass

    return None


# -----------------------------------------------------------------------------
# ADMIN AUTHENTICATION
# -----------------------------------------------------------------------------

def _clean_str(val):
    if not val:
        return ""
    s = str(val).strip()
    if (s.startswith('"') and s.endswith('"')) or (s.startswith("'") and s.endswith("'")):
        s = s[1:-1].strip()
    return s

def _get_render_env(*keys):
    env_lower = {k.lower(): v for k, v in os.environ.items()}
    for key in keys:
        if key.lower() in env_lower and env_lower[key.lower()]:
            return _clean_str(env_lower[key.lower()])
    return ""

class AdminLoginSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        from django.db import close_old_connections
        close_old_connections()

        raw_uname = _clean_str(attrs.get("username", ""))
        raw_pass = attrs.get("password", "")

        try:
            configured_pass = _get_render_env("ADMIN_PASSWORD", "ADMIN_PASS", "ADMIN_SECRET")
            configured_user = _get_render_env("ADMIN_USERNAME", "ADMIN_NAME", "ADMIN_USER", "ADMIN")

            # If the password entered matches Render's configured password,
            # synchronize the admin account on-demand so login always succeeds without manual setup.
            if configured_pass and (raw_pass == configured_pass or _clean_str(raw_pass) == configured_pass):
                user = (
                    User.objects.filter(username__iexact=raw_uname).first()
                    or (User.objects.filter(username__iexact=configured_user).first() if configured_user else None)
                    or User.objects.filter(username="yamunastore").first()
                )
                if user:
                    user.set_password(raw_pass)
                    user.is_staff = True
                    user.is_superuser = True
                    user.is_active = True
                    user.save()
                    attrs["username"] = user.username
                else:
                    target_name = raw_uname or configured_user or "yamunastore"
                    user = User.objects.create_superuser(
                        username=target_name,
                        email=os.getenv("ADMIN_EMAIL", "agrawaljii31415@gmail.com"),
                        password=raw_pass,
                    )
                    attrs["username"] = user.username
            else:
                # Standard authentication path: resolve staff username case-insensitively
                matched_staff = User.objects.filter(username__iexact=raw_uname, is_staff=True).first()
                if matched_staff:
                    attrs["username"] = matched_staff.username
                else:
                    attrs["username"] = raw_uname
        except Exception as sync_err:
            print(f"[AdminAuth] Note during sync: {sync_err}")
            attrs["username"] = raw_uname

        data = super().validate(attrs)

        if not self.user.is_staff:
            raise AuthenticationFailed(
                "This account does not have administrator access."
            )

        data["user"] = {
            "id": self.user.id,
            "username": self.user.username,
            "email": self.user.email,
            "first_name": self.user.first_name,
            "is_staff": self.user.is_staff,
        }

        return data


class AdminLoginView(TokenObtainPairView):
    serializer_class = AdminLoginSerializer
    throttle_classes = [AuthRateThrottle]


class AuthStatusCheckView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        return Response({
            "status": "online",
            "message": "Authentication service is operational.",
        })


# -----------------------------------------------------------------------------
# CUSTOMER AUTHENTICATION
# -----------------------------------------------------------------------------

class CustomerLoginSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        identifier = attrs.get("username", "").strip()

        # Support flexible login by username, email, or first_name (case-insensitive)
        matched_user = (
            User.objects.filter(username__iexact=identifier).first()
            or User.objects.filter(email__iexact=identifier).first()
            or User.objects.filter(first_name__iexact=identifier).first()
        )
        if matched_user:
            attrs["username"] = matched_user.username

        data = super().validate(attrs)

        data["user"] = {
            "id": self.user.id,
            "username": self.user.username,
            "email": self.user.email,
            "first_name": self.user.first_name,
            "last_name": self.user.last_name,
            "is_staff": self.user.is_staff,
            "saved_address": get_user_saved_address(self.user),
        }

        return data


class CustomerLoginView(TokenObtainPairView):
    serializer_class = CustomerLoginSerializer
    throttle_classes = [AuthRateThrottle]


class CustomerRegisterView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        username = request.data.get("username", "").strip()
        email = request.data.get("email", "").strip()
        password = request.data.get("password", "").strip()
        first_name = request.data.get("name", "").strip() or request.data.get("first_name", "").strip()

        if not username:
            # If username is omitted, use email as username
            username = email

        if not username or not password:
            return Response(
                {"error": "Please provide a valid username/email and password."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if len(password) < 6:
            return Response(
                {"error": "Password should be at least 6 characters long."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if User.objects.filter(username__iexact=username).exists():
            return Response(
                {"error": "An account with this username already exists."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if email and User.objects.filter(email__iexact=email).exists():
            return Response(
                {"error": "An account with this email address already exists."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Create new customer user
        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            first_name=first_name,
            is_staff=False,
        )

        # Reconnect any previous orders placed with this email
        try:
            from orders.models import Order
            if email:
                Order.objects.filter(customer__isnull=True, customer_email__iexact=email).update(customer=user)
        except Exception:
            pass

        # Generate JWT tokens so user is immediately logged in
        refresh = RefreshToken.for_user(user)

        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": {
                    "id": user.id,
                    "username": user.username,
                    "email": user.email,
                    "first_name": user.first_name,
                    "last_name": user.last_name,
                    "is_staff": user.is_staff,
                    "saved_address": get_user_saved_address(user),
                },
                "message": "Account created successfully.",
            },
            status=status.HTTP_201_CREATED,
        )


class CustomerProfileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        return Response(
            {
                "id": user.id,
                "username": user.username,
                "email": user.email,
                "first_name": user.first_name,
                "last_name": user.last_name,
                "is_staff": user.is_staff,
                "saved_address": get_user_saved_address(user),
            }
        )

    def put(self, request):
        user = request.user
        first_name = request.data.get("first_name")
        if first_name is not None:
            user.first_name = first_name.strip()
            user.save()

        address_data = request.data.get("saved_address") or request.data
        address_obj, _ = CustomerAddress.objects.get_or_create(user=user)

        if "country" in address_data:
            address_obj.country = str(address_data.get("country") or "India").strip() or "India"
        if "name" in address_data:
            address_obj.name = str(address_data.get("name") or "").strip()
        if "phone" in address_data:
            address_obj.phone = str(address_data.get("phone") or "").strip()
        if "address" in address_data:
            address_obj.address = str(address_data.get("address") or "").strip()
        if "city" in address_data:
            address_obj.city = str(address_data.get("city") or "").strip()
        if "state" in address_data:
            address_obj.state = str(address_data.get("state") or "").strip()
        if "pincode" in address_data:
            address_obj.pincode = str(address_data.get("pincode") or "").strip()

        address_obj.save()

        return Response(
            {
                "id": user.id,
                "username": user.username,
                "email": user.email,
                "first_name": user.first_name,
                "last_name": user.last_name,
                "is_staff": user.is_staff,
                "saved_address": address_obj.to_dict(),
                "message": "Delivery address saved successfully.",
            },
            status=status.HTTP_200_OK,
        )

    def patch(self, request):
        return self.put(request)


class CustomerResetPasswordView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        import re
        from .models import CustomerAddress

        identifier = (request.data.get("email") or request.data.get("username") or "").strip()
        new_password = (request.data.get("new_password") or request.data.get("password") or "").strip()
        phone_input = (request.data.get("phone") or "").strip()

        if not identifier or not new_password:
            return Response(
                {"error": "Please provide your email/username and a new password."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if len(new_password) < 6:
            return Response(
                {"error": "Password should be at least 6 characters long."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Lookup strictly by username or email (never by first_name)
        user = (
            User.objects.filter(username__iexact=identifier).first()
            or User.objects.filter(email__iexact=identifier).first()
        )

        if not user:
            return Response(
                {"error": "No customer account found matching this email or username."},
                status=status.HTTP_404_NOT_FOUND,
            )

        # Administrative and staff accounts must NEVER be reset via customer endpoint
        if user.is_staff or user.is_superuser:
            return Response(
                {"error": "Administrative accounts cannot be reset via customer self-service. Please contact the system administrator."},
                status=status.HTTP_403_FORBIDDEN,
            )

        # Account ownership verification via registered phone number
        user_known_phones = []
        user_addr = getattr(user, "address", None)
        if user_addr and user_addr.phone:
            user_known_phones.append(user_addr.phone)

        # Also check past orders
        try:
            from orders.models import Order
            past_orders = Order.objects.filter(
                Q(customer=user) | (Q(customer__isnull=True) & Q(customer_email__iexact=user.email))
            ).values_list("customer_phone", flat=True)[:5]
            user_known_phones.extend([p for p in past_orders if p])
        except Exception:
            pass

        # Never allow unverified password reset if account has no registered phone on record
        if not user_known_phones:
            return Response(
                {
                    "error": (
                        "No verified mobile number is linked to this account yet. "
                        "For account protection, please contact Yamuna Store support on WhatsApp (+91 8533804168) to recover your password."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not phone_input:
            return Response(
                {"error": "Please enter your registered mobile number for account verification."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        clean_input = re.sub(r"\D", "", phone_input)[-10:]
        matched = len(clean_input) >= 7 and any(
            len(re.sub(r"\D", "", p)[-10:]) >= 7 and re.sub(r"\D", "", p)[-10:] == clean_input
            for p in user_known_phones
        )

        if not matched:
            return Response(
                {"error": "The mobile number provided does not match our records for this account. For assistance, please contact store support directly on WhatsApp (+91 8533804168)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.set_password(new_password)
        user.save()

        return Response(
            {"message": "Password updated successfully. You can now sign in with your new password."},
            status=status.HTTP_200_OK,
        )


class AdminCustomerListView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        from orders.models import Order

        customers = User.objects.filter(is_staff=False).order_by("-date_joined")
        customer_list = []

        for user in customers:
            user_orders = Order.objects.filter(
                Q(customer=user) | (Q(customer__isnull=True) & Q(customer_email__iexact=user.email))
            ).order_by("-created_at")

            order_count = user_orders.count()
            total_spent = user_orders.aggregate(total=Sum("total_amount"))["total"] or 0
            latest_order = user_orders.first()
            user_address = getattr(user, "address", None)

            customer_phone = (user_address.phone if (user_address and user_address.phone) else None) or (latest_order.customer_phone if latest_order else "N/A")
            customer_city = (user_address.city if (user_address and user_address.city) else None) or (latest_order.city if latest_order else "N/A")
            customer_state = (user_address.state if (user_address and user_address.state) else None) or (latest_order.state if latest_order else "")
            customer_country = (user_address.country if (user_address and user_address.country) else None) or (getattr(latest_order, "country", "India") if latest_order else "India")

            orders_data = []
            for o in user_orders:
                items_data = [
                    {
                        "id": item.id,
                        "product_id": item.product_id,
                        "product_name": item.product_name,
                        "color": item.color,
                        "size": item.size,
                        "price": float(item.price),
                        "quantity": item.quantity,
                        "image_url": item.image_url,
                    }
                    for item in o.items.all()
                ]
                orders_data.append({
                    "id": o.id,
                    "order_number": o.order_number,
                    "created_at": o.created_at,
                    "total_amount": float(o.total_amount),
                    "shipping_fee": float(o.shipping_fee or 0),
                    "shipping_carrier": o.shipping_carrier,
                    "total_weight": o.total_weight,
                    "order_status": o.order_status,
                    "payment_status": o.payment_status,
                    "payment_method": o.payment_method,
                    "transaction_id": o.transaction_id,
                    "shipping_address": o.shipping_address,
                    "city": o.city,
                    "state": o.state,
                    "pincode": o.pincode,
                    "country": o.country,
                    "items": items_data,
                })

            customer_list.append({
                "id": user.id,
                "name": user.first_name or user.username,
                "username": user.username,
                "email": user.email,
                "date_joined": user.date_joined,
                "order_count": order_count,
                "total_spent": float(total_spent),
                "last_order_date": latest_order.created_at if latest_order else None,
                "phone": customer_phone,
                "city": customer_city,
                "state": customer_state,
                "country": customer_country,
                "orders": orders_data,
            })

        return Response(customer_list, status=status.HTTP_200_OK)


class AdminCustomerDetailView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def delete(self, request, pk):
        try:
            user = User.objects.get(pk=pk, is_staff=False)
        except User.DoesNotExist:
            return Response(
                {"error": "Customer account not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        customer_name = user.first_name or user.username
        user.delete()

        return Response(
            {"message": f"Customer '{customer_name}' has been deleted successfully."},
            status=status.HTTP_200_OK,
        )