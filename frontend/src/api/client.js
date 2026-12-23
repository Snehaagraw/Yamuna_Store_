import axios from "axios";
import {
  clearCatalogCache,
  emitCatalogUpdate,
  setCachedCategories,
  setCachedProducts,
} from "../utils/catalogCache";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

const isProdEdgeHost = () => {
  if (typeof window === "undefined") return false;
  const h = window.location.hostname;
  return (
    h === "yamunastore.com" ||
    h === "www.yamunastore.com" ||
    h.endsWith(".pages.dev")
  );
};

const isPublicCatalogUrl = (url = "", method = "get") => {
  if (method !== "get") return false;
  if (url.includes("all=true")) return false;
  if (typeof window !== "undefined" && window.location.pathname.startsWith("/admin")) {
    return false;
  }
  return (
    url.includes("/api/products") ||
    url.includes("/api/categories") ||
    url.includes("/api/reviews")
  );
};

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 26000,
});

// Deduplicate concurrent identical public GET requests across components
const inFlightPublicGets = new Map();
const rawGet = api.get.bind(api);

api.get = (url, config = {}) => {
  const isCatalog = isPublicCatalogUrl(url, "get");
  if (!isCatalog || config?.params?.fresh) {
    return rawGet(url, config);
  }

  const key = JSON.stringify([url, config?.params || null]);
  if (inFlightPublicGets.has(key)) {
    return inFlightPublicGets.get(key);
  }

  const promise = rawGet(url, config).finally(() => {
    inFlightPublicGets.delete(key);
  });
  inFlightPublicGets.set(key, promise);
  return promise;
};

function clearStorefrontCachesAndRevalidateEdge() {
  if (typeof window === "undefined") return;
  clearCatalogCache();
  if (isProdEdgeHost()) {
    fetch("/api/products/?fresh=1", { headers: { Accept: "application/json" } }).catch(() => {});
    fetch("/api/categories/?fresh=1", { headers: { Accept: "application/json" } }).catch(() => {});
    fetch("/api/reviews/?fresh=1", { headers: { Accept: "application/json" } }).catch(() => {});
  }
}

