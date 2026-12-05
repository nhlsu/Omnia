import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { getCurrentUser } from "../../AppContext.jsx";
import {
  deleteGift,
  fetchRegistry,
  updateGift,
} from "../../services/ownerApi.js";
import BackHeader from "../../components/owner/BackHeader.jsx";
import GiftForm from "../../components/owner/GiftForm.jsx";
import { AlertIcon, TrashIcon } from "../../components/owner/icons.jsx";
import "./owner.css";
import "./AddGiftPage.css";
import "./EditGiftPage.css";

// W9 Edit gift, with the W9b "Remove this gift?" pop-up.
function EditGiftPage() {
  const navigate = useNavigate();
  const { registryId, giftId } = useParams();
  const [gift, setGift] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [showRemove, setShowRemove] = useState(false);
  const [removeError, setRemoveError] = useState("");
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    fetchRegistry(registryId)
      .then((data) => {
        const found = data.gifts.find((item) => item.id === giftId);
        if (!found) {
          setLoadError("Gift not found.");
        } else {
          setGift(found);
        }
      })
      .catch((err) => setLoadError(err.message))
      .finally(() => setLoading(false));
  }, [registryId, giftId]);

  if (!getCurrentUser()) {
    return <Navigate to="/login" replace />;
  }
  if (loading) {
    return (
      <div className="owner-page">
        <main className="owner-content">
          <p>Loading…</p>
        </main>
      </div>
    );
  }
  if (loadError) {
    return (
      <div className="owner-page">
        <main className="owner-content">
          <p className="home__error">{loadError}</p>
        </main>
      </div>
    );
  }

  const minQuantity = Math.max(1, gift.reservedUnits);

  // Who would lose something if the gift is removed (W9b sentence).
  const hasGuests = gift.reservedUnits > 0 || gift.pledged > 0;

  // Errors (e.g. the 409 "can't go below reserved") are shown by GiftForm.
  async function handleSave(values) {
    await updateGift(registryId, giftId, values);
    navigate(`/my-wishlists/${registryId}`);
  }

  // A failed remove deletes nothing: keep the pop-up open so the owner can retry.
  async function handleRemove() {
    setRemoving(true);
    setRemoveError("");
    try {
      await deleteGift(registryId, giftId);
      navigate(`/my-wishlists/${registryId}`);
    } catch (err) {
      if (err.status === 404) {
        // Already gone (another tab, or an admin): nothing to retry.
        navigate(`/my-wishlists/${registryId}`);
        return;
      }
      setRemoveError(err.message);
    } finally {
      setRemoving(false);
    }
  }

  const removeMessage = hasGuests
    ? `Guests have already reserved or pledged to “${gift.name}”. Removing it cancels their reservations and pledges.`
    : "This can't be undone.";

  return (
    <div className="owner-page">
      <BackHeader to={`/my-wishlists/${registryId}`} />

      <main className="owner-content">
        <h1 className="gift__title">Edit gift</h1>

        <GiftForm
          variant="edit"
          initial={gift}
          minQuantity={minQuantity}
          submitLabel="Save changes"
          onSubmit={handleSave}
          quantityNote={
            gift.reservedUnits > 0 ? (
              <div className="gift-banner gift-banner--warning" role="status">
                <AlertIcon size={18} />
                <p>
                  {gift.reservedUnits} of {gift.quantity} already reserved, so
                  the quantity can't go below {gift.reservedUnits}.
                </p>
              </div>
            ) : null
          }
          footer={
            <button
              type="button"
              className="edit__remove"
              onClick={() => setShowRemove(true)}
            >
              <TrashIcon size={18} />
              Remove gift
            </button>
          }
        />
      </main>

      {/* W9b: confirmation pop-up */}
      {showRemove && (
        <div
          className="modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-title"
        >
          <div className="modal__card">
            <div className="modal__icon">
              <TrashIcon size={28} />
            </div>
            <h2 id="remove-title" className="modal__title">
              Remove this gift?
            </h2>

            <p className="modal__text">{removeMessage}</p>

            {removeError && (
              <p className="gift__error" role="alert">
                {removeError}
              </p>
            )}

            <button
              type="button"
              className="modal__danger"
              onClick={handleRemove}
              disabled={removing}
            >
              Remove gift
            </button>
            <button
              type="button"
              className="modal__cancel"
              onClick={() => {
                setShowRemove(false);
                setRemoveError("");
              }}
            >
              Keep gift
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default EditGiftPage;