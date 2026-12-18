import sys
import traceback
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path

def custom_500(request):
    from django.conf import settings
    if settings.DEBUG:
        exc_type, exc_value, _ = sys.exc_info()
        return JsonResponse({
            "error": "Server Error (500)",
            "exception_type": str(exc_type),
            "exception_value": str(exc_value),
            "traceback": traceback.format_exc(),
        }, status=500)
    return JsonResponse({
        "error": "Server Error (500)",
        "message": "An unexpected error occurred. Please try again or contact support.",
    }, status=500)

handler500 = custom_500

from products.views import dynamic_sitemap_xml, google_merchant_feed_xml

urlpatterns = [
    path("sitemap.xml", dynamic_sitemap_xml),
    path("api/sitemap.xml", dynamic_sitemap_xml),
    path("merchant-feed.xml", google_merchant_feed_xml),
    path("api/merchant-feed.xml", google_merchant_feed_xml),
    path("api/ping/", lambda r: JsonResponse({"status": "ok", "version": "latest-live"})),
    path("admin/", admin.site.urls),
    path("api/", include("products.urls")),
    path("api/", include("orders.urls")),
    path("api/auth/", include("accounts.urls")),
]