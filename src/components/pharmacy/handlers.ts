"use client";

import { createContext } from "react";
import {
  answerRequestAction,
  askPharmacistAction,
  cancelRequestAction,
  closeMyQuestionAction,
  deleteMyQuestionAction,
  deskCloseAction,
  deskReplyAction,
  moveRequestAction,
  patientReplyAction,
  refreshDeskAction,
  refreshInboxAction,
  refreshMyQuestionsAction,
  refreshMyRequestsAction,
  sendToPharmacyAction,
  deleteStockAction,
  saveStockAction,
  searchStockAction,
  type AnswerResult,
  type AskResult,
  type ReplyResult,
  type SendResult,
  type StockResult,
} from "@/lib/pharmacy/actions";
import type {
  Answer,
  DeskQuestion,
  InboxRequest,
  ItemInput,
  MyQuestion,
  MyRequest,
  StockHit,
  StockInput,
  StockItem,
} from "@/lib/pharmacy/logic";

/**
 * What the pharmacy screens call. The real pages use the server actions below; the no-sign-in preview page gives
 * in-browser versions with sample pharmacists and pharmacies. Each call returns the fresh list to show.
 */
export type PharmacyHandlers = {
  ask: (
    question: string,
    medicines: string[] | null,
    lang: "en" | "bn",
  ) => Promise<AskResult>;
  reply: (id: string, body: string) => Promise<ReplyResult<MyQuestion>>;
  close: (id: string) => Promise<MyQuestion[] | null>;
  remove: (id: string) => Promise<MyQuestion[] | null>;
  refreshQuestions: () => Promise<MyQuestion[]>;
  send: (
    pharmacy: string,
    items: ItemInput[],
    note: string | null,
  ) => Promise<SendResult>;
  cancel: (id: string) => Promise<MyRequest[] | null>;
  refreshRequests: () => Promise<MyRequest[]>;
  deskReply: (id: string, body: string) => Promise<ReplyResult<DeskQuestion>>;
  deskClose: (id: string) => Promise<DeskQuestion[] | null>;
  refreshDesk: () => Promise<DeskQuestion[]>;
  answer: (id: string, answers: Answer[]) => Promise<AnswerResult>;
  move: (
    id: string,
    status: "ready" | "collected" | "declined",
  ) => Promise<InboxRequest[] | null>;
  refreshInbox: () => Promise<InboxRequest[]>;
  searchStock: (q: string) => Promise<StockHit[] | null>;
  saveStock: (id: number | null, item: StockInput) => Promise<StockResult>;
  deleteStock: (id: number) => Promise<StockItem[] | null>;
};

export const PharmacyHandlersContext = createContext<PharmacyHandlers>({
  ask: askPharmacistAction,
  reply: patientReplyAction,
  close: closeMyQuestionAction,
  remove: deleteMyQuestionAction,
  refreshQuestions: refreshMyQuestionsAction,
  send: sendToPharmacyAction,
  cancel: cancelRequestAction,
  refreshRequests: refreshMyRequestsAction,
  deskReply: deskReplyAction,
  deskClose: deskCloseAction,
  refreshDesk: refreshDeskAction,
  answer: answerRequestAction,
  move: moveRequestAction,
  refreshInbox: refreshInboxAction,
  searchStock: searchStockAction,
  saveStock: saveStockAction,
  deleteStock: deleteStockAction,
});

export const smallButton =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors disabled:opacity-60";
export const primarySmall = `${smallButton} border-brand bg-brand text-on-brand hover:bg-aqua`;
export const secondarySmall = `${smallButton} border-line bg-surface text-body hover:border-brand`;
export const fieldClass =
  "min-h-11 w-full rounded-xl border border-field bg-surface px-3.5 text-[0.95rem] text-ink placeholder:text-muted";
