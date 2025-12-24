"use client";

import * as React from "react";
import { motion, AnimatePresence, PanInfo } from "framer-motion";
import { X, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useIsMobile } from "@/providers/mobile-provider";
import { Button } from "./button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./dialog";

interface ResponsiveDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
  trigger?: React.ReactNode;
}

interface ResponsiveDialogContentProps {
  children: React.ReactNode;
  className?: string;
  title?: string;
  description?: string;
  showCloseButton?: boolean;
}

const ResponsiveDialogContext = React.createContext<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isMobile: boolean;
}>({
  open: false,
  onOpenChange: () => {},
  isMobile: false,
});

export function ResponsiveDialog({
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  children,
  trigger,
}: ResponsiveDialogProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);
  const isMobile = useIsMobile();

  const open = controlledOpen ?? uncontrolledOpen;
  const onOpenChange = controlledOnOpenChange ?? setUncontrolledOpen;

  if (!isMobile) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
        <ResponsiveDialogContext.Provider value={{ open, onOpenChange, isMobile }}>
          {children}
        </ResponsiveDialogContext.Provider>
      </Dialog>
    );
  }

  // Mobile: use custom sheet
  return (
    <ResponsiveDialogContext.Provider value={{ open, onOpenChange, isMobile }}>
      {trigger && (
        <div onClick={() => onOpenChange(true)}>{trigger}</div>
      )}
      {children}
    </ResponsiveDialogContext.Provider>
  );
}

export function ResponsiveDialogContent({
  children,
  className,
  title,
  description,
  showCloseButton = true,
}: ResponsiveDialogContentProps) {
  const { open, onOpenChange, isMobile } = React.useContext(ResponsiveDialogContext);
  const [dragY, setDragY] = React.useState(0);

  // Handle swipe down to close
  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 100 || info.velocity.y > 500) {
      onOpenChange(false);
    }
    setDragY(0);
  };

  if (!isMobile) {
    return (
      <DialogContent className={cn("sm:max-w-md", className)}>
        {(title || description) && (
          <DialogHeader>
            {title && <DialogTitle>{title}</DialogTitle>}
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
        )}
        {children}
      </DialogContent>
    );
  }

  // Mobile: Full-screen sheet with drag-to-dismiss
  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => onOpenChange(false)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
          />

          {/* Sheet */}
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: dragY }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.5 }}
            onDrag={(_, info) => setDragY(Math.max(0, info.offset.y))}
            onDragEnd={handleDragEnd}
            className={cn(
              "fixed inset-x-0 bottom-0 z-50",
              "flex flex-col",
              "bg-background rounded-t-3xl",
              "max-h-[90vh]",
              "safe-area-bottom",
              className
            )}
          >
            {/* Drag handle */}
            <div className="flex justify-center pt-3 pb-2">
              <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
            </div>

            {/* Header */}
            {(title || showCloseButton) && (
              <div className="flex items-center justify-between px-4 pb-3 border-b">
                <div>
                  {title && (
                    <h2 className="text-lg font-semibold">{title}</h2>
                  )}
                  {description && (
                    <p className="text-sm text-muted-foreground">{description}</p>
                  )}
                </div>
                {showCloseButton && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onOpenChange(false)}
                    className="h-9 w-9"
                  >
                    <X className="h-5 w-5" />
                  </Button>
                )}
              </div>
            )}

            {/* Content */}
            <div className="flex-1 overflow-y-auto px-4 py-4">
              {children}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// Full-screen mobile panel component for complex dialogs
interface MobilePanelProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export function MobilePanel({
  open,
  onClose,
  title,
  children,
  className,
}: MobilePanelProps) {
  const isMobile = useIsMobile();

  if (!isMobile) {
    // On desktop, render as a regular dialog/panel
    return open ? (
      <div className={cn("rounded-2xl border bg-card shadow-xl", className)}>
        {title && (
          <div className="flex items-center justify-between px-4 py-3 border-b">
            <h2 className="font-semibold">{title}</h2>
            <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8">
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}
        {children}
      </div>
    ) : null;
  }

  // Mobile: Full-screen panel
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: "100%" }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: "100%" }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className={cn(
            "fixed inset-0 z-50",
            "flex flex-col",
            "bg-background",
            "safe-area-inset",
            className
          )}
        >
          {/* Header */}
          <div className={cn(
            "flex items-center justify-between px-4 h-14 border-b",
            "safe-area-top"
          )}>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="gap-1 -ml-2"
            >
              <ChevronDown className="h-5 w-5" />
              <span>Close</span>
            </Button>
            {title && (
              <h2 className="font-semibold absolute left-1/2 -translate-x-1/2">
                {title}
              </h2>
            )}
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto">
            {children}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// Hook for checking if content should be full screen
export function useResponsiveDialog() {
  const isMobile = useIsMobile();
  return { isMobile };
}




