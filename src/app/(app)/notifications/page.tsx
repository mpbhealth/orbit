import { Metadata } from "next";
import { NotificationInbox } from "@/components/notifications/notification-inbox";
import { Header } from "@/components/layout/header";
import { LearnSpot } from "@/components/learn/LearnSpot";

export const metadata: Metadata = {
  title: "Notifications - ARYX Orbit",
  description: "View your notifications",
};

export default function NotificationsPage() {
  return (
    <div className="flex flex-col h-full">
      <Header title="Notifications" />
      <LearnSpot id="notifications.inbox" className="block flex-1">
      <div className="flex-1 p-4 sm:p-6" data-tour="notifications-inbox">
        <NotificationInbox />
      </div>
      </LearnSpot>
    </div>
  );
}

