import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { getCurrentUser, REGISTRY_STATUS, VISIBILITY } from "../../AppContext.jsx";
import { fetchRegistry, updateRegistry } from "../../services/ownerApi.js";
import BackHeader from "../../components/owner/BackHeader.jsx";
import "./owner.css";
import "./WishlistSettingsPage.css";

// The three choices on W10 (titles and descriptions from Figma).
const OPTIONS = [
  {
    value: VISIBILITY.PUBLIC,
    title: "Public",
    text: "Anyone with the link can open it and pass it on. Guests can report it.",
  },
  {
    value: VISIBILITY.LINK_ONLY,
    title: "Link only",
    text: "Only the people you send the link to.",
  },
  {
    value: VISIBILITY.PRIVATE,
    title: "Private",
    text: "Only you. Guests can't open it while it's private.",
  },
];

// W10 Wishlist settings – who can see this wishlist.
function WishlistSettingsPage() {
  const navigate = useNavigate();
  const { registryId } = useParams();

  const [registry, setRegistry] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [visibility, setVisibility] = useState(VISIBILITY.LINK_ONLY);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchRegistry(registryId)
      .then((data) => {
        setRegistry(data.registry);
        setVisibility(data.registry.visibility);
      })
      .catch((err) => setLoadError(err.message))
      .finally(() => setLoading(false));
  }, [registryId]);

  // Logged out → login.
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

  async function handleSave() {
    setError("");
    const changes = { visibility };
    // Guests can't open drafts, so choosing a guest-visible option publishes
    // the draft. The backend rejects this if no occasion type is set yet.
    if (
      registry.status === REGISTRY_STATUS.DRAFT &&
      visibility !== VISIBILITY.PRIVATE
    ) {
      changes.status = REGISTRY_STATUS.PUBLISHED;
    }
    try {
      await updateRegistry(registryId, changes);
      navigate(`/my-wishlists/${registryId}`);
    } catch (err) {
      setError(Object.values(err.errors || {})[0] || err.message);
    }
  }

  return (
    <div className="owner-page">
      <BackHeader to={`/my-wishlists/${registryId}`} />

      <main className="owner-content">
        <h1 className="settings__title">Wishlist settings</h1>
        <p className="settings__subtitle">{registry.name}</p>

        {registry.isHidden && (
          <div className="settings__hidden" role="status">
            <p className="settings__hidden-title">
              This wishlist was hidden by Omnia
            </p>
            <p>
              It broke platform rules, so guests can't see it. It will be
              restored once the issue is resolved.
            </p>
          </div>
        )}

        <h2 className="settings__section-title">Who can see this wishlist?</h2>

        <div className="settings__options">
          {OPTIONS.map((option) => {
            const isSelected = visibility === option.value;

            return (
              <label
                key={option.value}
                className={isSelected ? "option option--selected" : "option"}
              >
                <input
                  type="radio"
                  name="visibility"
                  value={option.value}
                  checked={isSelected}
                  onChange={() => setVisibility(option.value)}
                />
                <span className="option__text">
                  <span className="option__title">{option.title}</span>
                  <span className="option__desc">{option.text}</span>
                </span>
              </label>
            );
          })}
        </div>

        <p className="settings__info">
          Changing visibility keeps existing reservations.
        </p>

        {error && (
          <p className="settings__error" role="alert">
            {error}
          </p>
        )}

        <button type="button" className="settings__button" onClick={handleSave}>
          Save changes
        </button>
      </main>
    </div>
  );
}

export default WishlistSettingsPage;