import React, { useRef, useState } from "react";
import "./Styles/InputUserName.css";
import { useAnalytics } from "../../hooks/useAnalytics";

interface InputUserNameProps {
  onSubmit: (username: string) => void | Promise<void>;
  className?: string;
  onInputChange?: (username: string) => void;
}

/**
 * Username search. It's a real <form>, so the keyboard's Enter/Go key submits on every phone
 * (some Android keyboards never send a usable "Enter" keydown), and there's a button to tap.
 */
export default function InputUserName({ onSubmit, className, onInputChange }: InputUserNameProps) {
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { trackUserSearch } = useAnalytics();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUsername(e.target.value);
    onInputChange?.(e.target.value);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const name = username.trim();
    if (!name || busy) {
      inputRef.current?.focus();
      return;
    }
    // Close the phone keyboard so the loading state is visible.
    inputRef.current?.blur();
    trackUserSearch(name);
    setBusy(true);
    try {
      await onSubmit(name);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form id="poda" role="search" onSubmit={handleSubmit} aria-busy={busy}>
      <div className="darkBorderBg" />
      <div className="border" />
      <div className="white" />
      <div className="glow" />
      <div className="searchContainer">
        <input
          ref={inputRef}
          className={className}
          type="text"
          name="username"
          placeholder="Enter Chess.com Username"
          aria-label="Chess.com username"
          value={username}
          onChange={handleChange}
          enterKeyHint="go"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
        />
        <button
          type="submit"
          className={`searchSubmit${username.trim() ? "" : " searchSubmitIdle"}`}
          aria-label={busy ? "Looking up username" : "Search"}
          disabled={busy}
        >
          {busy ? (
            <span className="searchSpinner" aria-hidden="true" />
          ) : (
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>
      </div>
    </form>
  );
}
