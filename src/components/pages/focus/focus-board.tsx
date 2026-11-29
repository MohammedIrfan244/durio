"use client";

import React, { useState, useMemo, useEffect } from 'react';
import { Plus, Filter, Target, Flame } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'framer-motion';
import TimelineGrid from './timeline-grid';
import BlockDialog from './dialogs/block-dialog';
import { SectionHeaderWrapper } from '@/components/layout/section-header-wrapper';
import { DAYS, getInsightForDay } from '@/lib/focus-constants';
import { syncRoutineLocalNotifications } from '@/lib/client/local-notifications-service';
import type { FocusNotePickerOption } from '@/types/focus';
import type { RoutineBlock } from '@prisma/client';

export default function FocusBoard({ initialBlocks, availableNotes }: { initialBlocks: RoutineBlock[], availableNotes: FocusNotePickerOption[] }) {
  const [selectedDay, setSelectedDay] = useState<number>(new Date().getDay());
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<RoutineBlock | null>(null);

  // Filter blocks for the selected day and order them by start time
  const activeBlocks = useMemo(() => {
    return initialBlocks
      .filter(block => block.isActive && block.daysOfWeek.includes(selectedDay))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [initialBlocks, selectedDay]);

  // Insights Calculations
  const highEnergyCount = activeBlocks.filter(b => b.energyLevel === 'HIGH').length;
  const recoveryCount = activeBlocks.filter(b => b.energyLevel === 'RECOVERY').length;
  const potentialPoints = activeBlocks.length * 50; // Tease gamification

  const [insightMessage, setInsightMessage] = useState("");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setInsightMessage(getInsightForDay(activeBlocks.length, highEnergyCount, recoveryCount));
  }, [activeBlocks.length, highEnergyCount, recoveryCount]);

  useEffect(() => {
    syncRoutineLocalNotifications(initialBlocks);
  }, [initialBlocks]);

  const handleEdit = (block: RoutineBlock) => {
    setEditingBlock(block);
    setIsDialogOpen(true);
  };

  const handleCreate = () => {
    setEditingBlock(null);
    setIsDialogOpen(true);
  };

  return (
    <div className="section-wrapper overflow-y-auto hide-scrollbar-on-main">
      <SectionHeaderWrapper>
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 w-full">
          
          <div className="flex items-center justify-between w-full lg:w-auto">
             <div className="flex flex-col space-y-0.5">
               <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
                 <Target className="text-primary shrink-0" size={22} />
                 <span>Focus Routine</span>
               </h2>
               <p className="text-xs sm:text-sm text-muted-foreground">
                 Design your gamified 24-hour flow
               </p>
             </div>

             <div className="flex items-center gap-2 lg:hidden">
               <Button variant="outline" onClick={() => window.dispatchEvent(new Event('open-review-modal'))} size="sm" className="rounded-full shadow-sm text-xs h-8 px-2.5 border-orange-500/50 text-orange-600 hover:bg-orange-50 hover:text-orange-700 dark:hover:bg-orange-950/30">
                 <Flame size={14} className="mr-1" /> Score
               </Button>
               <Button onClick={handleCreate} size="sm" className="rounded-full shadow-md text-xs h-8 px-2.5">
                 <Plus size={14} className="mr-1" /> Block
               </Button>
             </div>
          </div>

          <div className="flex items-center justify-between lg:justify-end gap-3 w-full lg:w-auto">
            {/* Day Selector */}
            <div className="flex items-center justify-between w-full max-w-sm mx-auto sm:mx-0 p-1 bg-secondary/50 rounded-full border border-border/40 backdrop-blur-md shadow-inner gap-1">
              {DAYS.map((day) => {
                const isSelected = selectedDay === day.value;
                const isSunday = day.value === 0;
                return (
                  <button
                    key={day.value}
                    onClick={() => setSelectedDay(day.value)}
                    className={`relative h-8 w-8 sm:h-9 sm:w-9 rounded-full flex items-center justify-center text-xs font-semibold transition-colors shrink-0 ${
                      isSelected 
                        ? (isSunday ? 'text-destructive-foreground' : 'text-primary-foreground') 
                        : (isSunday ? 'text-destructive hover:bg-destructive/10' : 'text-muted-foreground hover:text-foreground hover:bg-secondary')
                    }`}
                  >
                    {isSelected && (
                      <motion.div
                        layoutId="day-indicator"
                        className={`absolute inset-0 rounded-full ${isSunday ? 'bg-destructive' : 'bg-primary'}`}
                        transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                      />
                    )}
                    <span className="relative z-10">{day.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="hidden lg:flex items-center gap-3">
              <Button variant="outline" onClick={() => window.dispatchEvent(new Event('open-review-modal'))} className="rounded-full shadow-sm transition-all border-orange-500/50 text-orange-600 hover:bg-orange-50 hover:text-orange-700 dark:hover:bg-orange-950/30">
                <Flame size={16} className="mr-2" /> Score
              </Button>
              <Button onClick={handleCreate} className="rounded-full shadow-lg transition-all">
                <Plus size={16} className="mr-2" /> New Block
              </Button>
            </div>
          </div>

        </div>
      </SectionHeaderWrapper>

      {/* Main Timeline Area */}
      <div className="flex-1 w-full mt-4 sm:mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 relative z-10">
        
        {/* Timeline Column */}
        <div className="lg:col-span-8 pb-10 lg:pb-20 px-0 sm:px-2">
          <AnimatePresence mode="wait">
            <motion.div
              key={selectedDay}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {activeBlocks.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-32 text-center opacity-70">
                  <div className="w-16 h-16 bg-secondary/50 rounded-2xl flex items-center justify-center mb-4 border border-border/50">
                    <Filter className="text-muted-foreground" size={24} />
                  </div>
                  <h3 className="text-lg font-medium">No routines scheduled</h3>
                  <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                    You don&apos;t have any focus blocks for this day. Click &quot;New Block&quot; to start designing your day.
                  </p>
                </div>
              ) : (
                <TimelineGrid blocks={activeBlocks} onEdit={handleEdit} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Daily Insights Panel */}
        <div className="lg:col-span-4 space-y-6 pb-20 px-2">
          <div className="p-6 rounded-3xl border bg-card shadow-sm">
              <h3 className="text-lg font-semibold mb-6 flex items-center gap-2 text-foreground">
                <span className="bg-primary/10 text-primary p-2 rounded-xl"><Filter size={18} /></span>
                Daily Insights
              </h3>
              
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-secondary/30 border border-border/50 flex justify-between items-center transition-colors">
                  <span className="text-sm text-muted-foreground font-medium">Scheduled Blocks</span>
                  <span className="text-xl font-bold">{activeBlocks.length}</span>
                </div>
                
                <div className="p-4 rounded-2xl bg-secondary/30 border border-border/50 flex justify-between items-center transition-colors">
                  <span className="text-sm text-muted-foreground font-medium">Potential Points</span>
                  <span className="text-xl font-bold text-primary">+{potentialPoints} FP</span>
                </div>

                <div className="pt-4 mt-2">
                  <div className="p-4 rounded-2xl border border-primary/20 bg-primary/5">
                    <p className="text-sm font-medium text-foreground leading-relaxed italic">
                      &quot;{insightMessage}&quot;
                    </p>
                  </div>
                </div>
              </div>
          </div>
        </div>

      </div>

      <BlockDialog 
        open={isDialogOpen} 
        onOpenChange={setIsDialogOpen} 
        initialData={editingBlock} 
        availableNotes={availableNotes}
      />
    </div>
  );
}
