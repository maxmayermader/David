"use client";
import { useState } from "react";
import { Button } from "@/components/marble/primitives";
import { enterDemo } from "./enterDemo";

export function DemoButton() {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  return (
    <>
      <Button
        disabled={state === "busy"}
        onClick={() => {
          setState("busy");
          enterDemo().catch((e) => {
            console.error(e);
            setState("failed");
          });
        }}
      >
        {state === "busy" ? "Carving the demo…" : "Explore the demo"}
      </Button>
      {state === "failed" && (
        <p role="alert" className="text-negative text-sm">
          The demo couldn&apos;t be built.
        </p>
      )}
    </>
  );
}
