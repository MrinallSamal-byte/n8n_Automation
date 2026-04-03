"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export function CredentialRequestDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="secondary">Request missing credential</Button>
      </DialogTrigger>
      <DialogContent>
        <div className="space-y-4">
          <div className="space-y-2">
            <DialogTitle className="text-xl font-semibold text-ink">Credential request</DialogTitle>
            <DialogDescription className="text-sm text-muted">
              Ask for the exact secret only when the execution path reaches that dependency. Stored secrets remain encrypted and never return to the browser.
            </DialogDescription>
          </div>
          <div className="space-y-3">
            <Input placeholder="Credential label, for example Stripe API key" />
            <Input placeholder="Reason this credential is required" />
            <Button className="w-full">Create request</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