api.interceptors.request.use(
  (config) => {
    const url = config.url || "";
    const method = (config.method || "get").toLowerCase();
    const isCatalogGet = isPublicCatalogUrl(url, method);

    // Route public storefront catalog GETs through same-origin Cloudflare Edge Cache
    if (isCatalogGet && isProdEdgeHost() && !config._directFallback) {
      config.baseURL = "";
      config.timeout = config.timeout && config.timeout < 12000 ? config.timeout : 10000;
    } else if (
      (typeof window !== "undefined" && window.location.pathname.startsWith("/admin")) ||
      url.includes("/api/ping")
    ) {
      // Admin & wake-up calls talk directly to Render, which can take ~35-45s on free-tier cold start
      if (!config.timeout || config.timeout === 26000) {
        config.timeout = 55000;
      }
    }

    // Preserve any explicitly set Authorization header
    if (config.headers?.Authorization) {
      return config;
    }

    const adminToken = localStorage.getItem("admin_access_token");
    const customerToken =
      localStorage.getItem("yamuna_store_customer_token") ||
      localStorage.getItem("customer_access_token");

    // Only cache-bust non-catalog GET requests (e.g. Admin & Order status checks)
    if (method === "get" && !isCatalogGet) {
      config.params = config.params || {};
      if (!config.params._t) {
        config.params._t = Date.now();
      }
    }

    // 0. Never attach stale Authorization headers to auth login/register/reset/ping endpoints
    const isPublicAuthRequest =
      url.includes("/api/auth/login") ||
      url.includes("/api/auth/customer-login") ||
      url.includes("/api/auth/register") ||
      url.includes("/api/auth/reset-password") ||
      url.includes("/api/ping");

    if (isPublicAuthRequest) {
      return config;
    }

    // 1. Admin endpoints
    const isAdminEndpoint =
      url.includes("/api/auth/customers") ||
      url.includes("all=true") ||
      (url.startsWith("/api/categories/") && method !== "get") ||
      (url.startsWith("/api/products/") && method !== "get") ||
      (url.startsWith("/api/reviews/") && method !== "get") ||
      (url.includes("/api/orders/") && !url.includes("my-orders") && method !== "post");

    if (isAdminEndpoint && adminToken) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${adminToken}`;
      return config;
    }

    // 2. Customer authenticated endpoints
    const isCustomerEndpoint =
      url.includes("/api/auth/profile") ||
      url.includes("/api/auth/addresses") ||
      url.includes("/api/auth/me") ||
      url.includes("/api/orders/my-orders") ||
      (url.includes("/api/orders/") && method === "post");

    if (isCustomerEndpoint && customerToken) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${customerToken}`;
      return config;
    }

    // 3. Public GET endpoints (never attach expired Authorization tokens)
    if (isCatalogGet) {
      return config;
    }

    if (customerToken) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${customerToken}`;
    } else if (
      adminToken &&
      !url.includes("/api/auth/customer-login") &&
      !url.includes("/api/auth/register") &&
      !(url.includes("/api/reviews") && method === "post")
    ) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${adminToken}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

function triggerBackgroundDirectSync(url) {
  if (typeof window === "undefined" || !isProdEdgeHost() || !API_BASE_URL) return;
  if (!API_BASE_URL.startsWith("http")) return;

  const isProducts = url === "/api/products/" || url === "/api/products";
  const isCategories = url === "/api/categories/" || url === "/api/categories";
  if (!isProducts && !isCategories) return;

  const type = isProducts ? "products" : "categories";
  const throttleKey = `ys_bg_sync_${type}`;
  try {
    const lastSync = Number(sessionStorage.getItem(throttleKey) || 0);
    if (Date.now() - lastSync < 120000) return;
    sessionStorage.setItem(throttleKey, String(Date.now()));
  } catch {
    // ignore storage errors
  }

  axios
    .get(`${API_BASE_URL}${url}`, { timeout: 25000 })
    .then((res) => {
      if (Array.isArray(res.data) && res.data.length > 0) {
        if (isProducts) setCachedProducts(res.data);
        else setCachedCategories(res.data);
        emitCatalogUpdate(type, res.data);
      }
    })
    .catch(() => {
      // keep fast snapshot/KV data without disturbing user
    });
}

api.interceptors.response.use(
  (response) => {
    const method = (response.config?.method || "get").toLowerCase();
    const url = response.config?.url || "";
    if (
      ["post", "put", "patch", "delete"].includes(method) &&
      (url.includes("/api/products") || url.includes("/api/categories") || url.includes("/api/reviews"))
    ) {
      clearStorefrontCachesAndRevalidateEdge();
    }

    const cacheTag = String(response.headers?.["x-ys-cache"] || "").toUpperCase();
    if (
      method === "get" &&
      (cacheTag === "SNAPSHOT" || cacheTag === "KV-FALLBACK") &&
      isPublicCatalogUrl(url, method)
    ) {
      triggerBackgroundDirectSync(url);
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config || {};
    const status = error.response?.status;
    const method = (originalRequest.method || "get").toLowerCase();
    const url = originalRequest.url || "";

    // If Cloudflare Edge returned 5xx/timeout, try direct backend origin once before failing
    if (
      isPublicCatalogUrl(url, method) &&
      isProdEdgeHost() &&
      originalRequest.baseURL === "" &&
      !originalRequest._directFallback &&
      (!error.response || status >= 500)
    ) {
      originalRequest._directFallback = true;
      originalRequest.baseURL = API_BASE_URL;
      originalRequest.timeout = 22000;
      if (originalRequest.headers?.Authorization) {
        delete originalRequest.headers.Authorization;
      }
      return api(originalRequest);
    }

    // Polite retry on transient cold-start / 429 / 503 errors for public catalog GETs & Admin GETs
    const isAdminRead =
      method === "get" &&
      typeof window !== "undefined" &&
      window.location.pathname.startsWith("/admin");
    const isTransientFailure =
      (isPublicCatalogUrl(url, method) || isAdminRead) &&
      (!error.response ||
        error.code === "ECONNABORTED" ||
        status === 429 ||
        (status >= 500 && status <= 504));

    if (isTransientFailure) {
      const retryCount = originalRequest._transientRetries || 0;
      const maxRetries = isAdminRead ? 1 : 2;
      if (retryCount < maxRetries) {
        originalRequest._transientRetries = retryCount + 1;
        const delayMs = retryCount === 0 ? 1500 : 2500;
        await new Promise((r) => setTimeout(r, delayMs));
        return api(originalRequest);
      }
    }

    if (
      status === 401 &&
      (error.response?.data?.code === "token_not_valid" ||
        error.response?.data?.detail?.includes?.("token") ||
        error.response?.data?.detail?.includes?.("valid"))
    ) {
      if (
        !originalRequest._retry &&
        ((method === "get" &&
          (url.includes("/api/products/") ||
            url.includes("/api/categories/") ||
            url.includes("/api/reviews/")) &&
          !url.includes("all=true")) ||
          (method === "post" && url.includes("/api/reviews/")))
      ) {
        originalRequest._retry = true;
        delete originalRequest.headers?.Authorization;
        return api(originalRequest);
      }

      const authHeader = originalRequest?.headers?.Authorization || "";
      const adminToken = localStorage.getItem("admin_access_token");
      const adminRefresh = localStorage.getItem("admin_refresh_token");
      const customerToken =
        localStorage.getItem("yamuna_store_customer_token") ||
        localStorage.getItem("customer_access_token");
      const customerRefresh =
        localStorage.getItem("yamuna_store_customer_refresh") ||
        localStorage.getItem("customer_refresh_token");

      const isAdminAuthFailure =
        (adminToken && authHeader.includes(adminToken)) ||
        (typeof window !== "undefined" &&
          window.location.pathname.startsWith("/admin") &&
          Boolean(adminRefresh));

      if (
        !originalRequest._retry &&
        !url.includes("/api/auth/token/refresh/") &&
        !url.includes("/api/auth/login") &&
        !url.includes("/api/auth/customer-login") &&
        !url.includes("/api/auth/register")
      ) {
        if (isAdminAuthFailure && adminRefresh) {
          try {
            originalRequest._retry = true;
            const refreshRes = await axios.post(
              `${API_BASE_URL}/api/auth/token/refresh/`,
              { refresh: adminRefresh }
            );
            if (refreshRes.data?.access) {
              const newAdminAccess = refreshRes.data.access;
              localStorage.setItem("admin_access_token", newAdminAccess);
              if (refreshRes.data.refresh) {
                localStorage.setItem("admin_refresh_token", refreshRes.data.refresh);
              }
              originalRequest.headers = originalRequest.headers || {};
              originalRequest.headers.Authorization = `Bearer ${newAdminAccess}`;
              return api(originalRequest);
            }
          } catch {
            console.warn("Silent admin token refresh failed; session expired.");
          }
        } else if (customerRefresh) {
          try {
            originalRequest._retry = true;
            const refreshRes = await axios.post(
              `${API_BASE_URL}/api/auth/token/refresh/`,
              { refresh: customerRefresh }
            );

            if (refreshRes.data?.access) {
              const newAccess = refreshRes.data.access;
              localStorage.setItem("yamuna_store_customer_token", newAccess);
              if (refreshRes.data.refresh) {
                localStorage.setItem(
                  "yamuna_store_customer_refresh",
                  refreshRes.data.refresh
                );
              }
              originalRequest.headers = originalRequest.headers || {};
              originalRequest.headers.Authorization = `Bearer ${newAccess}`;
              return api(originalRequest);
            }
          } catch {
            console.warn("Silent token refresh failed; session expired.");
          }
        }
      }

      if (adminToken && authHeader.includes(adminToken)) {
        localStorage.removeItem("admin_access_token");
        localStorage.removeItem("admin_refresh_token");
      }
      if (customerToken && authHeader.includes(customerToken)) {
        localStorage.removeItem("yamuna_store_customer_token");
        localStorage.removeItem("yamuna_store_customer_refresh");
        localStorage.removeItem("yamuna_store_customer_user");
        localStorage.removeItem("customer_access_token");
      }
    }

    return Promise.reject(error);
  }
);

export default api;
export { API_BASE_URL };
