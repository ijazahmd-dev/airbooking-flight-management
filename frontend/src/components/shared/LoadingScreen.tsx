import { Loader2 } from "lucide-react";

export function LoadingScreen({ message = "Restoring your session..." }: { message?: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-slate-600">
      <Loader2 className="h-8 w-8 animate-spin text-sky-600" />
      <p className="text-sm font-medium">{message}</p>
    </div>
  );
}

