"use client";

import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { getPendingReviews, saveBlockLogs, getReviewTimeConfig, updateReviewTimeConfig } from "@/server/actions/focus-actions";
import { withClientAction } from "@/lib/utils/with-client-action";
import { TimePicker } from "@/components/ui/time-picker";
import { Zap, ShieldCheck, Flame, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { syncRoutineLocalNotifications } from "@/lib/client/local-notifications-service";
import type { FocusReviewStatus } from "@/types/focus";
import type { RoutineBlock } from "@prisma/client";

export default function ReviewModal() {
  const [open, setOpen] = useState(false);
  const [pendingBlocks, setPendingBlocks] = useState<RoutineBlock[]>([]);
  const [ratings, setRatings] = useState<Record<string, { status: FocusReviewStatus, points: number }>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [reviewTime, setReviewTime] = useState("21:00");
  const [isUpdatingTime, setIsUpdatingTime] = useState(false);

  useEffect(() => {
    const handleOpenModal = async () => {
      const res = await withClientAction(() => getPendingReviews());
      if (res && res.length > 0) {
        setPendingBlocks(res);
        setOpen(true);
      }
    };

    window.addEventListener("open-review-modal", handleOpenModal);

    const checkReviews = async () => {
      const timeRes = await withClientAction(() => getReviewTimeConfig());
      const configTime = timeRes || "21:00";
      setReviewTime(configTime);

      const now = new Date();
      const [configHour, configMinute] = configTime.split(":").map(Number);
      
      const currentHour = now.getHours();
      const currentMinute = now.getMinutes();

      const isPastTime = currentHour > configHour || (currentHour === configHour && currentMinute >= configMinute);
      const todayStr = now.toDateString();
      const lastPopped = localStorage.getItem("lastReviewPopupDate");

      if (isPastTime && lastPopped !== todayStr) {
        const res = await withClientAction(() => getPendingReviews());
        if (res && res.length > 0) {
          setPendingBlocks(res);
          setOpen(true);
          localStorage.setItem("lastReviewPopupDate", todayStr);
        }
      }
    };

    setTimeout(checkReviews, 1500);

    return () => {
      window.removeEventListener("open-review-modal", handleOpenModal);
    };
  }, []);

  const handleRate = (blockId: string, status: FocusReviewStatus, energy: string) => {
    let points = 0;
    if (status === "CRUSHED_IT") {
      points = energy === "HIGH" ? 50 : energy === "MEDIUM" ? 30 : 10;
    } else if (status === "SURVIVED") {
      points = energy === "HIGH" ? 25 : energy === "MEDIUM" ? 15 : 5;
    }

    setRatings((prev) => ({
      ...prev,
      [blockId]: { status, points },
    }));
  };

  const submitReviews = async () => {
    const logsToSave = Object.entries(ratings).map(([id, rating]) => ({
      routineBlockId: id,
      status: rating.status,
      flowPoints: rating.points,
    }));

    setIsSubmitting(true);
    const res = await withClientAction(() => saveBlockLogs(logsToSave));
    setIsSubmitting(false);

    if (res) {
      setOpen(false);
    }
  };

  const allRated = pendingBlocks.length > 0 && Object.keys(ratings).length === pendingBlocks.length;
  const totalPoints = Object.values(ratings).reduce((acc, curr) => acc + curr.points, 0);

  return (
    <Dialog open={open} onOpenChange={(val) => !val && setOpen(false)}>
      <DialogContent className="w-[95vw] sm:max-w-[520px] max-h-[90vh] p-4 sm:p-6 flex flex-col overflow-hidden">
        <DialogHeader className="flex flex-col gap-2 shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1 border-b border-border/30 sm:border-0 sm:pb-0">
            <DialogTitle className="flex items-center gap-2 text-base sm:text-lg font-bold">
              <Flame className="text-orange-500 shrink-0" size={20} />
              <span>End of Day Review</span>
            </DialogTitle>
            <div className="flex items-center gap-2 text-xs text-muted-foreground self-start sm:self-auto">
              <span className="shrink-0">Auto-popup at:</span>
              <div className={cn("scale-90 sm:scale-75 origin-left sm:origin-right pointer-events-auto", isUpdatingTime && "opacity-50 pointer-events-none")}>
                <TimePicker 
                  value={reviewTime}
                  disabled={isUpdatingTime}
                  onChange={async (newTime) => {
                    setReviewTime(newTime);
                    setIsUpdatingTime(true);
                    await withClientAction(() => updateReviewTimeConfig(newTime));
                    syncRoutineLocalNotifications([], newTime);
                    setIsUpdatingTime(false);
                  }}
                />
              </div>
            </div>
          </div>
          <DialogDescription className="text-xs sm:text-sm">
            Let&apos;s review your focus blocks from yesterday. How did you do? Be honest!
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 sm:space-y-4 flex-1 overflow-y-auto py-2 pr-1 sm:pr-2 hide-scrollbar-on-main min-h-0">
          {pendingBlocks.map((block) => (
            <div key={block.id} className="rounded-xl border border-border/50 bg-secondary/20 p-3 sm:p-4">
              <div className="flex justify-between items-start mb-2.5 sm:mb-3 gap-2">
                <div className="min-w-0 flex-1">
                  <h4 className="font-semibold text-foreground text-sm sm:text-base truncate">{block.title}</h4>
                  <p className="text-xs text-muted-foreground">{block.startTime} - {block.endTime}</p>
                </div>
                <div className="text-[10px] font-bold px-2 py-0.5 sm:py-1 rounded bg-background uppercase tracking-wide shrink-0">
                  {block.energyLevel}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                <Button
                  variant={ratings[block.id]?.status === "CRUSHED_IT" ? "default" : "outline"}
                  size="sm"
                  className={cn("h-14 sm:h-16 px-1 sm:px-2 flex flex-col items-center justify-center gap-0.5 sm:gap-1", ratings[block.id]?.status === "CRUSHED_IT" && "bg-emerald-600 hover:bg-emerald-700")}
                  onClick={() => handleRate(block.id, "CRUSHED_IT", block.energyLevel)}
                >
                  <Zap size={15} className="shrink-0" />
                  <span className="text-[11px] sm:text-xs font-semibold truncate max-w-full">Crushed It</span>
                </Button>
                <Button
                  variant={ratings[block.id]?.status === "SURVIVED" ? "default" : "outline"}
                  size="sm"
                  className={cn("h-14 sm:h-16 px-1 sm:px-2 flex flex-col items-center justify-center gap-0.5 sm:gap-1", ratings[block.id]?.status === "SURVIVED" && "bg-blue-600 hover:bg-blue-700")}
                  onClick={() => handleRate(block.id, "SURVIVED", block.energyLevel)}
                >
                  <ShieldCheck size={15} className="shrink-0" />
                  <span className="text-[11px] sm:text-xs font-semibold truncate max-w-full">Survived</span>
                </Button>
                <Button
                  variant={ratings[block.id]?.status === "TANGENT" ? "default" : "outline"}
                  size="sm"
                  className={cn("h-14 sm:h-16 px-1 sm:px-2 flex flex-col items-center justify-center gap-0.5 sm:gap-1", ratings[block.id]?.status === "TANGENT" && "bg-destructive hover:bg-destructive")}
                  onClick={() => handleRate(block.id, "TANGENT", block.energyLevel)}
                >
                  <XCircle size={15} className="shrink-0" />
                  <span className="text-[11px] sm:text-xs font-semibold truncate max-w-full">Tangent</span>
                </Button>
              </div>
            </div>
          ))}
        </div>

        <DialogFooter className="flex flex-col sm:flex-row gap-3 items-center justify-between pt-3 border-t border-border/40 mt-2 shrink-0">
          <div className="text-xs sm:text-sm font-semibold text-muted-foreground w-full sm:w-auto text-left">
            Total Flow Points: <span className="text-primary font-bold">{totalPoints} FP</span>
          </div>
          <Button 
            onClick={submitReviews} 
            disabled={!allRated || isSubmitting}
            className="w-full sm:w-auto font-semibold"
          >
            {isSubmitting ? "Saving..." : "Save Review"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
