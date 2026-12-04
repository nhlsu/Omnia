import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { GIFT_STATUS } from "../../AppContext.jsx";
import { addNote, getGiftDetails, getGiftNotes } from "../../api/guestApi.js";
import GuestHeader from "../../components/guest/GuestHeader.jsx";
import WishlistUnavailable from "../../components/guest/WishlistUnavailable.jsx";
import "./guest.css";
import "./GroupGiftNotesPage.css";

const NOTE_LIMIT = 300;

// "2026-10-04T08:00:00.000Z" -> "Just now" / "5m ago" / "2h ago" / "3d ago"
function timeAgo(isoDate) {
  const minutes = Math.floor((Date.now() - new Date(isoDate)) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  return `${Math.floor(hours / 24)}d ago`;
}

// W18 – Group gift notes (G7). Contributors coordinate here; the owner never sees this thread.
function GroupGiftNotesPage() {
  const { registryId, giftId } = useParams();
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  // true while the note is on its way (stops a double click)
  const [isSaving, setIsSaving] = useState(false);

  // Changing this number asks the server again (after posting, to show the new note)
  const [dataVersion, setDataVersion] = useState(0);

  const [details, setDetails] = useState(null);    // { registry, ownerName, gift, notes }
  const [status, setStatus] = useState("loading");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let isCurrent = true;

    // an async function INSIDE useEffect (useEffect itself can't be async)
    async function load() {
      try {
        // 1. the gift and its wishlist
        const giftData = await getGiftDetails(giftId);

        if (giftData.registry.id !== registryId) {
          if (isCurrent) setStatus("unavailable");
          return;
        }

        // 2. the notes. 403 = not a contributor -> notes stays null ("Pledge first"), NOT an error
        let notes = null;
        try {
          notes = await getGiftNotes(giftId);
        } catch (notesError) {
          if (notesError.status !== 403) throw notesError;   // any other problem -> the big catch below
        }

        if (!isCurrent) return;
        setDetails({ ...giftData, notes });
        setStatus("ready");
      } catch (loadError) {
        if (!isCurrent) return;

        if (loadError.status === 404) {
          setStatus("unavailable");
        } else {
          setErrorMessage(loadError.message);
          setStatus("error");
        }
      }
    }

    load();   // start loading

    return () => {
      isCurrent = false;
    };
  }, [registryId, giftId, dataVersion]);

  if (status === "loading") {
    return (
      <div className="guest-page">
        <main className="notes">
          <p role="status">Loading notes…</p>
        </main>
      </div>
    );
  }

  if (status === "unavailable") {
    return (
      <div className="guest-page">
        <GuestHeader />
        <WishlistUnavailable />
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="guest-page">
        <main className="notes">
          <p className="guest-error" role="alert">{errorMessage}</p>
        </main>
      </div>
    );
  }

  // notes is null when this guest hasn't pledged (the page shows "Pledge first")
  const { registry, ownerName, gift, notes } = details;
  const groupLink = `/wishlist/${registry.id}/gift/${gift.id}/group`;
  const isFullyFunded = gift.status === GIFT_STATUS.FULLY_FUNDED;

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSaving(true);

    try {
      // guestApi.js sends the secret token in the header; the server checks it
      await addNote(gift.id, text);
      setText("");
      setError("");
      setDataVersion((version) => version + 1);   // reload the thread to show the new note
    } catch (postError) {
      // 400 -> the server's message for the text field; anything else -> its message
      setError(postError.status === 400 ? postError.errors.text : postError.message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="guest-page">
      <main className="notes">
        <Link className="guest-back" to={groupLink}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
          </svg>
          Group gift
        </Link>

        <div className="notes__heading">
          <h1 className="notes__title">Notes for contributors</h1>
          <p className="notes__text">
            Only people who pledged can read and post here. {ownerName || "The owner"} can’t see these notes.
          </p>
        </div>

        {notes === null ? (
          <div className="notes__locked">
            <p>Pledge to this gift first to read and post notes.</p>
            <Link className="guest-btn guest-btn--primary" to={groupLink}>
              Join this gift
            </Link>
          </div>
        ) : (
          <>
            <ul className="notes__list">
              {notes.length === 0 && (
                <li className="guest-hint">No notes yet. Start the conversation!</li>
              )}
              {notes.map((note) => (
                <li key={note.id} className="notes__item">
                  <div className="notes__meta">
                    <strong>{note.authorName}</strong>
                    <span>{timeAgo(note.createdAt)}</span>
                  </div>
                  <p>{note.text}</p>
                </li>
              ))}
            </ul>

            <form className="notes__form" onSubmit={handleSubmit} noValidate>
              <div className="guest-field">
                <label className="guest-label" htmlFor="note-text">Write a note</label>
                <textarea
                  id="note-text"
                  className={`guest-input notes__textarea ${error ? "guest-input--error" : ""}`}
                  value={text}
                  maxLength={NOTE_LIMIT}
                  rows={3}
                  placeholder="Should we pick the mint colour?"
                  onChange={(event) => setText(event.target.value)}
                />
                {error ? (
                  <p className="guest-error">{error}</p>
                ) : (
                  <p className="guest-hint">{text.length} / {NOTE_LIMIT}</p>
                )}
              </div>

              <button type="submit" className="guest-btn guest-btn--primary" disabled={isSaving}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
                {isSaving ? "Posting…" : "Post note"}
              </button>
            </form>
          </>
        )}

        {isFullyFunded && (
          <div className="notes__funded" role="status">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 6 9 17l-5-5" />
            </svg>
            <div>
              <strong>Fully funded</strong>
              <span>Pledges reached SAR {gift.price}. New pledges are closed.</span>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default GroupGiftNotesPage;