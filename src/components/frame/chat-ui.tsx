"use client";

import { createContext, useContext } from "react";

/**
 * What the top bar and the chat share: whether the 3D anatomy side panel is open, and a request to open the
 * doctor summary ("Share with a doctor"). Outside the patient frame (the test page) the chat keeps its own state.
 */
export type ChatUI = {
  bodyOpen: boolean;
  setBodyOpen: (open: boolean) => void;
  /** Goes up by one each time the top bar's Share is pressed. */
  shareAsked: number;
  /** The chat tells the frame its title once a conversation exists. */
  setTitle: (title: string | null) => void;
  inFrame: boolean;
};

export const ChatUIContext = createContext<ChatUI>({
  bodyOpen: false,
  setBodyOpen: () => {},
  shareAsked: 0,
  setTitle: () => {},
  inFrame: false,
});

export const useChatUI = () => useContext(ChatUIContext);
