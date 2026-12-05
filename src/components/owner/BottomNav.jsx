import { NavLink } from "react-router-dom";
import { useEffect, useState } from "react";
import { fetchMyRegistries } from "../../services/ownerApi.js";
import { GiftIcon, HomeIcon, UserIcon } from "./icons.jsx";
import "./BottomNav.css";

// Bottom tabs on owner screens (W4, W8, W26).
function BottomNav() {
  // fetchMyRegistries() returns the list newest first.
  // "My lists" opens the newest wishlist (W8). With no lists yet, it opens
  // Create wishlist (W5), so it never points at "/" and Home stays the only active tab.
  const [myListsPath, setMyListsPath] = useState("/my-wishlists/new");

  useEffect(() => {
    fetchMyRegistries()
      .then((registries) => {
        if (registries?.length) {
          setMyListsPath(`/my-wishlists/${registries[0].id}`);
        }
      })
      .catch(() => {
        // Keep "/my-wishlists/new" if loading fails.
      });
  }, []);

  function tabClass({ isActive }) {
    return isActive
      ? "bottom-nav__tab bottom-nav__tab--active"
      : "bottom-nav__tab";
  }

  return (
    <nav className="bottom-nav" aria-label="Main">
      <NavLink to="/" end className={tabClass}>
        <HomeIcon size={22} />
        <span>Home</span>
      </NavLink>
      <NavLink to={myListsPath} className={tabClass}>
        <GiftIcon size={22} />
        <span>My lists</span>
      </NavLink>
      <NavLink to="/profile" className={tabClass}>
        <UserIcon size={22} />
        <span>Profile</span>
      </NavLink>
    </nav>
  );
}

export default BottomNav;