from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import CreateRazorpayOrderView, OrderViewSet, RazorpayWebhookView, VerifyRazorpayPaymentView

router = DefaultRouter()
router.register("orders", OrderViewSet, basename="orders")

urlpatterns = [
    path("create-order/", CreateRazorpayOrderView.as_view(), name="create-order"),
    path("verify-payment/", VerifyRazorpayPaymentView.as_view(), name="verify-payment"),
    path("webhook/", RazorpayWebhookView.as_view(), name="razorpay-webhook"),
    path("razorpay-webhook/", RazorpayWebhookView.as_view(), name="razorpay-webhook-alias"),
] + router.urls
