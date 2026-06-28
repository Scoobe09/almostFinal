import { RouterProvider } from "react-router-dom";
import { AuthProvider } from "@/features/auth/AuthContext";
import NotificationViewport from "@/features/notifications/NotificationViewport";
import { NotificationsProvider } from "@/features/notifications/NotificationsContext";
import { router } from "./router";

export default function App() {
    return (
        <NotificationsProvider>
            <AuthProvider>
                <RouterProvider
                    router={router}
                    future={{
                        v7_startTransition: true,
                    }}
                />
                <NotificationViewport />
            </AuthProvider>
        </NotificationsProvider>
    );
}
