import { useEffect, useMemo, useState } from "react";
import api from "../../api/client";

import "./AdminReviews.css";

const QUICK_REPLY_TEMPLATES = [
  "Radhe Radhe 🙏 Thank you so much for your kind blessings and support from Sri Vrindavan Dham.",
  "Hare Krishna! We are delighted you loved the fabric and craftsmanship. Looking forward to serving you again.",
  "Radhe Radhe! Thank you for sharing your feedback — your words encourage our Vrindavan artisans deeply.",
];

function AdminReviews() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [filterTab, setFilterTab] = useState("all"); // all | pending_reply | replied | featured
  const [searchQuery, setSearchQuery] = useState("");

  // Inline reply state
  const [replyingId, setReplyingId] = useState(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [savingReply, setSavingReply] = useState(false);

  // Edit modal state
  const [editingReview, setEditingReview] = useState(null);
  const [editForm, setEditForm] = useState({
    name: "",
    location: "",
    rating: 5,
    title: "",
    comment: "",
    is_featured: false,
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirmation state
  const [deletingReview, setDeletingReview] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const showSuccess = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(""), 4000);
  };

  const getAdminHeaders = () => {
    const token = localStorage.getItem("admin_access_token");
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const fetchReviews = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await api.get("/api/reviews/", {
        params: { fresh: 1, _t: Date.now() },
        headers: getAdminHeaders(),
      });
      const list = Array.isArray(res.data)
        ? res.data
        : res.data?.results || [];
      setReviews(list);
    } catch (err) {
      console.error("Failed to fetch admin reviews:", err);
      setError("Unable to load reviews right now. Please try refreshing.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, []);

  const stats = useMemo(() => {
    const total = reviews.length;
    const replied = reviews.filter((r) => Boolean((r.owner_reply || "").trim())).length;
    const pending = total - replied;
    const featured = reviews.filter((r) => r.is_featured).length;
    return { total, replied, pending, featured };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reviews.filter((r) => {
      const hasReply = Boolean((r.owner_reply || "").trim());
      if (filterTab === "pending_reply" && hasReply) return false;
      if (filterTab === "replied" && !hasReply) return false;
      if (filterTab === "featured" && !r.is_featured) return false;

      if (!q) return true;
      return [r.name, r.location, r.title, r.comment, r.product_name, r.owner_reply]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q));
    });
  }, [reviews, filterTab, searchQuery]);

  // Reply Handlers
  const handleStartReply = (review) => {
    setReplyingId(review.id);
    setReplyDraft(review.owner_reply || "");
    setError("");
  };

  const handleSaveReply = async (reviewId, nextReplyText) => {
    const token = localStorage.getItem("admin_access_token");
    if (!token) {
      setError("Admin session expired. Please log in again.");
      return;
    }

    try {
      setSavingReply(true);
      setError("");
      const res = await api.patch(
        `/api/reviews/${reviewId}/`,
        { owner_reply: nextReplyText },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setReviews((prev) =>
        prev.map((item) => (item.id === reviewId ? res.data : item))
      );
      setReplyingId(null);
      setReplyDraft("");
      showSuccess(
        nextReplyText.trim()
          ? "Owner reply saved and published."
          : "Owner reply cleared."
      );
    } catch (err) {
      console.error("Failed to save owner reply:", err);
      setError(
        err.response?.data?.detail ||
          "Failed to update reply. Please check your admin session."
      );
    } finally {
      setSavingReply(false);
    }
  };

  // Edit Handlers
  const handleOpenEdit = (review) => {
    setEditingReview(review);
    setEditForm({
      name: review.name || "",
      location: review.location || "",
      rating: Number(review.rating || 5),
      title: review.title || "",
      comment: review.comment || "",
      is_featured: Boolean(review.is_featured),
    });
    setError("");
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingReview) return;

    const token = localStorage.getItem("admin_access_token");
    if (!token) {
      setError("Admin session expired. Please log in again.");
      return;
    }

    if (!editForm.name.trim() || !editForm.comment.trim()) {
      setError("Customer name and review text are required.");
      return;
    }

    try {
      setSavingEdit(true);
      setError("");
      const res = await api.patch(
        `/api/reviews/${editingReview.id}/`,
        {
          name: editForm.name.trim(),
          location: editForm.location.trim() || "India",
          rating: Number(editForm.rating),
          title: editForm.title.trim(),
          comment: editForm.comment.trim(),
          is_featured: Boolean(editForm.is_featured),
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setReviews((prev) =>
        prev.map((item) => (item.id === editingReview.id ? res.data : item))
      );
      setEditingReview(null);
      showSuccess("Review updated successfully.");
    } catch (err) {
      console.error("Failed to update review:", err);
      setError(
        err.response?.data?.detail || "Unable to update review. Please try again."
      );
    } finally {
      setSavingEdit(false);
    }
  };

  // Delete Handlers
  const handleConfirmDelete = async () => {
    if (!deletingReview) return;

    const token = localStorage.getItem("admin_access_token");
    if (!token) {
      setError("Admin session expired. Please log in again.");
      return;
    }

    try {
      setDeleting(true);
      setError("");
      await api.delete(`/api/reviews/${deletingReview.id}/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setReviews((prev) => prev.filter((item) => item.id !== deletingReview.id));
      setDeletingReview(null);
      showSuccess("Review deleted cleanly.");
    } catch (err) {
      console.error("Failed to delete review:", err);
      setError(
        err.response?.data?.detail || "Failed to delete review. Please try again."
      );
    } finally {
      setDeleting(false);
    }
  };

  const formatDate = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <section className="admin-reviews-section">
      <div className="admin-reviews-top">
        <div className="admin-reviews-heading">
          <span>DEVOTEE TESTIMONIALS</span>
          <h2>Manage Reviews &amp; Replies</h2>
          <p>
            Edit typos, remove duplicate submissions, or post an official owner
            reply visible on the storefront.
          </p>
        </div>

        <button
          type="button"
          className="admin-refresh-btn"
          onClick={fetchReviews}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "↻ Refresh"}
        </button>
      </div>

      {successMsg && (
        <div className="admin-reviews-alert success">
          <span>{successMsg}</span>
        </div>
      )}
      {error && (
        <div className="admin-reviews-alert error">
          <span>{error}</span>
        </div>
      )}

      {/* Quick Filter & Search Controls */}
      <div className="admin-reviews-controls">
        <div className="admin-reviews-filter-pills">
          <button
            type="button"
            className={`admin-rev-pill ${filterTab === "all" ? "active" : ""}`}
            onClick={() => setFilterTab("all")}
          >
            All ({stats.total})
          </button>
          <button
            type="button"
            className={`admin-rev-pill ${
              filterTab === "pending_reply" ? "active" : ""
            }`}
            onClick={() => setFilterTab("pending_reply")}
          >
            Needs Reply ({stats.pending})
          </button>
          <button
            type="button"
            className={`admin-rev-pill ${filterTab === "replied" ? "active" : ""}`}
            onClick={() => setFilterTab("replied")}
          >
            Replied ({stats.replied})
          </button>
          <button
            type="button"
            className={`admin-rev-pill ${filterTab === "featured" ? "active" : ""}`}
            onClick={() => setFilterTab("featured")}
          >
            Featured ({stats.featured})
          </button>
        </div>

        <input
          type="search"
          className="admin-reviews-search"
          placeholder="Search customer, city, or review text..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="admin-reviews-empty">Loading customer reviews...</div>
      ) : filteredReviews.length === 0 ? (
        <div className="admin-reviews-empty">
          No matching customer reviews found.
        </div>
      ) : (
        <div className="admin-reviews-list">
          {filteredReviews.map((review) => {
            const isReplying = replyingId === review.id;
            const hasReply = Boolean((review.owner_reply || "").trim());

            return (
              <article key={review.id} className="admin-review-card">
                <div className="admin-review-card-top">
                  <div className="admin-review-meta">
                    <span className="admin-review-stars">
                      {"★".repeat(review.rating || 5)}
                      {"☆".repeat(Math.max(0, 5 - (review.rating || 5)))}
                    </span>
                    <strong className="admin-review-author">{review.name}</strong>
                    <span className="admin-review-location">
                      · {review.location || "India"}
                    </span>
                    {review.product_name ? (
                      <span className="admin-rev-tag">
                        Product: {review.product_name}
                      </span>
                    ) : (
                      <span className="admin-rev-tag is-store">Store Review</span>
                    )}
                    {review.is_featured && (
                      <span className="admin-rev-tag is-featured">Featured</span>
                    )}
                    {review.created_at && (
                      <span className="admin-review-date">
                        {formatDate(review.created_at)}
                      </span>
                    )}
                  </div>

                  <div className="admin-review-actions">
                    <button
                      type="button"
                      className="admin-rev-btn is-reply"
                      onClick={() => handleStartReply(review)}
                    >
                      {hasReply ? "Edit Reply" : "Reply"}
                    </button>
                    <button
                      type="button"
                      className="admin-rev-btn"
                      onClick={() => handleOpenEdit(review)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="admin-rev-btn is-delete"
                      onClick={() => setDeletingReview(review)}
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {review.title && (
                  <h3 className="admin-review-title">"{review.title}"</h3>
                )}
                <p className="admin-review-comment">{review.comment}</p>

                {hasReply && !isReplying && (
                  <div className="admin-owner-reply-box">
                    <div className="admin-owner-reply-top">
                      <span>॥ राधे राधे ॥ · Yamuna Store Owner Reply</span>
                      {review.owner_replied_at && (
                        <small>{formatDate(review.owner_replied_at)}</small>
                      )}
                    </div>
                    <p>{review.owner_reply}</p>
                  </div>
                )}

                {isReplying && (
                  <div className="admin-reply-editor">
                    <div className="admin-reply-quick-row">
                      <span>Quick replies:</span>
                      {QUICK_REPLY_TEMPLATES.map((tpl, i) => (
                        <button
                          key={i}
                          type="button"
                          className="admin-reply-template-chip"
                          onClick={() => setReplyDraft(tpl)}
                        >
                          Template {i + 1}
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={3}
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      placeholder="Write a warm owner reply to thank or address the devotee..."
                    />
                    <div className="admin-reply-editor-actions">
                      {hasReply && (
                        <button
                          type="button"
                          className="admin-rev-btn is-delete"
                          onClick={() => handleSaveReply(review.id, "")}
                          disabled={savingReply}
                        >
                          Remove Reply
                        </button>
                      )}
                      <button
                        type="button"
                        className="admin-rev-btn"
                        onClick={() => {
                          setReplyingId(null);
                          setReplyDraft("");
                        }}
                        disabled={savingReply}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="admin-rev-btn is-primary"
                        onClick={() => handleSaveReply(review.id, replyDraft)}
                        disabled={savingReply || !replyDraft.trim()}
                      >
                        {savingReply ? "Saving..." : "Save Reply"}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Edit Review Modal */}
      {editingReview && (
        <div
          className="admin-review-modal-backdrop"
          onClick={() => setEditingReview(null)}
        >
          <div
            className="admin-review-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="admin-review-modal-header">
              <h3>Edit Customer Review</h3>
              <button
                type="button"
                className="admin-modal-close-x"
                onClick={() => setEditingReview(null)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="admin-review-edit-form">
              <div className="admin-edit-row">
                <label>
                  Customer Name *
                  <input
                    type="text"
                    value={editForm.name}
                    onChange={(e) =>
                      setEditForm({ ...editForm, name: e.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  City / Temple
                  <input
                    type="text"
                    value={editForm.location}
                    onChange={(e) =>
                      setEditForm({ ...editForm, location: e.target.value })
                    }
                  />
                </label>
              </div>

              <div className="admin-edit-row">
                <label>
                  Star Rating
                  <select
                    value={editForm.rating}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        rating: Number(e.target.value),
                      })
                    }
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} Star{n > 1 ? "s" : ""}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="admin-edit-checkbox">
                  <input
                    type="checkbox"
                    checked={editForm.is_featured}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        is_featured: e.target.checked,
                      })
                    }
                  />
                  <span>Mark as Featured</span>
                </label>
              </div>

              <label>
                Review Headline
                <input
                  type="text"
                  value={editForm.title}
                  onChange={(e) =>
                    setEditForm({ ...editForm, title: e.target.value })
                  }
                />
              </label>

              <label>
                Review Comment *
                <textarea
                  rows={4}
                  value={editForm.comment}
                  onChange={(e) =>
                    setEditForm({ ...editForm, comment: e.target.value })
                  }
                  required
                />
              </label>

              <div className="admin-review-modal-footer">
                <button
                  type="button"
                  className="admin-rev-btn"
                  onClick={() => setEditingReview(null)}
                  disabled={savingEdit}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="admin-rev-btn is-primary"
                  disabled={savingEdit}
                >
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingReview && (
        <div
          className="admin-review-modal-backdrop"
          onClick={() => setDeletingReview(null)}
        >
          <div
            className="admin-review-modal is-narrow"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="admin-review-modal-header">
              <h3>Delete Review</h3>
              <button
                type="button"
                className="admin-modal-close-x"
                onClick={() => setDeletingReview(null)}
              >
                ✕
              </button>
            </div>
            <p className="admin-delete-copy">
              Are you sure you want to permanently remove this review by{" "}
              <strong>{deletingReview.name}</strong>?
            </p>
            <blockquote className="admin-delete-preview">
              "{deletingReview.comment}"
            </blockquote>
            <div className="admin-review-modal-footer">
              <button
                type="button"
                className="admin-rev-btn"
                onClick={() => setDeletingReview(null)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="admin-rev-btn is-delete-solid"
                onClick={handleConfirmDelete}
                disabled={deleting}
              >
                {deleting ? "Deleting..." : "Delete Review"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default AdminReviews;
