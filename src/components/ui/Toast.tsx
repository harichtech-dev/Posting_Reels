"use client";

import { Toaster } from "react-hot-toast";

export function ToastProvider() {
  return (
    <Toaster
      position="bottom-right"
      gutter={8}
      toastOptions={{
        duration: 4000,
        style: {
          background: "#FFFFFF",
          border: "1px solid #E0E0E0",
          color: "#1A1A1A",
          borderRadius: "12px",
          padding: "12px 16px",
          fontSize: "14px",
        },
        success: {
          iconTheme: { primary: "#7F7F7F", secondary: "#FFFFFF" },
        },
        error: {
          iconTheme: { primary: "#1A1A1A", secondary: "#FFFFFF" },
        },
      }}
    />
  );
}
